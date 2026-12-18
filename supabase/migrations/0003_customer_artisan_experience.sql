-- Go Handy customer/artisan experience: presence, completion and two-sided ratings.
-- Apply this migration in Supabase SQL Editor after 0001 and 0002.

alter table public.profiles
  add column if not exists is_online boolean not null default false;

create table if not exists public.booking_ratings (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  reviewee_id uuid not null references public.profiles(id) on delete cascade,
  reviewer_role public.account_role not null,
  reviewee_role public.account_role not null,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (booking_id, reviewer_id),
  check (reviewer_id <> reviewee_id),
  check (reviewer_role in ('customer', 'provider')),
  check (reviewee_role in ('customer', 'provider'))
);

alter table public.booking_ratings enable row level security;
drop policy if exists "authenticated users read booking ratings" on public.booking_ratings;
create policy "authenticated users read booking ratings"
  on public.booking_ratings for select to authenticated using (true);

create or replace function public.set_provider_online(p_online boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.profiles where id = auth.uid() and role = 'provider'
  ) then
    raise exception 'Only an artisan account can change availability';
  end if;

  if p_online and not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'provider' and provider_status = 'approved'
  ) then
    raise exception 'Your artisan application must be approved before going online';
  end if;

  if p_online and not exists (
    select 1 from public.provider_services
    where provider_id = auth.uid() and is_active = true
  ) then
    raise exception 'Add at least one active service before going online';
  end if;

  if p_online and not exists (
    select 1 from public.provider_locations where provider_id = auth.uid()
  ) then
    raise exception 'Share your service location before going online';
  end if;

  update public.profiles set is_online = p_online, updated_at = now()
  where id = auth.uid();
end;
$$;
revoke all on function public.set_provider_online(boolean) from public;
grant execute on function public.set_provider_online(boolean) to authenticated;

create or replace function public.can_provider_view_booking(p_booking_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.bookings b
    join public.profiles p on p.id = auth.uid() and p.role = 'provider' and p.provider_status = 'approved' and p.is_online = true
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
  update public.bookings b set provider_id = auth.uid(), status = 'accepted', accepted_at = now()
  where b.id = p_booking_id and b.status = 'requested' and b.provider_id is null
    and exists (select 1 from public.profiles p where p.id = auth.uid()
      and p.role = 'provider' and p.provider_status = 'approved' and p.is_online = true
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
  if not found then raise exception 'Booking is no longer available or your artisan account is offline or not eligible'; end if;
end;
$$;
revoke all on function public.accept_booking(uuid) from public;
grant execute on function public.accept_booking(uuid) to authenticated;

create or replace function public.complete_booking(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.bookings
    set status = 'completed', updated_at = now()
  where id = p_booking_id
    and provider_id = auth.uid()
    and status = 'in_progress'
    and quote_approved_at is not null;
  if not found then
    raise exception 'Only the assigned artisan can complete a job after the customer approves its quote';
  end if;
end;
$$;
revoke all on function public.complete_booking(uuid) from public;
grant execute on function public.complete_booking(uuid) to authenticated;

create or replace function public.cancel_booking(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.bookings
    set status = 'cancelled', updated_at = now()
  where id = p_booking_id
    and customer_id = auth.uid()
    and status in ('requested', 'accepted')
    and arrived_at is null;
  if not found then
    raise exception 'This booking can no longer be cancelled from the customer app';
  end if;
end;
$$;
revoke all on function public.cancel_booking(uuid) from public;
grant execute on function public.cancel_booking(uuid) to authenticated;

create or replace function public.submit_booking_rating(
  p_booking_id uuid, p_rating smallint, p_comment text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_customer_id uuid;
  v_provider_id uuid;
  v_status public.booking_status;
  v_reviewee_id uuid;
  v_reviewer_role public.account_role;
  v_reviewee_role public.account_role;
begin
  if p_rating not between 1 and 5 then raise exception 'Rating must be between one and five stars'; end if;

  select customer_id, provider_id, status
    into v_customer_id, v_provider_id, v_status
  from public.bookings where id = p_booking_id;

  if not found or v_status <> 'completed' or v_provider_id is null then
    raise exception 'Only completed bookings can be rated';
  end if;

  if auth.uid() = v_customer_id then
    v_reviewee_id := v_provider_id;
    v_reviewer_role := 'customer';
    v_reviewee_role := 'provider';
  elsif auth.uid() = v_provider_id then
    v_reviewee_id := v_customer_id;
    v_reviewer_role := 'provider';
    v_reviewee_role := 'customer';
  else
    raise exception 'Only the customer or assigned artisan can rate this booking';
  end if;

  insert into public.booking_ratings (
    booking_id, reviewer_id, reviewee_id, reviewer_role, reviewee_role, rating, comment
  ) values (
    p_booking_id, auth.uid(), v_reviewee_id, v_reviewer_role, v_reviewee_role,
    p_rating, nullif(trim(coalesce(p_comment, '')), '')
  )
  on conflict (booking_id, reviewer_id) do update
    set rating = excluded.rating, comment = excluded.comment, created_at = now();
end;
$$;
revoke all on function public.submit_booking_rating(uuid,smallint,text) from public;
grant execute on function public.submit_booking_rating(uuid,smallint,text) to authenticated;


-- Declines are limited to approved, online artisans who match the service and radius.
create or replace function public.decline_booking(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'provider'
      and provider_status = 'approved' and is_online = true
  ) then
    raise exception 'Only an approved, online artisan can decline a request';
  end if;

  if not exists (
    select 1 from public.bookings b
    join public.provider_locations pl on pl.provider_id = auth.uid()
    join public.provider_services ps on ps.provider_id = auth.uid()
      and ps.is_active = true
      and lower(trim(ps.service_name)) = lower(trim(b.service_category))
    where b.id = p_booking_id and b.status = 'requested' and b.provider_id is null
      and b.customer_latitude is not null and b.customer_longitude is not null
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
