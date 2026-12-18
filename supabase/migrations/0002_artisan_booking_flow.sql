-- Go Handy artisan booking workflow for Expo SDK 54 / Supabase.
-- Apply to a staging Supabase project first, then production after verification.

-- Provider status is controlled exclusively by the application review workflow.
alter table public.profiles
  add column if not exists provider_status text not null default 'not_applied';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_provider_status_check'
  ) then
    alter table public.profiles
      add constraint profiles_provider_status_check
      check (provider_status in ('not_applied','pending_review','approved','rejected','suspended'));
  end if;
end $$;

create or replace function public.guard_profile_privileges()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('postgres','service_role') and auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.role := 'customer';
      new.provider_status := 'not_applied';
    elsif tg_op = 'UPDATE' and auth.uid() = old.id then
      if new.role is distinct from old.role
         or new.provider_status is distinct from old.provider_status then
        raise exception 'Account roles and provider verification status are managed by Go Handy';
      end if;
      new.id := old.id;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_profile_privileges on public.profiles;
create trigger guard_profile_privileges
before insert or update on public.profiles
for each row execute function public.guard_profile_privileges();

-- Only approved providers may publish or manage marketplace services.
drop policy if exists "active services are public" on public.provider_services;
drop policy if exists "providers manage own services" on public.provider_services;
drop policy if exists "active verified provider services are public" on public.provider_services;
drop policy if exists "approved providers manage own services" on public.provider_services;
create policy "active verified provider services are public"
on public.provider_services for select to authenticated using (
  (is_active = true and exists (
    select 1 from public.profiles p
    where p.id = provider_services.provider_id
      and p.role = 'provider' and p.provider_status = 'approved'
  )) or provider_id = auth.uid()
);
create policy "approved providers manage own services"
on public.provider_services for all to authenticated
using (
  provider_id = auth.uid() and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'provider' and p.provider_status = 'approved'
  )
)
with check (
  provider_id = auth.uid() and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'provider' and p.provider_status = 'approved'
  )
);

alter table public.bookings alter column provider_id drop not null;
alter table public.bookings add column if not exists service_category text;
alter table public.bookings add column if not exists issue_description text;
alter table public.bookings add column if not exists customer_latitude double precision;
alter table public.bookings add column if not exists customer_longitude double precision;
alter table public.bookings add column if not exists match_radius_miles numeric(5,2) not null default 5 check (match_radius_miles between 1 and 50);
alter table public.bookings add column if not exists accepted_at timestamptz;
alter table public.bookings add column if not exists arrived_at timestamptz;
alter table public.bookings add column if not exists assessment_started_at timestamptz;
alter table public.bookings add column if not exists assessment_ends_at timestamptz;
alter table public.bookings add column if not exists diagnosis text;
alter table public.bookings add column if not exists quote_amount_ngn numeric(12,2) check (quote_amount_ngn is null or quote_amount_ngn >= 0);
alter table public.bookings add column if not exists quote_notes text;
alter table public.bookings add column if not exists estimated_completion_minutes integer check (estimated_completion_minutes is null or estimated_completion_minutes > 0);
alter table public.bookings add column if not exists quote_approved_at timestamptz;
alter table public.bookings add column if not exists tracking_started_at timestamptz;
alter table public.bookings add column if not exists provider_latitude double precision;
alter table public.bookings add column if not exists provider_longitude double precision;
alter table public.bookings add column if not exists provider_location_updated_at timestamptz;

create table if not exists public.provider_locations (
  provider_id uuid primary key references public.profiles(id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  updated_at timestamptz not null default now()
);
alter table public.provider_locations enable row level security;
drop policy if exists "providers read own service location" on public.provider_locations;
create policy "providers read own service location" on public.provider_locations
  for select to authenticated using (provider_id = auth.uid());

create table if not exists public.booking_private_details (
  booking_id uuid primary key references public.bookings(id) on delete cascade,
  service_address text not null,
  created_at timestamptz not null default now()
);
alter table public.booking_private_details enable row level security;

create table if not exists public.booking_declines (
  booking_id uuid not null references public.bookings(id) on delete cascade,
  provider_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (booking_id, provider_id)
);
alter table public.booking_declines enable row level security;
drop policy if exists "providers read own booking declines" on public.booking_declines;
create policy "providers read own booking declines" on public.booking_declines
  for select to authenticated using (provider_id = auth.uid());

-- Remove broad legacy policies: all workflow transitions go through guarded RPCs.
drop policy if exists "booking participants can read" on public.bookings;
drop policy if exists "booking participants read" on public.bookings;
drop policy if exists "booking participants update bookings" on public.bookings;
drop policy if exists "participants update bookings" on public.bookings;
drop policy if exists "customers create own bookings" on public.bookings;

create or replace function public.can_provider_view_booking(p_booking_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.bookings b
    join public.profiles p on p.id = auth.uid() and p.role = 'provider' and p.provider_status = 'approved'
    join public.provider_locations pl on pl.provider_id = p.id
    join public.provider_services ps on ps.provider_id = p.id and ps.is_active = true
      and lower(trim(ps.service_name)) = lower(trim(b.service_category))
    where b.id = p_booking_id and b.status = 'requested' and b.provider_id is null
      and b.customer_latitude is not null and b.customer_longitude is not null
      and 3958.7613 * 2 * asin(sqrt(
        power(sin(radians(pl.latitude - b.customer_latitude) / 2), 2)
        + cos(radians(b.customer_latitude)) * cos(radians(pl.latitude))
        * power(sin(radians(pl.longitude - b.customer_longitude) / 2), 2)
      )) <= b.match_radius_miles
      and not exists (select 1 from public.booking_declines d where d.booking_id=b.id and d.provider_id=auth.uid())
  );
$$;
revoke all on function public.can_provider_view_booking(uuid) from public;
grant execute on function public.can_provider_view_booking(uuid) to authenticated;

create policy "booking participants and nearby providers read" on public.bookings
for select to authenticated using (
  customer_id = auth.uid() or provider_id = auth.uid()
  or public.can_provider_view_booking(id)
);

drop policy if exists "booking private details participants" on public.booking_private_details;
create policy "booking private details participants" on public.booking_private_details
for select to authenticated using (
  exists (
    select 1 from public.bookings b
    where b.id = booking_id
      and (b.customer_id = auth.uid() or (b.provider_id = auth.uid() and b.accepted_at is not null))
  )
);

create or replace function public.create_booking_request(
  p_category text, p_issue text, p_address text,
  p_latitude double precision, p_longitude double precision,
  p_radius_miles numeric default 5
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_booking_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to create a booking'; end if;
  if nullif(trim(p_category), '') is null or nullif(trim(p_issue), '') is null or nullif(trim(p_address), '') is null then
    raise exception 'Service, problem description and address are required';
  end if;
  if p_radius_miles not between 1 and 50 then raise exception 'Search radius must be between 1 and 50 miles'; end if;
  if p_latitude is null or p_longitude is null or p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then
    raise exception 'A valid device location is required to match nearby artisans';
  end if;
  insert into public.bookings (
    customer_id, provider_id, service_id, address, notes, status,
    service_category, issue_description, customer_latitude, customer_longitude, match_radius_miles
  ) values (
    auth.uid(), null, null, 'Shared privately with the assigned artisan',
    null, 'requested', trim(p_category), trim(p_issue), p_latitude, p_longitude, p_radius_miles
  ) returning id into v_booking_id;
  insert into public.booking_private_details (booking_id, service_address)
  values (v_booking_id, trim(p_address));
  return v_booking_id;
end;
$$;
revoke all on function public.create_booking_request(text,text,text,double precision,double precision,numeric) from public;
grant execute on function public.create_booking_request(text,text,text,double precision,double precision,numeric) to authenticated;

create or replace function public.update_provider_profile_location(
  p_latitude double precision, p_longitude double precision
) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then raise exception 'Invalid coordinates'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'provider' and provider_status = 'approved') then raise exception 'Only an approved artisan profile can publish a service location'; end if;
  insert into public.provider_locations(provider_id,latitude,longitude,updated_at)
  values(auth.uid(),p_latitude,p_longitude,now())
  on conflict(provider_id) do update set latitude=excluded.latitude,longitude=excluded.longitude,updated_at=now();
end;
$$;
revoke all on function public.update_provider_profile_location(double precision,double precision) from public;
grant execute on function public.update_provider_profile_location(double precision,double precision) to authenticated;

create or replace function public.accept_booking(p_booking_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.bookings b set provider_id = auth.uid(), status = 'accepted', accepted_at = now()
  where b.id = p_booking_id and b.status = 'requested' and b.provider_id is null
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'provider' and p.provider_status = 'approved'
      and exists (select 1 from public.provider_locations pl where pl.provider_id=p.id
        and b.customer_latitude is not null and b.customer_longitude is not null
        and 3958.7613 * 2 * asin(sqrt(
        power(sin(radians(pl.latitude - b.customer_latitude) / 2), 2)
        + cos(radians(b.customer_latitude)) * cos(radians(pl.latitude))
        * power(sin(radians(pl.longitude - b.customer_longitude) / 2), 2)
      )) <= b.match_radius_miles))
    and exists (select 1 from public.provider_services ps where ps.provider_id = auth.uid()
      and ps.is_active = true and lower(trim(ps.service_name)) = lower(trim(b.service_category)))
    and not exists (select 1 from public.booking_declines d where d.booking_id = b.id and d.provider_id = auth.uid());
  if not found then raise exception 'Booking is no longer available or you are not an eligible nearby artisan'; end if;
end;
$$;
revoke all on function public.accept_booking(uuid) from public;
grant execute on function public.accept_booking(uuid) to authenticated;

create or replace function public.decline_booking(p_booking_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'provider' and provider_status = 'approved'
  ) then
    raise exception 'Only an approved artisan can decline a request';
  end if;
  if not exists (
    select 1
    from public.bookings b
    join public.provider_locations pl on pl.provider_id = auth.uid()
    join public.provider_services ps on ps.provider_id = auth.uid()
      and ps.is_active = true
      and lower(trim(ps.service_name)) = lower(trim(b.service_category))
    where b.id = p_booking_id
      and b.status = 'requested'
      and b.provider_id is null
      and b.customer_latitude is not null
      and b.customer_longitude is not null
      and 3958.7613 * 2 * asin(sqrt(
        power(sin(radians(pl.latitude - b.customer_latitude) / 2), 2)
        + cos(radians(b.customer_latitude)) * cos(radians(pl.latitude))
        * power(sin(radians(pl.longitude - b.customer_longitude) / 2), 2)
      )) <= b.match_radius_miles
  ) then
    raise exception 'This request is no longer available or is outside your eligible service area';
  end if;
  insert into public.booking_declines (booking_id, provider_id)
  values (p_booking_id, auth.uid()) on conflict do nothing;
end;
$$;
revoke all on function public.decline_booking(uuid) from public;
grant execute on function public.decline_booking(uuid) to authenticated;

create or replace function public.confirm_booking_arrival(p_booking_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.bookings set arrived_at = now()
  where id = p_booking_id and provider_id = auth.uid() and status = 'accepted' and arrived_at is null;
  if not found then raise exception 'Only the assigned artisan can confirm arrival'; end if;
end;
$$;
revoke all on function public.confirm_booking_arrival(uuid) from public;
grant execute on function public.confirm_booking_arrival(uuid) to authenticated;

create or replace function public.start_booking_assessment(p_booking_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.bookings set assessment_started_at = now(), assessment_ends_at = now() + interval '20 minutes'
  where id = p_booking_id and customer_id = auth.uid() and provider_id is not null
    and arrived_at is not null and assessment_started_at is null and status = 'accepted';
  if not found then raise exception 'Arrival must be confirmed before the customer starts the assessment'; end if;
end;
$$;
revoke all on function public.start_booking_assessment(uuid) from public;
grant execute on function public.start_booking_assessment(uuid) to authenticated;

create or replace function public.submit_booking_quote(
  p_booking_id uuid, p_diagnosis text, p_quote_amount_ngn numeric,
  p_quote_notes text, p_estimated_completion_minutes integer
) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.bookings set diagnosis = trim(p_diagnosis), quote_amount_ngn = p_quote_amount_ngn,
    quote_notes = p_quote_notes, estimated_completion_minutes = p_estimated_completion_minutes
  where id = p_booking_id and provider_id = auth.uid() and arrived_at is not null
    and assessment_started_at is not null and assessment_ends_at <= now()
    and quote_approved_at is null and status = 'accepted'
    and nullif(trim(p_diagnosis), '') is not null and p_quote_amount_ngn >= 0
    and p_estimated_completion_minutes > 0;
  if not found then raise exception 'A complete quote can be submitted after the free twenty-minute assessment'; end if;
end;
$$;
revoke all on function public.submit_booking_quote(uuid,text,numeric,text,integer) from public;
grant execute on function public.submit_booking_quote(uuid,text,numeric,text,integer) to authenticated;

create or replace function public.approve_booking_quote(p_booking_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update public.bookings set quote_approved_at = now(), status = 'in_progress'
  where id = p_booking_id and customer_id = auth.uid() and provider_id is not null
    and quote_amount_ngn is not null and quote_approved_at is null and status = 'accepted';
  if not found then raise exception 'No pending quote is available for approval'; end if;
end;
$$;
revoke all on function public.approve_booking_quote(uuid) from public;
grant execute on function public.approve_booking_quote(uuid) to authenticated;

create or replace function public.update_booking_provider_location(
  p_booking_id uuid, p_latitude double precision, p_longitude double precision
) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then raise exception 'Invalid coordinates'; end if;
  update public.bookings set provider_latitude = p_latitude, provider_longitude = p_longitude,
    provider_location_updated_at = now(), tracking_started_at = coalesce(tracking_started_at, now())
  where id = p_booking_id and provider_id = auth.uid()
    and status in ('accepted','in_progress') and accepted_at is not null;
  if not found then raise exception 'Live tracking is available only to the assigned artisan after acceptance'; end if;
end;
$$;
revoke all on function public.update_booking_provider_location(uuid,double precision,double precision) from public;
grant execute on function public.update_booking_provider_location(uuid,double precision,double precision) to authenticated;

create or replace function public.get_booking_tracking(p_booking_id uuid)
returns table(provider_latitude double precision, provider_longitude double precision, location_updated_at timestamptz)
language sql security definer set search_path = public as $$
  select b.provider_latitude,b.provider_longitude,b.provider_location_updated_at
  from public.bookings b where b.id=p_booking_id
    and (b.customer_id=auth.uid() or b.provider_id=auth.uid())
    and b.provider_id is not null and b.accepted_at is not null;
$$;
revoke all on function public.get_booking_tracking(uuid) from public;
grant execute on function public.get_booking_tracking(uuid) to authenticated;

-- Enable booking row-change notifications for customer and artisan screens.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public' and tablename = 'bookings'
     ) then
    alter publication supabase_realtime add table public.bookings;
  end if;
end $$;

create or replace function public.get_booking_service_address(p_booking_id uuid)
returns text language sql security definer set search_path = public as $$
  select d.service_address
  from public.booking_private_details d
  join public.bookings b on b.id = d.booking_id
  where d.booking_id = p_booking_id
    and (b.customer_id = auth.uid() or b.provider_id = auth.uid())
    and (b.customer_id = auth.uid() or (b.provider_id = auth.uid() and b.accepted_at is not null));
$$;
revoke all on function public.get_booking_service_address(uuid) from public;
grant execute on function public.get_booking_service_address(uuid) to authenticated;
