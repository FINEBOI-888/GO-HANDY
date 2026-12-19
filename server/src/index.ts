import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { runAgent } from './agents/orchestrator.js';
import { agents, type AgentName } from './agents/registry.js';
import { routeRequest } from './agents/router.js';
import { agentIdentities } from './agents/team.js';
import { isAdmin, verifyUser } from './lib/supabase.js';

type AuthenticatedRequest = Request & { userId?: string };
const app = express();
app.use(express.json({ limit: '32kb' }));

async function requireUser(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.header('authorization');
  const token = header?.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Sign in is required' });
  try {
    const user = await verifyUser(token);
    if (!user) return res.status(401).json({ error: 'Session is invalid or expired' });
    req.userId = user.id;
    return next();
  } catch {
    return res.status(503).json({ error: 'Authentication service unavailable' });
  }
}

async function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    if (!req.userId || !(await isAdmin(req.userId))) {
      return res.status(403).json({ error: 'Go Handy administrator access required' });
    }
    return next();
  } catch {
    return res.status(503).json({ error: 'Could not verify administrator role' });
  }
}

app.get('/health', (_req, res) => res.json({ ok: true, service: 'go-handy-api' }));
app.get('/agents', (_req, res) => res.json(Object.values(agents).map(({ name, purpose, requiresHumanApproval }) => ({
  name, purpose, requiresHumanApproval, ...agentIdentities[name],
}))));

const requestSchema = z.object({
  agent: z.enum(['customer_assistant','provider_matching','booking','customer_support','provider_onboarding','trust_safety','admin_intelligence','product_manager','quality_assurance','orchestrator']).optional(),
  message: z.string().trim().min(1).max(6000),
});

app.post('/ai/message', requireUser, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() });
  try {
    const selectedAgent: AgentName = parsed.data.agent ?? routeRequest(parsed.data.message);
    if (selectedAgent === 'admin_intelligence' && !(await isAdmin(req.userId!))) {
      return res.status(403).json({ error: 'Administrator access required for marketplace intelligence' });
    }
    const result = await runAgent(selectedAgent, parsed.data.message, req.userId!);
    return res.json({ ...result, routing: { mode: parsed.data.agent ? 'explicit' : 'automatic' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected server error';
    return res.status(503).json({ error: message });
  }
});

app.get('/admin/agent-reports', requireUser, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const limit = Math.min(Number(_req.query.limit) || 50, 200);
    const { data, error } = await (await import('./lib/supabase.js')).supabaseAdmin
      .from('ai_agent_reports')
      .select('id,agent_name,display_name,title,status,summary,actions_taken,limitations,next_step,reported_at,created_by')
      .order('reported_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return res.json({ reports: data ?? [] });
  } catch {
    return res.status(503).json({ error: 'Could not load agent reports' });
  }
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log(`Go Handy API listening on ${port}`));
