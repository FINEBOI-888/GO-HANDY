-- Preserve a visible approval state for agent work that requires a human decision.
alter table public.ai_agent_tasks
  drop constraint if exists ai_agent_tasks_status_check;

alter table public.ai_agent_tasks
  add constraint ai_agent_tasks_status_check
  check (status in ('queued','in_progress','completed','needs_human_approval','failed','cancelled'));
