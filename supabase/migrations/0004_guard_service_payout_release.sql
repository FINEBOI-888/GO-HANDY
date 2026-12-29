-- Atomically claim a completed service payout only when no dispute is active.
create or replace function public.claim_service_payout(p_payout_id uuid)
returns boolean language plpgsql security definer set search_path=public as $$
declare v_claimed uuid;
begin
  if auth.uid() is null then raise exception 'Sign in is required'; end if;
  update public.service_payouts p
    set status='processing', initiated_at=coalesce(initiated_at,now()), updated_at=now()
  from public.bookings b
  where p.id=p_payout_id
    and b.id=p.booking_id
    and b.status='completed'
    and p.status='held'
    and p.provider_id=b.provider_id;
  get diagnostics v_claimed = row_count;
  return v_claimed = 1;
end;
$$;
revoke all on function public.claim_service_payout(uuid) from public, anon, authenticated;
grant execute on function public.claim_service_payout(uuid) to service_role;
