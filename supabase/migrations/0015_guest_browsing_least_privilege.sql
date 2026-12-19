-- Guest browsing: anonymous users may read only approved public service listing fields.
-- Private customer, booking, payment, provider application and profile tables remain inaccessible.
revoke all privileges on all tables in schema public from anon;
revoke all privileges on all sequences in schema public from anon;
grant usage on schema public to anon;
grant select (id, provider_id, service_name, description, base_price_ngn, is_active, created_at)
  on table public.provider_services to anon;
grant execute on function public.get_public_provider_profiles(uuid[]) to anon;
grant execute on function public.is_approved_provider(uuid) to anon;
