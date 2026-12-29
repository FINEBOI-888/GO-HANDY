-- Complete the stage timestamps and retain the verified labour payment reference.
alter table public.bookings
  add column if not exists labour_payment_reference text unique;

create or replace function public.confirm_booking_arrival(p_booking_id uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  update public.bookings
     set arrived_at=now(), workflow_stage='assessment', updated_at=now()
   where id=p_booking_id and provider_id=auth.uid() and status='accepted' and arrived_at is null;
  if not found then raise exception 'Only the assigned artisan can confirm arrival'; end if;
end;
$$;
revoke all on function public.confirm_booking_arrival(uuid) from public, anon;
grant execute on function public.confirm_booking_arrival(uuid) to authenticated;

create or replace function public.start_booking_assessment(p_booking_id uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  update public.bookings
     set assessment_started_at=now(), assessment_ends_at=now()+interval '20 minutes',
         workflow_stage='assessment', updated_at=now()
   where id=p_booking_id and customer_id=auth.uid() and provider_id is not null
     and arrived_at is not null and assessment_started_at is null and status='accepted';
  if not found then raise exception 'Arrival must be confirmed before the customer starts the assessment'; end if;
end;
$$;
revoke all on function public.start_booking_assessment(uuid) from public, anon;
grant execute on function public.start_booking_assessment(uuid) to authenticated;

create or replace function public.confirm_booking_labour_payment(p_booking_id uuid,p_reference text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if auth.role() <> 'service_role' then raise exception 'Service role is required'; end if;
  if nullif(trim(p_reference),'') is null then raise exception 'Verified payment reference is required'; end if;
  update public.bookings set workflow_stage='completed',status='completed',
    labour_paid_at=now(),labour_payment_reference=trim(p_reference),updated_at=now()
   where id=p_booking_id and workflow_stage='labour_payment_pending'
     and final_labour_amount_ngn > 0 and labour_payment_reference is null;
  if not found then
    if exists(select 1 from public.bookings where id=p_booking_id and workflow_stage='completed'
      and labour_payment_reference=trim(p_reference)) then return; end if;
    raise exception 'Booking is not awaiting this labour payment';
  end if;
end;
$$;
revoke all on function public.confirm_booking_labour_payment(uuid,text) from public, anon, authenticated;
grant execute on function public.confirm_booking_labour_payment(uuid,text) to service_role;
