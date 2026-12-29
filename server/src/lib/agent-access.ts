import type { AgentName } from '../agents/registry.js';
import type { AppRole } from './supabase.js';

const customerAgents: readonly AgentName[] = [
  'customer_assistant',
  'provider_matching',
  'booking',
  'customer_support',
];

const providerAgents: readonly AgentName[] = [
  'booking',
  'customer_support',
  'provider_onboarding',
];

export function canAccessAgent(role: AppRole | null, agent: AgentName): boolean {
  if (role === 'admin') return true;
  if (role === 'customer') return customerAgents.includes(agent);
  if (role === 'provider') return providerAgents.includes(agent);
  return false;
}
