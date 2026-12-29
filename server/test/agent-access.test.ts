import assert from 'node:assert/strict';
import test from 'node:test';
import { canAccessAgent } from '../src/lib/agent-access.js';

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
  const allowed = new Set([
    'customer_assistant',
    'provider_matching',
    'booking',
    'customer_support',
  ]);
  for (const agent of agents) {
    assert.equal(canAccessAgent('customer', agent), allowed.has(agent), agent);
  }
});

test('provider access is limited to provider-facing agents', () => {
  const allowed = new Set(['booking', 'customer_support', 'provider_onboarding']);
  for (const agent of agents) {
    assert.equal(canAccessAgent('provider', agent), allowed.has(agent), agent);
  }
});

test('administrators can access every registered agent', () => {
  for (const agent of agents) {
    assert.equal(canAccessAgent('admin', agent), true, agent);
  }
});

test('missing or unconfigured roles are denied', () => {
  for (const agent of agents) {
    assert.equal(canAccessAgent(null, agent), false, agent);
  }
});
