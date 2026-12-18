-- Customer and artisan experience upgrades.
-- Apply this migration in the Supabase SQL editor before using the new screens.

alter table public.profiles
  add column if not exists is_available boolean not null default false,
  add column if not exists professional_bio text,
  add column if not exists experience_years integer check (experience_years is null or experience_years between 0 and 60);

create index if not exists bookings_customer_created_idx
  on public.bookings(customer_id, created_at desc);
create index if not exists bookings_provider_created_idx
  on public.bookings(provider_id, created_at desc);

-- Artisans can rate customers after a job has actually been completed.
create table if not exists public.customer_reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  provider_id uuid not null references public.profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);
alter table public.customer_reviews enable row level security;
drop policy if exists "customer ratings are readable" on public.customer_reviews;
create policy "customer ratings are readable" on public.customer_reviews
  for select to authenticated using (true);
drop policy if exists "artisans rate customers after completed jobs" on public.customer_reviews;
create policy "artisans rate customers after completed jobs" on public.customer_reviews
  for insert to authenticated with check (
    provider_id = auth.uid()
    and exists (
      select 1 from public.bookings b
      where b.id = customer_reviews.booking_id
        and b.customer_id = customer_reviews.customer_id
        and b.provider_id = auth.uid()
        and b.status = 'completed'
    )
  );

-- Ensure a customer review of an artisan can only be left for a completed booking.
drop policy if exists "customers create reviews" on public.reviews;
create policy "customers create reviews" on public.reviews
  for insert to authenticated with check (
    customer_id = auth.uid()
    and exists (
      select 1 from public.bookings b
      where b.id = reviews.booking_id
        and b.customer_id = auth.uid()
        and b.provider_id = reviews.provider_id
        and b.status = 'completed'
    )
  );

-- Only online artisans are eligible to see and accept new requests.
create or replace function public.can_provider_view_booking(p_booking_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.bookings b
    join public.profiles p on p.id = auth.uid() and p.role = 'provider' and p.is_available = true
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

create or replace function public.accept_booking(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.bookings b set provider_id = auth.uid(), status = 'accepted', accepted_at = now(), updated_at = now()
  where b.id = p_booking_id and b.status = 'requested' and b.provider_id is null
    and exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.role = 'provider' and p.is_available = true
        and exists (select 1 from public.provider_locations pl where pl.provider_id=p.id
          and b.customer_latitude is not null and b.customer_longitude is not null
          and 3958.7613 * 2 * asin(sqrt(
            power(sin(radians(pl.latitude - b.customer_latitude) / 2), 2)
            + cos(radians(b.customer_latitude)) * cos(radians(pl.latitude))
            * power(sin(radians(pl.longitude - b.customer_longitude) / 2), 2)
          )) <= b.match_radius_miles)
    )
    and exists (select 1 from public.provider_services ps where ps.provider_id = auth.uid()
      and ps.is_active = true and lower(trim(ps.service_name)) = lower(trim(b.service_category)))
    and not exists (select 1 from public.booking_declines d where d.booking_id = b.id and d.provider_id = auth.uid());
  if not found then raise exception 'Booking is no longer available or you are offline, outside the search radius, or not offering this service'; end if;
end;
$$;
revoke all on function public.accept_booking(uuid) from public;
grant execute on function public.accept_booking(uuid) to authenticated;

create or replace function public.expand_booking_radius(p_booking_id uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare v_radius numeric;
begin
  update public.bookings
    set match_radius_miles = least(match_radius_miles + 5, 50), updated_at = now()
    where id = p_booking_id and customer_id = auth.uid()
      and status = 'requested' and match_radius_miles < 50
    returning match_radius_miles into v_radius;
  if not found then raise exception 'This request cannot be expanded any further'; end if;
  return v_radius;
end;
$$;
revoke all on function public.expand_booking_radius(uuid) from public;
grant execute on function public.expand_booking_radius(uuid) to authenticated;

create or replace function public.cancel_booking_request(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.bookings set status = 'cancelled', updated_at = now()
  where id = p_booking_id and customer_id = auth.uid() and status = 'requested' and provider_id is null;
  if not found then raise exception 'Only an unmatched request can be cancelled from this screen'; end if;
end;
$$;
revoke all on function public.cancel_booking_request(uuid) from public;
grant execute on function public.cancel_booking_request(uuid) to authenticated;

create or replace function public.complete_booking(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.bookings set status = 'completed', updated_at = now()
  where id = p_booking_id and provider_id = auth.uid()
    and status = 'in_progress' and quote_approved_at is not null;
  if not found then raise exception 'Only an approved job in progress can be marked completed'; end if;
end;
$$;
revoke all on function public.complete_booking(uuid) from public;
grant execute on function public.complete_booking(uuid) to authenticated;
