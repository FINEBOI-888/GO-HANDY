create table if not exists public.ai_agent_reports (
  id uuid primary key default gen_random_uuid(),
  agent_name text not null,
  display_name text not null,
  title text not null,
  status text not null check (status in ('completed','blocked','needs_human_approval')),
  summary text not null,
  actions_taken jsonb not null default '[]'::jsonb,
  limitations jsonb not null default '[]'::jsonb,
  next_step text not null,
  reported_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);
create index if not exists ai_agent_reports_reported_at_idx on public.ai_agent_reports (reported_at desc);
alter table public.ai_agent_reports enable row level security;
-- No direct client policies: reports are read/written only by the server after admin authorization.
revoke all on public.ai_agent_reports from anon, authenticated;
grant all on public.ai_agent_reports to service_role;
