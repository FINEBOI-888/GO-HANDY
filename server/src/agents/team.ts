import type { AgentName } from './registry.js';

export const agentIdentities: Record<AgentName, { displayName: string; title: string; reportingLine: string }> = {
  orchestrator: { displayName: 'Alex Morgan', title: 'Chief AI Orchestrator', reportingLine: 'Reports to Go Handy leadership' },
  product_manager: { displayName: 'Todd Walker', title: 'Product Strategist', reportingLine: 'Reports to Alex Morgan' },
  customer_assistant: { displayName: 'Sophie Carter', title: 'Customer Experience Specialist', reportingLine: 'Reports to Alex Morgan' },
  provider_matching: { displayName: 'Ethan Brooks', title: 'Artisan Matching Specialist', reportingLine: 'Reports to Alex Morgan' },
  booking: { displayName: 'Jacob Turner', title: 'Booking Coordinator', reportingLine: 'Reports to Alex Morgan' },
  customer_support: { displayName: 'Emma Clarke', title: 'Customer Support Specialist', reportingLine: 'Reports to Alex Morgan' },
  provider_onboarding: { displayName: 'Amelia Foster', title: 'Artisan Onboarding Specialist', reportingLine: 'Reports to Alex Morgan' },
  trust_safety: { displayName: 'Grace Mitchell', title: 'Trust and Safety Specialist', reportingLine: 'Escalates to a human reviewer' },
  admin_intelligence: { displayName: 'Jason Reed', title: 'Marketplace Intelligence Analyst', reportingLine: 'Admin-only; reports to Alex Morgan' },
  quality_assurance: { displayName: 'Charlotte Hayes', title: 'Quality Assurance Reviewer', reportingLine: 'Reviews specialist outputs' },
  marketing_growth: { displayName: 'Olivia Bennett', title: 'Marketing & Growth Director', reportingLine: 'Reports to Alex Morgan' },
  sales_partnerships: { displayName: 'Daniel Okafor', title: 'Sales & Partnerships Specialist', reportingLine: 'Reports to Olivia Bennett and Alex Morgan' },
};

export function buildTaskReport(agent: AgentName, summary: string, approvalRequired: boolean) {
  const identity = agentIdentities[agent];
  return {
    agent,
    displayName: identity.displayName,
    title: identity.title,
    status: approvalRequired ? 'needs_human_approval' as const : 'completed' as const,
    summary,
    actionsTaken: [] as string[],
    limitations: ['No live marketplace action tools are connected yet. This report records AI work only; it does not confirm a booking, payment, refund or account change.'],
    nextStep: approvalRequired ? 'Send any proposed sensitive action to an authorised human reviewer.' : 'Review the response and retain it in the operations history.',
    reportedAt: new Date().toISOString(),
  };
}
