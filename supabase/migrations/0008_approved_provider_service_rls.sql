-- SECURITY DEFINER helper lets service RLS evaluate provider status even though
-- ordinary users can only read their own full profile row.
create or replace function public.is_approved_provider(p_provider_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_provider_id
      and p.role = 'provider'
      and p.provider_status = 'approved'
  );
$$;

revoke all on function public.is_approved_provider(uuid) from public;
grant execute on function public.is_approved_provider(uuid) to anon, authenticated;

drop policy if exists "active verified provider services are public" on public.provider_services;
create policy "active verified provider services are public"
  on public.provider_services for select to anon, authenticated
  using (
    (is_active = true and public.is_approved_provider(provider_id))
    or provider_id = auth.uid()
  );

drop policy if exists "approved providers manage own services" on public.provider_services;
create policy "approved providers manage own services"
  on public.provider_services for all to authenticated
  using (
    provider_id = auth.uid() and public.is_approved_provider(auth.uid())
  )
  with check (
    provider_id = auth.uid() and public.is_approved_provider(auth.uid())
  );
