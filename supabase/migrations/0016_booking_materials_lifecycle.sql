-- Booking-linked materials and post-completion labour lifecycle.
-- Payment confirmations are service-role callbacks after provider verification.
alter table public.bookings
  add column if not exists workflow_stage text not null default 'requesting',
  add column if not exists final_labour_amount_ngn numeric(12,2),
  add column if not exists labour_submitted_at timestamptz,
  add column if not exists labour_paid_at timestamptz;

alter table public.bookings drop constraint if exists bookings_workflow_stage_check;
alter table public.bookings add constraint bookings_workflow_stage_check check (workflow_stage in (
  'requesting','assessment','awaiting_materials_payment','materials_payment_confirmed',
  'preparation','materials_dispatched','materials_delivered','in_progress',
  'work_completed','labour_payment_pending','completed','disputed'
));
alter table public.bookings add constraint bookings_final_labour_amount_check
  check (final_labour_amount_ngn is null or final_labour_amount_ngn >= 0);

create table if not exists public.booking_material_orders (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  customer_id uuid not null references public.profiles(id),
  provider_id uuid not null references public.profiles(id),
  vendor_name text not null,
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment','paid','vendor_confirmed','dispatched','delivered','cancelled')),
  subtotal_ngn numeric(12,2) not null check (subtotal_ngn > 0),
  commission_rate_bps integer not null default 1500 check (commission_rate_bps = 1500),
  commission_ngn numeric(12,2) not null check (commission_ngn >= 0),
  vendor_net_ngn numeric(12,2) not null check (vendor_net_ngn >= 0),
  payment_reference text unique,
  paid_at timestamptz,
  vendor_confirmed_at timestamptz,
  dispatched_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.booking_material_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.booking_material_orders(id) on delete cascade,
  item_name text not null,
  quantity integer not null check (quantity between 1 and 1000),
  unit_price_ngn numeric(12,2) not null check (unit_price_ngn >= 0),
  line_total_ngn numeric(12,2) generated always as (quantity * unit_price_ngn) stored
);
alter table public.booking_material_orders enable row level security;
alter table public.booking_material_items enable row level security;
drop policy if exists "booking participants read materials orders" on public.booking_material_orders;
create policy "booking participants read materials orders" on public.booking_material_orders
  for select to authenticated using (customer_id = auth.uid() or provider_id = auth.uid());
drop policy if exists "booking participants read material items" on public.booking_material_items;
create policy "booking participants read material items" on public.booking_material_items
  for select to authenticated using (exists (
    select 1 from public.booking_material_orders o
    where o.id = order_id and (o.customer_id = auth.uid() or o.provider_id = auth.uid())
  ));
revoke insert, update, delete on public.booking_material_orders from anon, authenticated;
revoke insert, update, delete on public.booking_material_items from anon, authenticated;

-- Quote approval records the customer's agreement to the estimated labour scope;
-- it does not start repair work or collect the labour payment.
create or replace function public.approve_booking_quote(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.bookings
     set quote_approved_at = now(), workflow_stage = 'awaiting_materials_payment', updated_at = now()
   where id = p_booking_id and customer_id = auth.uid() and provider_id is not null
     and quote_amount_ngn is not null and quote_approved_at is null and status = 'accepted';
  if not found then raise exception 'No pending quote is available for approval'; end if;
end;
$$;
revoke all on function public.approve_booking_quote(uuid) from public, anon;
grant execute on function public.approve_booking_quote(uuid) to authenticated;

create or replace function public.create_booking_material_order(
  p_booking_id uuid, p_vendor_name text, p_items jsonb
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  b public.bookings%rowtype;
  order_id uuid;
  subtotal numeric(12,2);
  commission numeric(12,2);
begin
  select * into b from public.bookings where id=p_booking_id for update;
  if not found or b.provider_id <> auth.uid() or b.status <> 'accepted'
     or b.quote_approved_at is null or b.workflow_stage <> 'awaiting_materials_payment' then
    raise exception 'Only the assigned artisan can prepare materials after quote approval';
  end if;
  if nullif(trim(p_vendor_name),'') is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then raise exception 'Vendor and material items are required'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) x
    where nullif(trim(x->>'item_name'),'') is null
       or coalesce((x->>'quantity')::integer,0) not between 1 and 1000
       or coalesce((x->>'unit_price_ngn')::numeric,-1) < 0) then
    raise exception 'Each material needs a name, positive quantity and non-negative unit price';
  end if;
  select sum((x->>'quantity')::integer * (x->>'unit_price_ngn')::numeric)
    into subtotal from jsonb_array_elements(p_items) x;
  if subtotal is null or subtotal <= 0 then raise exception 'Materials total must be greater than zero'; end if;
  commission := round(subtotal * 0.15, 2);
  insert into public.booking_material_orders(
    booking_id,customer_id,provider_id,vendor_name,subtotal_ngn,commission_ngn,vendor_net_ngn
  ) values (b.id,b.customer_id,b.provider_id,trim(p_vendor_name),subtotal,commission,subtotal-commission)
  returning id into order_id;
  insert into public.booking_material_items(order_id,item_name,quantity,unit_price_ngn)
    select order_id,trim(x->>'item_name'),(x->>'quantity')::integer,(x->>'unit_price_ngn')::numeric
    from jsonb_array_elements(p_items) x;
  return order_id;
end;
$$;
revoke all on function public.create_booking_material_order(uuid,text,jsonb) from public, anon;
grant execute on function public.create_booking_material_order(uuid,text,jsonb) to authenticated;

-- Trusted payment-provider callback: call only after verifying the provider transaction.
create or replace function public.confirm_booking_materials_payment(p_order_id uuid,p_reference text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.role() <> 'service_role' then raise exception 'Service role is required'; end if;
  update public.booking_material_orders set status='paid',payment_reference=p_reference,paid_at=now(),updated_at=now()
   where id=p_order_id and status='awaiting_payment';
  if not found then
    if exists(select 1 from public.booking_material_orders where id=p_order_id and status in ('paid','vendor_confirmed','dispatched','delivered') and payment_reference=p_reference) then return; end if;
    raise exception 'Materials order is not awaiting payment';
  end if;
  update public.bookings set workflow_stage='materials_payment_confirmed',updated_at=now()
   where id=(select booking_id from public.booking_material_orders where id=p_order_id);
end;
$$;
revoke all on function public.confirm_booking_materials_payment(uuid,text) from public, anon, authenticated;
grant execute on function public.confirm_booking_materials_payment(uuid,text) to service_role;

-- Vendor confirmation starts safe artisan preparation immediately; it is not delivery.
create or replace function public.confirm_booking_vendor_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.role() <> 'service_role' then raise exception 'Service role is required'; end if;
  update public.booking_material_orders set status='vendor_confirmed',vendor_confirmed_at=now(),updated_at=now()
   where id=p_order_id and status='paid';
  if not found then raise exception 'A paid materials order is required for vendor confirmation'; end if;
  update public.bookings set workflow_stage='preparation',updated_at=now()
   where id=(select booking_id from public.booking_material_orders where id=p_order_id);
end;
$$;
revoke all on function public.confirm_booking_vendor_order(uuid) from public, anon, authenticated;
grant execute on function public.confirm_booking_vendor_order(uuid) to service_role;

create or replace function public.mark_booking_materials_dispatched(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.role() <> 'service_role' then raise exception 'Service role is required'; end if;
  update public.booking_material_orders set status='dispatched',dispatched_at=now(),updated_at=now()
   where id=p_order_id and status='vendor_confirmed';
  if not found then raise exception 'Vendor must confirm the order before dispatch'; end if;
  update public.bookings set workflow_stage='materials_dispatched',updated_at=now()
   where id=(select booking_id from public.booking_material_orders where id=p_order_id);
end;
$$;
revoke all on function public.mark_booking_materials_dispatched(uuid) from public, anon, authenticated;
grant execute on function public.mark_booking_materials_dispatched(uuid) to service_role;

create or replace function public.confirm_booking_materials_received(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_booking_id uuid;
begin
  update public.booking_material_orders set status='delivered',delivered_at=now(),updated_at=now()
   where id=p_order_id and provider_id=auth.uid() and status='dispatched'
   returning booking_id into v_booking_id;
  if v_booking_id is null then raise exception 'Only the assigned artisan can confirm receipt after dispatch'; end if;
  update public.bookings set workflow_stage='materials_delivered',status='in_progress',updated_at=now()
   where id=v_booking_id and status='accepted';
end;
$$;
revoke all on function public.confirm_booking_materials_received(uuid) from public, anon;
grant execute on function public.confirm_booking_materials_received(uuid) to authenticated;

create or replace function public.confirm_booking_no_materials_required(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.bookings set workflow_stage='in_progress',status='in_progress',updated_at=now()
   where id=p_booking_id and provider_id=auth.uid() and status='accepted'
     and quote_approved_at is not null and workflow_stage='awaiting_materials_payment'
     and not exists(select 1 from public.booking_material_orders o where o.booking_id=p_booking_id);
  if not found then raise exception 'This booking is not eligible for a no-materials work start'; end if;
end;
$$;
revoke all on function public.confirm_booking_no_materials_required(uuid) from public, anon;
grant execute on function public.confirm_booking_no_materials_required(uuid) to authenticated;

create or replace function public.submit_booking_work_completion(p_booking_id uuid,p_final_labour_amount_ngn numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.bookings set workflow_stage='labour_payment_pending',
    final_labour_amount_ngn=p_final_labour_amount_ngn,labour_submitted_at=now(),updated_at=now()
   where id=p_booking_id and provider_id=auth.uid() and status='in_progress'
     and workflow_stage in ('materials_delivered','in_progress')
     and p_final_labour_amount_ngn > 0;
  if not found then raise exception 'Only the assigned artisan can submit a positive final labour charge after work starts'; end if;
end;
$$;
revoke all on function public.submit_booking_work_completion(uuid,numeric) from public, anon;
grant execute on function public.submit_booking_work_completion(uuid,numeric) to authenticated;

create or replace function public.confirm_booking_labour_payment(p_booking_id uuid,p_reference text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.role() <> 'service_role' then raise exception 'Service role is required'; end if;
  update public.bookings set workflow_stage='completed',status='completed',labour_paid_at=now(),updated_at=now()
   where id=p_booking_id and workflow_stage='labour_payment_pending' and final_labour_amount_ngn > 0;
  if not found then
    if exists(select 1 from public.bookings where id=p_booking_id and workflow_stage='completed') then return; end if;
    raise exception 'Booking is not awaiting labour payment';
  end if;
end;
$$;
revoke all on function public.confirm_booking_labour_payment(uuid,text) from public, anon, authenticated;
grant execute on function public.confirm_booking_labour_payment(uuid,text) to service_role;

-- Disputes freeze the workflow. Existing payout guards can key off booking status.
create or replace function public.flag_booking_disputed(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.bookings set status='disputed',workflow_stage='disputed',updated_at=now()
   where id=p_booking_id and (customer_id=auth.uid() or provider_id=auth.uid())
     and status in ('accepted','in_progress','completed');
  if not found then raise exception 'Booking cannot be disputed in its current state'; end if;
end;
$$;
revoke all on function public.flag_booking_disputed(uuid) from public, anon;
grant execute on function public.flag_booking_disputed(uuid) to authenticated;

do $$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='booking_material_orders') then
      alter publication supabase_realtime add table public.booking_material_orders;
    end if;
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='booking_material_items') then
      alter publication supabase_realtime add table public.booking_material_items;
    end if;
  end if;
end $$;
