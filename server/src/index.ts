import 'dotenv/config';
import express from 'express';
import { z } from 'zod';
import { runAgent } from './agents/orchestrator.js';
import { agents, type AgentName } from './agents/registry.js';
import { routeRequest } from './agents/router.js';
import { agentIdentities } from './agents/team.js';

const app = express();
app.use(express.json({ limit: '32kb' }));

app.get('/health', (_req, res) => res.json({ ok: true, service: 'go-handy-api' }));
app.get('/agents', (_req, res) => res.json(Object.values(agents).map(({ name, purpose, requiresHumanApproval }) => ({
  name, purpose, requiresHumanApproval, ...agentIdentities[name],
}))));

const requestSchema = z.object({
  agent: z.enum(['customer_assistant','provider_matching','booking','customer_support','provider_onboarding','trust_safety','admin_intelligence','product_manager','quality_assurance','orchestrator']).optional(),
  message: z.string().trim().min(1).max(6000),
});

app.post('/ai/message', async (req, res) => {
  const parsed = requestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() });
  try {
    const selectedAgent: AgentName = parsed.data.agent ?? routeRequest(parsed.data.message);
    const result = await runAgent(selectedAgent, parsed.data.message);
    return res.json({ ...result, routing: { mode: parsed.data.agent ? 'explicit' : 'automatic' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected server error';
    return res.status(503).json({ error: message });
  }
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log(`Go Handy API listening on ${port}`));