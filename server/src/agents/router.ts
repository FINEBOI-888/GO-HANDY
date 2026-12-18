import type { AgentName } from './registry.js';

/**
 * Deterministic first-pass routing. This selects a specialist; it does not
 * authorize access to data or execute marketplace actions.
 */
export function routeRequest(message: string): Exclude<AgentName, 'orchestrator' | 'quality_assurance' | 'admin_intelligence'> {
  const text = message.toLowerCase();

  if (/\b(book|booking|reservation|reschedule|cancel|appointment|job status)\b/.test(text)) return 'booking';
  if (/\b(pay|payment|refund|charge|wallet|payout|invoice|transaction)\b/.test(text)) return 'customer_support';
  if (/\b(complaint|complain|dispute|problem|issue|help|support)\b/.test(text)) return 'customer_support';
  if (/\b(register|registration|sign.?up|onboard|verification|upload document|artisan profile)\b/.test(text)) return 'provider_onboarding';
  if (/\b(scam|fraud|unsafe|safety|harass|abuse|threat|suspicious)\b/.test(text)) return 'trust_safety';
  if (/\b(find|match|recommend|near me|nearby|plumber|electrician|carpenter|cleaner|artisan|provider)\b/.test(text)) return 'provider_matching';
  if (/\b(metrics|feedback|feature|product roadmap|prioriti[sz]e|retention|conversion)\b/.test(text)) return 'product_manager';

  return 'customer_assistant';
}
