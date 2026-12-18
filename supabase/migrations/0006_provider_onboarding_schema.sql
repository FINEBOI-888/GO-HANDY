-- Provider application and verification document schema.
-- This migration is self-contained so new projects and upgraded projects share the same onboarding flow.

create table if not exists public.provider_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  legal_name text not null,
  phone text not null,
  provider_type text not null check (provider_type in ('individual','business')),
  business_name text,
  trade_category text not null,
  experience_years integer not null default 0 check (experience_years between 0 and 60),
  state text not null,
  city text not null,
  service_areas text[] not null default '{}',
  bio text not null default '',
  status text not null default 'draft'
    check (status in ('draft','pending_review','approved','rejected','needs_more_information','suspended')),
  review_notes text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (provider_type <> 'business' or nullif(trim(coalesce(business_name,'')), '') is not null)
);

create table if not exists public.provider_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.provider_applications(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  document_type text not null
    check (document_type in ('government_id','proof_of_address','cac_certificate','trade_certificate','nemsa_certificate','portfolio','business_logo','other')),
  object_path text not null,
  file_name text not null,
  mime_type text not null,
  status text not null default 'submitted'
    check (status in ('submitted','under_review','accepted','rejected')),
  reviewer_notes text,
  created_at timestamptz not null default now()
);

create index if not exists provider_applications_status_created_idx
  on public.provider_applications(status, created_at desc);
create index if not exists provider_documents_application_idx
  on public.provider_documents(application_id, created_at desc);
create index if not exists provider_documents_user_idx
  on public.provider_documents(user_id, created_at desc);

alter table public.provider_applications enable row level security;
alter table public.provider_documents enable row level security;

drop policy if exists "admins review provider applications" on public.provider_applications;
create policy "admins review provider applications"
  on public.provider_applications for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

drop policy if exists "applicants read own application" on public.provider_applications;
create policy "applicants read own application"
  on public.provider_applications for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "customers submit own provider application" on public.provider_applications;
create policy "customers submit own provider application"
  on public.provider_applications for insert to authenticated
  with check (user_id = auth.uid() and status = 'draft');

drop policy if exists "applicants update own draft application" on public.provider_applications;
create policy "applicants update own draft application"
  on public.provider_applications for update to authenticated
  using (user_id = auth.uid() and status in ('draft','needs_more_information'))
  with check (user_id = auth.uid() and status in ('draft','needs_more_information'));

drop policy if exists "admins review provider documents" on public.provider_documents;
create policy "admins review provider documents"
  on public.provider_documents for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

drop policy if exists "applicants read own provider documents" on public.provider_documents;
create policy "applicants read own provider documents"
  on public.provider_documents for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "applicants submit own provider documents" on public.provider_documents;
create policy "applicants submit own provider documents"
  on public.provider_documents for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.provider_applications a
      where a.id = provider_documents.application_id
        and a.user_id = auth.uid()
        and a.status in ('draft','needs_more_information')
    )
  );

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values (
  'provider-verification',
  'provider-verification',
  false,
  10485760,
  array['image/jpeg','image/png','image/webp','application/pdf']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admins read provider verification files" on storage.objects;
create policy "admins read provider verification files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'provider-verification'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

drop policy if exists "applicants read own verification files" on storage.objects;
create policy "applicants read own verification files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'provider-verification'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "applicants upload own verification files" on storage.objects;
create policy "applicants upload own verification files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'provider-verification'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.provider_applications a
      where a.user_id = auth.uid()
        and a.id::text = (storage.foldername(name))[2]
        and a.status in ('draft','needs_more_information')
    )
  );

drop policy if exists "applicants delete own draft verification files" on storage.objects;
create policy "applicants delete own draft verification files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'provider-verification'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.provider_applications a
      where a.user_id = auth.uid()
        and a.id::text = (storage.foldername(name))[2]
        and a.status in ('draft','needs_more_information')
    )
  );

create or replace function public.submit_provider_application_for_review(p_application_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid;
  v_status text;
  v_missing boolean;
begin
  if auth.uid() is null then raise exception 'Sign in to submit your provider application'; end if;

  select user_id,status into v_user_id,v_status
  from public.provider_applications
  where id = p_application_id
  for update;

  if v_user_id is null or v_user_id <> auth.uid() then
    raise exception 'Provider application not found';
  end if;

  if v_status not in ('draft','needs_more_information') then
    raise exception 'This application is already in review or has been decided';
  end if;

  select exists (
    select 1
    from (values ('government_id'),('proof_of_address')) required(document_type)
    where not exists (
      select 1 from public.provider_documents d
      where d.application_id = p_application_id
        and d.user_id = auth.uid()
        and d.document_type = required.document_type
        and d.status in ('submitted','under_review','accepted')
    )
  ) into v_missing;

  if v_missing then
    raise exception 'Upload a government-issued ID and proof of address before submission';
  end if;

  update public.provider_applications
    set status = 'pending_review',
        review_notes = null,
        reviewed_by = null,
        reviewed_at = null,
        updated_at = now()
    where id = p_application_id;

  update public.profiles
    set provider_status = 'pending_review',
        updated_at = now()
    where id = auth.uid();
end;
$$;
revoke all on function public.submit_provider_application_for_review(uuid) from public;
grant execute on function public.submit_provider_application_for_review(uuid) to authenticated;

create or replace function public.review_provider_application(
  p_application_id uuid,
  p_decision text,
  p_notes text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'Administrator approval is required';
  end if;

  if p_decision not in ('approved','rejected','needs_more_information') then
    raise exception 'Invalid provider application decision';
  end if;

  select user_id into v_user_id
  from public.provider_applications
  where id = p_application_id
  for update;

  if v_user_id is null then raise exception 'Provider application not found'; end if;

  update public.provider_applications
  set status = p_decision,
      review_notes = p_notes,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
  where id = p_application_id;

  if p_decision = 'approved' then
    update public.profiles
      set role = 'provider', provider_status = 'approved', updated_at = now()
      where id = v_user_id;
  elsif p_decision = 'rejected' then
    update public.profiles
      set role = 'customer', provider_status = 'rejected', is_online = false, updated_at = now()
      where id = v_user_id;
  else
    update public.profiles
      set role = 'customer', provider_status = 'pending_review', is_online = false, updated_at = now()
      where id = v_user_id;
  end if;
end;
$$;
revoke all on function public.review_provider_application(uuid,text,text) from public;
grant execute on function public.review_provider_application(uuid,text,text) to authenticated;
