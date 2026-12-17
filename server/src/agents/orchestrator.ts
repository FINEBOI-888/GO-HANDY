import OpenAI from 'openai';
import { agents, type AgentName } from './registry.js';

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function runAgent(agentName: AgentName, userMessage: string) {
  const agent = agents[agentName];
  if (!agent) throw new Error('Unknown agent');
  if (!process.env.OPENAI_API_KEY) throw new Error('AI service is not configured');

  const response = await client.responses.create({
    model: process.env.OPENAI_MODEL || 'gpt-5',
    instructions: `${agent.systemInstruction}\nPurpose: ${agent.purpose}\nAllowed tools: ${agent.allowedTools.join(', ')}. No tools are connected in this starter build; never claim to have taken an external action.`,
    input: userMessage,
  });

  return {
    agent: agent.name,
    response: response.output_text,
    humanApprovalRequired: agent.requiresHumanApproval,
  };
}