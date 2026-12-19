create table if not exists public.ai_agent_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 160),
  description text not null check (char_length(trim(description)) between 3 and 6000),
  agent_name text not null check (agent_name in (
    'orchestrator','product_manager','customer_assistant','provider_matching',
    'booking','customer_support','provider_onboarding','trust_safety',
    'admin_intelligence','quality_assurance'
  )),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  status text not null default 'queued' check (status in ('queued','in_progress','completed','failed','cancelled')),
  created_by uuid not null references auth.users(id),
  report_id uuid references public.ai_agent_reports(id) on delete set null,
  last_error text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz
);
create index if not exists ai_agent_tasks_created_at_idx on public.ai_agent_tasks(created_at desc);
create index if not exists ai_agent_tasks_status_idx on public.ai_agent_tasks(status, priority);
alter table public.ai_agent_tasks enable row level security;
revoke all on public.ai_agent_tasks from anon, authenticated;
grant all on public.ai_agent_tasks to service_role;
