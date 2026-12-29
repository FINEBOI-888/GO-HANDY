-- Go Handy dual-stream payment foundation. All money is integer kobo.
-- Apply to staging first; application payment routes are locked to Paystack test mode.

create table if not exists public.marketplace_vendors (
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid not null unique references public.profiles(id) on delete restrict,
 display_name text not null,
 paystack_subaccount_code text unique,
 is_active boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.marketplace_products (
 id uuid primary key default gen_random_uuid(),
 vendor_id uuid not null references public.marketplace_vendors(id) on delete restrict,
 sku text, name text not null, description text,
 price_kobo bigint not null check (price_kobo > 0),
 currency text not null default 'NGN' check (currency = 'NGN'),
 is_active boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (vendor_id, sku)
);
create table if not exists public.marketplace_orders (
 id uuid primary key default gen_random_uuid(),
 customer_id uuid not null references public.profiles(id) on delete restrict,
 vendor_id uuid not null references public.marketplace_vendors(id) on delete restrict,
 status text not null default 'pending_payment' check (status in ('pending_payment','paid','cancelled','partially_refunded','refunded','disputed')),
 currency text not null default 'NGN' check (currency = 'NGN'),
 subtotal_kobo bigint not null check (subtotal_kobo > 0),
 commission_bps integer not null default 1500 check (commission_bps = 1500),
 commission_kobo bigint not null check (commission_kobo >= 0),
 vendor_net_kobo bigint not null check (vendor_net_kobo >= 0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (commission_kobo + vendor_net_kobo = subtotal_kobo)
);
create table if not exists public.marketplace_order_items (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.marketplace_orders(id) on delete cascade,
 product_id uuid not null references public.marketplace_products(id) on delete restrict,
 product_name text not null,
 quantity integer not null check (quantity between 1 and 100),
 unit_price_kobo bigint not null check (unit_price_kobo > 0),
 line_total_kobo bigint not null check (line_total_kobo = unit_price_kobo * quantity),
 created_at timestamptz not null default now()
);
create table if not exists public.payments (
 id uuid primary key default gen_random_uuid(),
 customer_id uuid not null references public.profiles(id) on delete restrict,
 payment_kind text not null check (payment_kind in ('service','materials')),
 booking_id uuid references public.bookings(id) on delete restrict,
 order_id uuid references public.marketplace_orders(id) on delete restrict,
 amount_kobo bigint not null check (amount_kobo > 0),
 commission_bps integer not null default 1500 check (commission_bps = 1500),
 commission_kobo bigint not null check (commission_kobo >= 0),
 partner_net_kobo bigint not null check (partner_net_kobo >= 0),
 currency text not null default 'NGN' check (currency = 'NGN'),
 status text not null default 'initializing' check (status in ('initializing','pending','paid','failed','refunded','disputed')),
 provider text not null default 'paystack' check (provider = 'paystack'),
 provider_reference text not null unique,
 provider_transaction_id text,
 authorization_url text, access_code text, idempotency_key text,
 provider_payload jsonb not null default '{}'::jsonb,
 paid_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check ((payment_kind = 'service' and booking_id is not null and order_id is null)
     or (payment_kind = 'materials' and order_id is not null and booking_id is null)),
 check (commission_kobo + partner_net_kobo = amount_kobo)
);
create unique index if not exists payments_one_service_payment_per_booking on public.payments(booking_id) where payment_kind = 'service';
create unique index if not exists payments_one_material_payment_per_order on public.payments(order_id) where payment_kind = 'materials';
create unique index if not exists payments_idempotency_key_unique on public.payments(customer_id,idempotency_key) where idempotency_key is not null;

create table if not exists public.provider_payout_accounts (
 provider_id uuid primary key references public.profiles(id) on delete restrict,
 paystack_recipient_code text not null unique,
 verified_account_name text not null,
 bank_name text not null,
 account_number_last4 text not null check (account_number_last4 ~ '^[0-9]{4}$'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.service_payouts (
 id uuid primary key default gen_random_uuid(),
 booking_id uuid not null unique references public.bookings(id) on delete restrict,
 provider_id uuid not null references public.profiles(id) on delete restrict,
 payment_id uuid not null unique references public.payments(id) on delete restrict,
 amount_kobo bigint not null check (amount_kobo > 0),
 status text not null default 'held' check (status in ('held','processing','pending','success','failed','reversed','blocked_dispute')),
 transfer_reference text not null unique, transfer_code text, failure_reason text,
 initiated_at timestamptz, settled_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists payments_customer_created_idx on public.payments(customer_id,created_at desc);
create index if not exists marketplace_orders_vendor_created_idx on public.marketplace_orders(vendor_id,created_at desc);
create index if not exists service_payouts_provider_created_idx on public.service_payouts(provider_id,created_at desc);

alter table public.marketplace_vendors enable row level security;
alter table public.marketplace_products enable row level security;
alter table public.marketplace_orders enable row level security;
alter table public.marketplace_order_items enable row level security;
alter table public.payments enable row level security;
alter table public.provider_payout_accounts enable row level security;
alter table public.service_payouts enable row level security;

create policy "active vendors are public" on public.marketplace_vendors for select to authenticated
 using (is_active or owner_user_id = auth.uid());
create policy "vendors read own products and active products are public" on public.marketplace_products for select to authenticated
 using (is_active or exists (select 1 from public.marketplace_vendors v where v.id=vendor_id and v.owner_user_id=auth.uid()));
create policy "vendors manage own products" on public.marketplace_products for all to authenticated
 using (exists (select 1 from public.marketplace_vendors v where v.id=vendor_id and v.owner_user_id=auth.uid()))
 with check (exists (select 1 from public.marketplace_vendors v where v.id=vendor_id and v.owner_user_id=auth.uid()));
create policy "customers and vendors read marketplace orders" on public.marketplace_orders for select to authenticated
 using (customer_id=auth.uid() or exists (select 1 from public.marketplace_vendors v where v.id=vendor_id and v.owner_user_id=auth.uid()));
create policy "customers and vendors read marketplace order items" on public.marketplace_order_items for select to authenticated
 using (exists (select 1 from public.marketplace_orders o where o.id=order_id and
   (o.customer_id=auth.uid() or exists (select 1 from public.marketplace_vendors v where v.id=o.vendor_id and v.owner_user_id=auth.uid()))));
create policy "customers read own payments" on public.payments for select to authenticated using (customer_id=auth.uid());
create policy "providers read own payout account" on public.provider_payout_accounts for select to authenticated using (provider_id=auth.uid());
create policy "providers read own service payouts" on public.service_payouts for select to authenticated using (provider_id=auth.uid());

-- No client writes for payment, order, payout, payout-account or vendor records.
revoke all on public.payments,public.marketplace_orders,public.marketplace_order_items,public.service_payouts,public.provider_payout_accounts from anon,authenticated;
grant select on public.payments,public.marketplace_orders,public.marketplace_order_items,public.provider_payout_accounts,public.service_payouts to authenticated;
grant select on public.marketplace_vendors,public.marketplace_products to authenticated;
grant insert,update,delete on public.marketplace_products to authenticated;

create or replace function public.confirm_booking_completion(p_booking_id uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null then raise exception 'Sign in is required'; end if;
 update public.bookings b set status='completed',updated_at=now()
 where b.id=p_booking_id and b.customer_id=auth.uid() and b.status='in_progress'
 and exists(select 1 from public.payments p where p.booking_id=b.id and p.payment_kind='service' and p.status='paid');
 if not found then
   if exists(select 1 from public.bookings where id=p_booking_id and customer_id=auth.uid() and status='completed') then return; end if;
   raise exception 'A paid in-progress booking is required before completion can be confirmed';
 end if;
end;
$$;
revoke all on function public.confirm_booking_completion(uuid) from public;
grant execute on function public.confirm_booking_completion(uuid) to authenticated;

create or replace function public.create_service_payout_on_completion()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_payment public.payments%rowtype;
begin
 if new.status='completed' and old.status is distinct from 'completed' then
   select * into v_payment from public.payments where booking_id=new.id and payment_kind='service' and status='paid' for update;
   if found then
     insert into public.service_payouts(booking_id,provider_id,payment_id,amount_kobo,status,transfer_reference)
     values(new.id,new.provider_id,v_payment.id,v_payment.partner_net_kobo,'held','ghp_'||replace(new.id::text,'-',''))
     on conflict(booking_id) do nothing;
   end if;
 elsif new.status='disputed' then
   update public.service_payouts set status='blocked_dispute',updated_at=now()
   where booking_id=new.id and status in ('held','pending','failed');
 end if;
 return new;
end;
$$;
drop trigger if exists booking_completion_creates_service_payout on public.bookings;
create trigger booking_completion_creates_service_payout after update of status on public.bookings
for each row execute function public.create_service_payout_on_completion();
revoke all on function public.create_service_payout_on_completion() from public;
