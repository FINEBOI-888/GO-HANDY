-- Customer address book and public profile avatars.
-- Apply after the artisan booking and customer/artisan experience migrations.

create table if not exists public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null default 'Home',
  recipient_name text not null,
  phone text not null,
  address_line text not null,
  city text not null,
  state text not null,
  postal_code text,
  delivery_instructions text,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_addresses_label_nonempty check (length(trim(label)) > 0),
  constraint customer_addresses_recipient_nonempty check (length(trim(recipient_name)) > 0),
  constraint customer_addresses_phone_nonempty check (length(trim(phone)) > 0),
  constraint customer_addresses_address_nonempty check (length(trim(address_line)) > 0),
  constraint customer_addresses_city_nonempty check (length(trim(city)) > 0),
  constraint customer_addresses_state_nonempty check (length(trim(state)) > 0)
);

create index if not exists customer_addresses_user_created_idx
  on public.customer_addresses(user_id, created_at desc);
create unique index if not exists customer_addresses_one_default_per_user_idx
  on public.customer_addresses(user_id) where is_default = true;

alter table public.customer_addresses enable row level security;
drop policy if exists "customers read own addresses" on public.customer_addresses;
create policy "customers read own addresses" on public.customer_addresses
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "customers insert own addresses" on public.customer_addresses;
create policy "customers insert own addresses" on public.customer_addresses
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "customers update own addresses" on public.customer_addresses;
create policy "customers update own addresses" on public.customer_addresses
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "customers delete own addresses" on public.customer_addresses;
create policy "customers delete own addresses" on public.customer_addresses
  for delete to authenticated using (user_id = auth.uid());

create or replace function public.set_default_customer_address(p_address_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in to manage saved addresses'; end if;
  if not exists (
    select 1 from public.customer_addresses
    where id = p_address_id and user_id = auth.uid()
  ) then raise exception 'Saved address not found'; end if;

  update public.customer_addresses
    set is_default = false, updated_at = now()
    where user_id = auth.uid() and is_default = true;
  update public.customer_addresses
    set is_default = true, updated_at = now()
    where id = p_address_id and user_id = auth.uid();
end;
$$;
revoke all on function public.set_default_customer_address(uuid) from public;
grant execute on function public.set_default_customer_address(uuid) to authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('profile-avatars', 'profile-avatars', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "profile avatars are publicly readable" on storage.objects;
create policy "profile avatars are publicly readable" on storage.objects
  for select to public using (bucket_id = 'profile-avatars');
drop policy if exists "users upload own profile avatars" on storage.objects;
create policy "users upload own profile avatars" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "users update own profile avatars" on storage.objects;
create policy "users update own profile avatars" on storage.objects
  for update to authenticated using (
    bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = auth.uid()::text
  ) with check (
    bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "users delete own profile avatars" on storage.objects;
create policy "users delete own profile avatars" on storage.objects
  for delete to authenticated using (
    bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Applicants can replace/remove their own documents while an application is editable.
drop policy if exists "applicants delete own draft verification files" on storage.objects;
create policy "applicants delete own draft verification files" on storage.objects
  for delete to authenticated using (
    bucket_id = 'provider-verification'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.provider_applications a
      where a.user_id = auth.uid()
        and a.status in ('draft','needs_more_information')
        and a.id::text = (storage.foldername(name))[2]
    )
  );
