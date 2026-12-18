import type { AgentName } from './registry.js';

export const agentIdentities: Record<AgentName, {
  displayName: string;
  title: string;
  reportingLine: string;
}> = {
  orchestrator: { displayName: 'Alexander "Alex" Morgan', title: 'Chief AI Orchestrator', reportingLine: 'Reports to Go Handy leadership' },
  product_manager: { displayName: 'Olivia Bennett', title: 'Product Strategist', reportingLine: 'Reports to Alex Morgan' },
  customer_assistant: { displayName: 'Sophie Carter', title: 'Customer Experience Specialist', reportingLine: 'Reports to Alex Morgan' },
  provider_matching: { displayName: 'Ethan Brooks', title: 'Artisan Matching Specialist', reportingLine: 'Reports to Alex Morgan' },
  booking: { displayName: 'Jacob Turner', title: 'Booking Coordinator', reportingLine: 'Reports to Alex Morgan' },
  customer_support: { displayName: 'Emma Clarke', title: 'Customer Support Specialist', reportingLine: 'Reports to Alex Morgan' },
  provider_onboarding: { displayName: 'Amelia Foster', title: 'Artisan Onboarding Specialist', reportingLine: 'Reports to Alex Morgan' },
  trust_safety: { displayName: 'Grace Mitchell', title: 'Trust and Safety Specialist', reportingLine: 'Reports to Alex Morgan and escalates to a human reviewer' },
  admin_intelligence: { displayName: 'Lucas Reed', title: 'Marketplace Intelligence Analyst', reportingLine: 'Reports to Alex Morgan; admin access required' },
  quality_assurance: { displayName: 'Charlotte Hayes', title: 'Quality Assurance Reviewer', reportingLine: 'Reviews specialist work and reports to Alex Morgan' },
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
    limitations: ['The current AI starter has no connected marketplace action tools. The agent generated a response but did not create bookings, process payments, or change accounts.'],
    nextStep: input.humanApprovalRequired
      ? 'Send the proposed action to the authorised human approval workflow.'
      : 'Review the response and retain this report in the operations audit trail.',
    reportedAt: new Date().toISOString(),
  };
}
