import assert from 'node:assert/strict';
import test from 'node:test';
import { canAccessAgent, getAccessibleAgents } from '../src/lib/agent-access.js';

const agents = [
  'orchestrator',
  'product_manager',
  'customer_assistant',
  'provider_matching',
  'booking',
  'customer_support',
  'provider_onboarding',
  'trust_safety',
  'admin_intelligence',
  'quality_assurance',
  'marketing_growth',
  'sales_partnerships',
] as const;

test('customer access is limited to customer-facing agents', () => {
  const allowed = ['customer_assistant', 'provider_matching', 'booking', 'customer_support'];
  for (const agent of agents) assert.equal(canAccessAgent('customer', agent), allowed.includes(agent), agent);
  assert.deepEqual(getAccessibleAgents('customer'), allowed);
});

test('provider access is limited to provider-facing agents', () => {
  const allowed = ['booking', 'customer_support', 'provider_onboarding'];
  for (const agent of agents) assert.equal(canAccessAgent('provider', agent), allowed.includes(agent), agent);
  assert.deepEqual(new Set(getAccessibleAgents('provider')), new Set(allowed));
});

test('administrators can access every registered agent', () => {
  for (const agent of agents) assert.equal(canAccessAgent('admin', agent), true, agent);
  assert.deepEqual(getAccessibleAgents('admin'), [...agents]);
});

test('missing or unconfigured roles receive no agent access', () => {
  for (const agent of agents) assert.equal(canAccessAgent(null, agent), false, agent);
  assert.deepEqual(getAccessibleAgents(null), []);
});
