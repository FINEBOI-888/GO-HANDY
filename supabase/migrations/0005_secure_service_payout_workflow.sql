-- Service-role-only RPCs for the server-side completion and payout workflow.
create or replace function public.confirm_booking_completion_for_customer(
  p_booking_id uuid, p_customer_id uuid
) returns void
language plpgsql security definer set search_path=public as $$
begin
  if auth.role() <> 'service_role' then raise exception 'Service role is required'; end if;
  update public.bookings b set status='completed', updated_at=now()
  where b.id=p_booking_id and b.customer_id=p_customer_id and b.status='in_progress'
    and exists(select 1 from public.payments p where p.booking_id=b.id and p.payment_kind='service' and p.status='paid');
  if not found then
    if exists(select 1 from public.bookings where id=p_booking_id and customer_id=p_customer_id and status='completed') then return; end if;
    raise exception 'A paid in-progress booking is required before completion can be confirmed';
  end if;
end;
$$;
revoke all on function public.confirm_booking_completion_for_customer(uuid,uuid) from public,anon,authenticated;
grant execute on function public.confirm_booking_completion_for_customer(uuid,uuid) to service_role;

create or replace function public.claim_service_payout_after_completion(p_booking_id uuid)
returns table(payout_id uuid, amount_kobo bigint, transfer_reference text, provider_id uuid)
language plpgsql security definer set search_path=public as $$
declare v_booking_status text;
begin
  if auth.role() <> 'service_role' then raise exception 'Service role is required'; end if;
  select b.status into v_booking_status from public.bookings b where b.id=p_booking_id for update;
  if v_booking_status is distinct from 'completed' then raise exception 'Booking is not completed or is disputed'; end if;
  return query
    update public.service_payouts p
      set status='processing', initiated_at=coalesce(p.initiated_at,now()), updated_at=now()
    where p.booking_id=p_booking_id and p.status='held'
    returning p.id,p.amount_kobo,p.transfer_reference,p.provider_id;
end;
$$;
revoke all on function public.claim_service_payout_after_completion(uuid) from public,anon,authenticated;
grant execute on function public.claim_service_payout_after_completion(uuid) to service_role;

create or replace function public.record_service_payout_result(
  p_booking_id uuid, p_status text, p_transfer_code text default null, p_failure_reason text default null
) returns void language plpgsql security definer set search_path=public as $$
begin
  if auth.role() <> 'service_role' then raise exception 'Service role is required'; end if;
  if p_status not in ('pending','success','failed','reversed','blocked_dispute') then raise exception 'Invalid payout status'; end if;
  update public.service_payouts set
    status=p_status, transfer_code=coalesce(p_transfer_code,transfer_code),
    failure_reason=p_failure_reason,
    settled_at=case when p_status='success' then now() else settled_at end,
    updated_at=now()
  where booking_id=p_booking_id;
  if not found then raise exception 'Payout record not found'; end if;
end;
$$;
revoke all on function public.record_service_payout_result(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.record_service_payout_result(uuid,text,text,text) to service_role;

create or replace function public.block_service_payout_on_dispute()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status='disputed' and old.status is distinct from 'disputed' then
    update public.service_payouts set status='blocked_dispute',updated_at=now()
    where booking_id=new.id and status in ('held','pending','failed');
  end if;
  return new;
end;
$$;
drop trigger if exists booking_dispute_blocks_service_payout on public.bookings;
create trigger booking_dispute_blocks_service_payout after update of status on public.bookings
for each row execute function public.block_service_payout_on_dispute();
revoke all on function public.block_service_payout_on_dispute() from public,anon,authenticated;
