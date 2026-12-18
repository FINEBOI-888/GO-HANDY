-- Public, non-sensitive artisan profile fields for the verified service directory.
alter table public.profiles
  add column if not exists business_name text,
  add column if not exists provider_bio text,
  add column if not exists trade_category text,
  add column if not exists experience_years integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_experience_years_check'
  ) then
    alter table public.profiles add constraint profiles_experience_years_check
      check (experience_years is null or experience_years between 0 and 60);
  end if;
end $$;

update public.profiles p
set business_name = coalesce(p.business_name, a.business_name),
    provider_bio = coalesce(p.provider_bio, a.bio),
    trade_category = coalesce(p.trade_category, a.trade_category),
    experience_years = coalesce(p.experience_years, a.experience_years),
    updated_at = now()
from public.provider_applications a
where a.user_id = p.id and p.role = 'provider';

drop function if exists public.get_public_provider_profiles(uuid[]);

create function public.get_public_provider_profiles(p_provider_ids uuid[])
returns table (
  id uuid,
  full_name text,
  city text,
  state text,
  avatar_url text,
  business_name text,
  provider_bio text,
  trade_category text,
  experience_years integer,
  average_rating numeric,
  review_count bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.full_name,
    p.city,
    p.state,
    p.avatar_url,
    p.business_name,
    p.provider_bio,
    p.trade_category,
    p.experience_years,
    coalesce(r.average_rating, 0::numeric),
    coalesce(r.review_count, 0::bigint)
  from public.profiles p
  left join lateral (
    select round(avg(br.rating)::numeric, 1) as average_rating, count(*) as review_count
    from public.booking_ratings br
    where br.reviewee_id = p.id and br.reviewee_role = 'provider'
  ) r on true
  where p.id = any(coalesce(p_provider_ids, array[]::uuid[]))
    and p.role = 'provider'
    and p.provider_status = 'approved';
$$;
revoke all on function public.get_public_provider_profiles(uuid[]) from public;
grant execute on function public.get_public_provider_profiles(uuid[]) to anon, authenticated;
