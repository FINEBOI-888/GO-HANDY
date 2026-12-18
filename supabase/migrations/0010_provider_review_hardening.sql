-- Protect provider review metadata and require the latest documents to be accepted.
create or replace function public.guard_provider_application_updates()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('postgres','service_role') and auth.uid() is not null then
    if tg_op = 'INSERT' then
      if new.user_id <> auth.uid() then
        raise exception 'You can only create your own provider application';
      end if;
      new.status := 'draft';
      new.review_notes := null;
      new.reviewed_by := null;
      new.reviewed_at := null;
    elsif tg_op = 'UPDATE' then
      if new.user_id is distinct from old.user_id
         or new.status is distinct from old.status
         or new.review_notes is distinct from old.review_notes
         or new.reviewed_by is distinct from old.reviewed_by
         or new.reviewed_at is distinct from old.reviewed_at
         or new.created_at is distinct from old.created_at then
        raise exception 'Application review status and metadata are controlled by Go Handy';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_provider_application_updates on public.provider_applications;
create trigger guard_provider_application_updates
before insert or update on public.provider_applications
for each row execute function public.guard_provider_application_updates();

create or replace function public.guard_provider_document_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('postgres','service_role') and auth.uid() is not null then
    if new.user_id <> auth.uid()
       or split_part(new.object_path, '/', 1) <> auth.uid()::text
       or split_part(new.object_path, '/', 2) <> new.application_id::text then
      raise exception 'Verification documents must belong to your own application and storage folder';
    end if;
    new.status := 'submitted';
    new.reviewer_notes := null;
    new.created_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists guard_provider_document_insert on public.provider_documents;
create trigger guard_provider_document_insert
before insert on public.provider_documents
for each row execute function public.guard_provider_document_insert();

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
        and d.id = (
          select latest.id
          from public.provider_documents latest
          where latest.application_id = p_application_id
            and latest.user_id = auth.uid()
            and latest.document_type = required.document_type
          order by latest.created_at desc, latest.id desc
          limit 1
        )
        and d.status in ('submitted','under_review','accepted')
    )
  ) into v_missing;

  if v_missing then
    raise exception 'Upload a valid government-issued ID and proof of address before submission';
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

create or replace function public.review_provider_document(
  p_document_id uuid,
  p_status text,
  p_notes text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_application_id uuid;
  v_application_status text;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'Administrator access is required to review verification documents';
  end if;

  if p_status not in ('under_review','accepted','rejected') then
    raise exception 'Invalid document review status';
  end if;

  select d.application_id, a.status
    into v_application_id, v_application_status
  from public.provider_documents d
  join public.provider_applications a on a.id = d.application_id
  where d.id = p_document_id
  for update of d;

  if v_application_id is null then raise exception 'Verification document not found'; end if;
  if v_application_status not in ('pending_review','needs_more_information','rejected') then
    raise exception 'This application is not open for document review';
  end if;

  update public.provider_documents
    set status = p_status,
        reviewer_notes = nullif(trim(coalesce(p_notes,'')), '')
    where id = p_document_id;
end;
$$;
revoke all on function public.review_provider_document(uuid,text,text) from public;
grant execute on function public.review_provider_document(uuid,text,text) to authenticated;

create or replace function public.review_provider_application(
  p_application_id uuid,
  p_decision text,
  p_notes text default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_application public.provider_applications%rowtype;
  v_missing boolean;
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
  if v_application.status not in ('pending_review','needs_more_information','rejected') then
    raise exception 'Only submitted or returned applications can be reviewed';
  end if;

  if p_decision = 'approved' then
    select exists (
      select 1
      from (values ('government_id'),('proof_of_address')) required(document_type)
      where not exists (
        select 1 from public.provider_documents d
        where d.application_id = p_application_id
          and d.document_type = required.document_type
          and d.id = (
            select latest.id
            from public.provider_documents latest
            where latest.application_id = p_application_id
              and latest.document_type = required.document_type
            order by latest.created_at desc, latest.id desc
            limit 1
          )
          and d.status = 'accepted'
      )
    ) into v_missing;

    if v_missing then
      raise exception 'Approve both the latest government ID and proof-of-address documents before approving this artisan';
    end if;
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
          phone = v_application.phone,
          business_name = v_application.business_name,
          provider_bio = v_application.bio,
          trade_category = v_application.trade_category,
          experience_years = v_application.experience_years,
          city = v_application.city,
          state = v_application.state,
          is_online = false,
          updated_at = now()
      where id = v_application.user_id;
  elsif p_decision = 'rejected' then
    update public.profiles
      set role = 'customer',
          provider_status = 'rejected',
          is_online = false,
          updated_at = now()
      where id = v_application.user_id;
  else
    update public.profiles
      set role = 'customer',
          provider_status = 'pending_review',
          is_online = false,
          updated_at = now()
      where id = v_application.user_id;
  end if;
end;
$$;
revoke all on function public.review_provider_application(uuid,text,text) from public;
grant execute on function public.review_provider_application(uuid,text,text) to authenticated;
