-- Restrict profile data to its owner; expose only a safe public artisan card.
drop policy if exists "profiles readable by authenticated users" on public.profiles;
drop policy if exists "users read own profile" on public.profiles;
create policy "users read own profile"
  on public.profiles for select to authenticated
  using (id = auth.uid());

create or replace function public.get_public_provider_profiles(p_provider_ids uuid[])
returns table (
  id uuid,
  full_name text,
  city text,
  state text,
  avatar_url text
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.full_name, p.city, p.state, p.avatar_url
  from public.profiles p
  where p.id = any(coalesce(p_provider_ids, array[]::uuid[]))
    and p.role = 'provider'
    and p.provider_status = 'approved';
$$;

revoke all on function public.get_public_provider_profiles(uuid[]) from public;
grant execute on function public.get_public_provider_profiles(uuid[]) to anon, authenticated;

-- Ensure only approved providers can manage their service listings.
drop policy if exists "active services are public" on public.provider_services;
drop policy if exists "providers manage own services" on public.provider_services;
drop policy if exists "active verified provider services are public" on public.provider_services;
drop policy if exists "approved providers manage own services" on public.provider_services;

create policy "active verified provider services are public"
  on public.provider_services for select to anon, authenticated
  using (
    (is_active = true and exists (
      select 1 from public.profiles p
      where p.id = provider_services.provider_id
        and p.role = 'provider'
        and p.provider_status = 'approved'
    ))
    or provider_id = auth.uid()
  );

create policy "approved providers manage own services"
  on public.provider_services for all to authenticated
  using (
    provider_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role = 'provider'
        and p.provider_status = 'approved'
    )
  )
  with check (
    provider_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role = 'provider'
        and p.provider_status = 'approved'
    )
  );
