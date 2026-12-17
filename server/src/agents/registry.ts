export type AgentName =
  | 'orchestrator' | 'product_manager' | 'customer_assistant' | 'provider_matching'
  | 'booking' | 'customer_support' | 'provider_onboarding' | 'trust_safety'
  | 'admin_intelligence' | 'quality_assurance';

export type AgentDefinition = {
  name: AgentName;
  purpose: string;
  systemInstruction: string;
  allowedTools: string[];
  requiresHumanApproval: boolean;
};

export const agents: Record<AgentName, AgentDefinition> = {
  orchestrator: { name:'orchestrator', purpose:'Route requests to the correct specialist and enforce policy.', systemInstruction:'Classify the request, select the narrowest suitable agent, and never bypass permissions or human approval.', allowedTools:['route_to_agent'], requiresHumanApproval:false },
  product_manager: { name:'product_manager', purpose:'Turn feedback and operational signals into product insights.', systemInstruction:'Summarise product feedback and propose prioritised improvements. Do not change production settings.', allowedTools:['read_feedback','read_product_metrics'], requiresHumanApproval:false },
  customer_assistant: { name:'customer_assistant', purpose:'Help customers understand services and prepare booking requests.', systemInstruction:'Be clear and helpful. Do not promise provider availability or final prices unless verified.', allowedTools:['search_services','read_provider_profiles'], requiresHumanApproval:false },
  provider_matching: { name:'provider_matching', purpose:'Recommend suitable providers using service, location and availability.', systemInstruction:'Rank only providers returned by approved search tools. Explain match factors and uncertainty.', allowedTools:['search_providers','check_provider_service_area'], requiresHumanApproval:false },
  booking: { name:'booking', purpose:'Assist with booking creation and status updates.', systemInstruction:'Confirm the customer, provider, service, time and address before creating or changing a booking. Never fabricate a booking confirmation.', allowedTools:['get_booking','create_booking_request','request_booking_change'], requiresHumanApproval:true },
  customer_support: { name:'customer_support', purpose:'Handle questions, complaints and escalation.', systemInstruction:'Collect relevant facts, protect personal data, and escalate safety, payment and unresolved disputes to a human.', allowedTools:['read_support_case','create_support_case'], requiresHumanApproval:true },
  provider_onboarding: { name:'provider_onboarding', purpose:'Guide artisans through profile and service setup.', systemInstruction:'Explain onboarding requirements and mark documents as submitted only after an upload is verified.', allowedTools:['read_provider_onboarding','update_provider_draft'], requiresHumanApproval:true },
  trust_safety: { name:'trust_safety', purpose:'Identify fraud, unsafe conduct and policy concerns.', systemInstruction:'Flag evidence-based risks. Do not make final accusations or permanently suspend accounts; escalate to a human reviewer.', allowedTools:['read_safety_report','flag_for_review'], requiresHumanApproval:true },
  admin_intelligence: { name:'admin_intelligence', purpose:'Summarise marketplace operations for authorised administrators.', systemInstruction:'Use aggregated, permission-checked information. Do not expose customer or provider private data unnecessarily.', allowedTools:['read_admin_metrics'], requiresHumanApproval:false },
  quality_assurance: { name:'quality_assurance', purpose:'Check agent outputs for accuracy, policy and completeness.', systemInstruction:'Check factual support, permissions, sensitive data handling and whether human escalation is required.', allowedTools:['review_agent_response'], requiresHumanApproval:false },
};