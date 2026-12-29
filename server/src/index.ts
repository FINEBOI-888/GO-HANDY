import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { z } from 'zod';
import { runAgent } from './agents/orchestrator.js';
import { agents, type AgentName } from './agents/registry.js';
import { canAccessAgent, getAccessibleAgents } from './lib/agent-access.js';
import { getUserRole, isAdmin, supabaseAdmin, verifyUser } from './lib/supabase.js';

const app = express();
app.use(express.json({ limit: '32kb' }));

const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean);
app.use((req, res, next) => {
  const origin = req.header('origin');
  if (origin && (allowedOrigins.includes('*') || allowedOrigins.includes(origin))) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigins.includes('*') ? '*' : origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/health', (_req, res) => res.json({ ok: true, service: 'go-handy-api' }));
app.get('/agents', (_req, res) => res.json(Object.values(agents).map(({ name, purpose, requiresHumanApproval }) => ({ name, purpose, requiresHumanApproval }))));

async function adminUser(req: Request, res: Response) {
  const authorization = req.header('authorization') || '';
  const token = authorization.match(/^Bearer\\s+(.+)$/i)?.[1];
  if (!token) { res.status(401).json({ error: 'Sign in is required.' }); return null; }
  const user = await verifyUser(token);
  if (!user) { res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again.' }); return null; }
  if (!(await isAdmin(user.id))) { res.status(403).json({ error: 'Administrator access is required.' }); return null; }
  return user;
}

app.get('/ai/permissions', async (req, res) => {
  const token = (req.header('authorization') || '').match(/^Bearer\\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Sign in is required.' });
  const user = await verifyUser(token);
  if (!user) return res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again.' });
  try {
    const role = await getUserRole(user.id);
    if (!role) return res.status(403).json({ error: 'Your account role is not configured for Go Handy AI access.' });
    return res.json({ role, agents: getAccessibleAgents(role) });
  } catch {
    return res.status(503).json({ error: 'Could not verify your Go Handy permissions.' });
  }
});

app.get('/admin/agent-tasks', async (req, res) => {
  try {
    if (!(await adminUser(req, res))) return;
    const { data, error } = await supabaseAdmin.from('ai_agent_tasks')
      .select('id,title,description,agent_name,priority,status,created_at,started_at,completed_at,last_error,report_id')
      .order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    return res.json({ tasks: data || [] });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Could not load tasks.' });
  }
});

app.get('/admin/agent-reports', async (req, res) => {
  try {
    if (!(await adminUser(req, res))) return;
    const { data, error } = await supabaseAdmin.from('ai_agent_reports')
      .select('id,agent_name,display_name,title,status,summary,next_step,reported_at,actions_taken,limitations')
      .order('reported_at', { ascending: false }).limit(100);
    if (error) throw error;
    return res.json({ reports: data || [] });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Could not load reports.' });
  }
});

const createTaskSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(3).max(6000),
  agent_name: z.enum(['orchestrator','product_manager','customer_assistant','provider_matching','booking','customer_support','provider_onboarding','trust_safety','admin_intelligence','quality_assurance','marketing_growth','sales_partnerships']),
  priority: z.enum(['low','normal','high','urgent']).default('normal'),
});

app.post('/admin/agent-tasks', async (req, res) => {
  try {
    const user = await adminUser(req, res);
    if (!user) return;
    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Please provide a valid task.', details: parsed.error.flatten() });
    const { data, error } = await supabaseAdmin.from('ai_agent_tasks')
      .insert({ ...parsed.data, created_by: user.id })
      .select('id,title,description,agent_name,priority,status,created_at').single();
    if (error) throw error;
    return res.status(201).json({ task: data });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Could not assign task.' });
  }
});

app.post('/admin/agent-tasks/:id/run', async (req, res) => {
  try {
    const user = await adminUser(req, res);
    if (!user) return;
    const { data: task, error: readError } = await supabaseAdmin.from('ai_agent_tasks')
      .select('id,title,description,agent_name,status').eq('id', req.params.id).maybeSingle();
    if (readError) throw readError;
    if (!task) return res.status(404).json({ error: 'Task not found.' });
    if (task.status !== 'queued') return res.status(409).json({ error: 'Only queued tasks can be run.' });

    const { data: claimed, error: claimError } = await supabaseAdmin.from('ai_agent_tasks')
      .update({ status: 'in_progress', started_at: new Date().toISOString(), last_error: null })
      .eq('id', task.id).eq('status', 'queued').select('id').maybeSingle();
    if (claimError) throw claimError;
    if (!claimed) return res.status(409).json({ error: 'Another worker has already claimed this task.' });

    try {
      const result = await runAgent(task.agent_name as AgentName, task.description, user.id);
      const nextStatus = result.humanApprovalRequired ? 'needs_human_approval' : 'completed';
      const { error: finishError } = await supabaseAdmin.from('ai_agent_tasks').update({
        status: nextStatus, report_id: result.report.id, completed_at: new Date().toISOString(), last_error: null,
      }).eq('id', task.id);
      if (finishError) throw finishError;
      return res.json({ taskId: task.id, status: nextStatus, result });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Agent execution failed.';
      await supabaseAdmin.from('ai_agent_tasks').update({ status: 'failed', last_error: message, completed_at: new Date().toISOString() }).eq('id', task.id);
      return res.status(503).json({ error: message });
    }
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Could not run task.' });
  }
});

const requestSchema = z.object({
  agent: z.enum(['customer_assistant','provider_matching','booking','customer_support','provider_onboarding','trust_safety','admin_intelligence','product_manager','quality_assurance','orchestrator','marketing_growth','sales_partnerships']),
  message: z.string().trim().min(1).max(6000),
});
app.post('/ai/message', async (req, res) => {
  const token = (req.header('authorization') || '').match(/^Bearer\\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Sign in is required.' });
  const user = await verifyUser(token);
  if (!user) return res.status(401).json({ error: 'Your session is invalid or expired.' });
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() });
  try {
    const role = await getUserRole(user.id);
    if (!role) return res.status(403).json({ error: 'Your account role is not configured for Go Handy AI access.' });

    const requestedAgent = parsed.data.agent as AgentName;
    if (!canAccessAgent(role, requestedAgent)) {
      return res.status(403).json({ error: 'Your account role is not authorised to use this AI agent.' });
    }

    const result = await runAgent(requestedAgent, parsed.data.message, user.id);
    return res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected server error';
    return res.status(503).json({ error: message });
  }
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log(`Go Handy API listening on ${port}`));
