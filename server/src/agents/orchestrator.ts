import OpenAI from 'openai';
import { agents, type AgentName } from './registry.js';
import { buildTaskReport } from './team.js';
import { supabaseAdmin } from '../lib/supabase.js';

export async function runAgent(agentName: AgentName, userMessage: string, userId: string) {
  const agent = agents[agentName];
  if (!agent) throw new Error('Unknown agent');
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('AI service is not configured');

  const client = new OpenAI({ apiKey });
  const response = await client.responses.create({
    model: process.env.OPENAI_MODEL || 'gpt-5',
    instructions: `${agent.systemInstruction}\nPurpose: ${agent.purpose}\nAllowed tools: ${agent.allowedTools.join(', ')}. No marketplace action tools are connected; never claim to have taken an external action.`,
    input: userMessage,
  });

  const report = buildTaskReport({
    agent: agent.name,
    summary: response.output_text,
    humanApprovalRequired: agent.requiresHumanApproval,
  });
  const { data, error } = await supabaseAdmin.from('ai_agent_reports').insert({
    agent_name: report.agent,
    display_name: report.displayName,
    title: report.title,
    status: report.status,
    summary: report.summary,
    actions_taken: report.actionsTaken,
    limitations: report.limitations,
    next_step: report.nextStep,
    reported_at: report.reportedAt,
    created_by: userId,
  }).select('id').single();
  if (error) throw new Error('Could not save AI task report: ' + error.message);

  return {
    agent: agent.name,
    displayName: report.displayName,
    title: report.title,
    response: response.output_text,
    humanApprovalRequired: agent.requiresHumanApproval,
    report: { ...report, id: data.id },
  };
}
