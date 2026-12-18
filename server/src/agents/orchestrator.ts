import OpenAI from 'openai';
import { agents, type AgentName } from './registry.js';
import { buildTaskReport } from './team.js';

export async function runAgent(agentName: AgentName, userMessage: string) {
  const agent = agents[agentName];
  if (!agent) throw new Error('Unknown agent');

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('AI service is not configured');

  const client = new OpenAI({ apiKey });
  const response = await client.responses.create({
    model: process.env.OPENAI_MODEL || 'gpt-5',
    instructions: `${agent.systemInstruction}\nPurpose: ${agent.purpose}\nAllowed tools: ${agent.allowedTools.join(', ')}. No tools are connected in this starter build; never claim to have taken an external action.`,
    input: userMessage,
  });

  const report = buildTaskReport({
    agent: agent.name,
    summary: response.output_text,
    humanApprovalRequired: agent.requiresHumanApproval,
  });

  return {
    agent: agent.name,
    displayName: report.displayName,
    title: report.title,
    response: response.output_text,
    humanApprovalRequired: agent.requiresHumanApproval,
    report,
  };
}