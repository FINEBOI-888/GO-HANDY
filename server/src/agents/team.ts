import type { AgentName } from './registry.js';

export const agentIdentities: Record<AgentName, { displayName: string; title: string; reportingLine: string }> = {
  orchestrator: { displayName: 'Atlas', title: 'Chief AI Orchestrator', reportingLine: 'Reports to the Go Handy operations lead' },
  product_manager: { displayName: 'Nova', title: 'Product Strategist', reportingLine: 'Reports to Atlas' },
  customer_assistant: { displayName: 'Maya', title: 'Customer Experience Specialist', reportingLine: 'Reports to Atlas' },
  provider_matching: { displayName: 'Scout', title: 'Artisan Matching Specialist', reportingLine: 'Reports to Atlas' },
  booking: { displayName: 'Booker', title: 'Booking Coordinator', reportingLine: 'Reports to Atlas' },
  customer_support: { displayName: 'Echo', title: 'Customer Support Specialist', reportingLine: 'Reports to Atlas' },
  provider_onboarding: { displayName: 'Sage', title: 'Artisan Onboarding Specialist', reportingLine: 'Reports to Atlas' },
  trust_safety: { displayName: 'Aegis', title: 'Trust and Safety Specialist', reportingLine: 'Reports to Atlas and escalates to a human reviewer' },
  admin_intelligence: { displayName: 'Orion', title: 'Marketplace Intelligence Analyst', reportingLine: 'Reports to Atlas; admin access required' },
  quality_assurance: { displayName: 'Verity', title: 'Quality Assurance Reviewer', reportingLine: 'Reviews specialist output and reports to Atlas' },
};

export type AgentTaskReport = {
  agent: AgentName;
  displayName: string;
  title: string;
  status: 'completed' | 'blocked' | 'needs_human_approval';
  summary: string;
  actionsTaken: string[];
  limitations: string[];
  nextStep: string;
  reportedAt: string;
};

export function buildTaskReport(input: {
  agent: AgentName;
  summary: string;
  humanApprovalRequired: boolean;
}): AgentTaskReport {
  const identity = agentIdentities[input.agent];
  return {
    agent: input.agent,
    displayName: identity.displayName,
    title: identity.title,
    status: input.humanApprovalRequired ? 'needs_human_approval' : 'completed',
    summary: input.summary,
    actionsTaken: [],
    limitations: ['This AI response did not execute external marketplace actions; connected tools and verified permissions are required for bookings, payments, account changes, and enforcement.'],
    nextStep: input.humanApprovalRequired ? 'Route the proposed action to the authorised human approval flow.' : 'Return the response and retain this report for the application audit trail.',
    reportedAt: new Date().toISOString(),
  };
}
