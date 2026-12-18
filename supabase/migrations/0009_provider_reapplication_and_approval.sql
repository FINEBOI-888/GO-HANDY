-- Allow applicants to correct and resubmit a rejected provider application.
drop policy if exists "applicants update own draft application" on public.provider_applications;
create policy "applicants update own draft application"
  on public.provider_applications for update to authenticated
  using (user_id = auth.uid() and status in ('draft','needs_more_information','rejected'))
  with check (user_id = auth.uid() and status in ('draft','needs_more_information','rejected'));

drop policy if exists "applicants submit own provider documents" on public.provider_documents;
create policy "applicants submit own provider documents"
  on public.provider_documents for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.provider_applications a
      where a.id = provider_documents.application_id
        and a.user_id = auth.uid()
        and a.status in ('draft','needs_more_information','rejected')
    )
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
        and a.status in ('draft','needs_more_information','rejected')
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
        and a.status in ('draft','needs_more_information','rejected')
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

  if v_status not in ('draft','needs_more_information','rejected') then
    raise exception 'This application is already in review or cannot be resubmitted';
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
    set role = 'customer',
        provider_status = 'pending_review',
        is_online = false,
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
  v_application public.provider_applications%rowtype;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'Administrator approval is required';
  end if;

  if p_decision not in ('approved','rejected','needs_more_information') then
    raise exception 'Invalid provider application decision';
  end if;

  select * into v_application
  from public.provider_applications
  where id = p_application_id
  for update;

  if v_application.id is null then raise exception 'Provider application not found'; end if;
  v_user_id := v_application.user_id;

  if v_application.status not in ('pending_review','needs_more_information','rejected') then
    raise exception 'Only submitted or returned applications can be reviewed';
  end if;

  update public.provider_applications
  set status = p_decision,
      review_notes = nullif(trim(coalesce(p_notes,'')), ''),
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
  where id = p_application_id;

  if p_decision = 'approved' then
    update public.profiles
      set role = 'provider',
          provider_status = 'approved',
          full_name = v_application.legal_name,
          business_name = v_application.business_name,
          provider_bio = v_application.bio,
          trade_category = v_application.trade_category,
          experience_years = v_application.experience_years,
          city = v_application.city,
          state = v_application.state,
          is_online = false,
          updated_at = now()
      where id = v_user_id;
  elsif p_decision = 'rejected' then
    update public.profiles
      set role = 'customer',
          provider_status = 'rejected',
          is_online = false,
          updated_at = now()
      where id = v_user_id;
  else
    update public.profiles
      set role = 'customer',
          provider_status = 'pending_review',
          is_online = false,
          updated_at = now()
      where id = v_user_id;
  end if;
end;
$$;
revoke all on function public.review_provider_application(uuid,text,text) from public;
grant execute on function public.review_provider_application(uuid,text,text) to authenticated;
