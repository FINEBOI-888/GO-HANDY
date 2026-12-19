-- Extend the AI staff task allow-list for the marketing and sales specialists.
alter table public.ai_agent_tasks
  drop constraint if exists ai_agent_tasks_agent_name_check;

alter table public.ai_agent_tasks
  add constraint ai_agent_tasks_agent_name_check
  check (agent_name in (
    'orchestrator','product_manager','customer_assistant','provider_matching',
    'booking','customer_support','provider_onboarding','trust_safety',
    'admin_intelligence','quality_assurance','marketing_growth','sales_partnerships'
  ));
