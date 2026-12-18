-- Remove broad anonymous execution grants from privileged SECURITY DEFINER RPCs.
-- The approved-provider helper and public provider-card lookup intentionally remain
-- callable by anon: they expose only a boolean/public profile fields and are used by
-- the public provider directory/service listing. All mutation and private-data RPCs
-- must be invoked by authenticated users or the trusted server service role.

do $$
declare
  item record;
begin
  for item in
    select p.oid::regprocedure as signature
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prosecdef
      and has_function_privilege('anon', p.oid, 'EXECUTE')
      and p.proname not in ('get_public_provider_profiles','is_approved_provider')
  loop
    execute format('revoke execute on function %s from anon', item.signature);
  end loop;
end;
$$;

-- Payment confirmation is a trusted server callback, never a browser RPC.
revoke execute on function public.confirm_marketplace_payment(text,text,text,jsonb)
  from anon, authenticated;
grant execute on function public.confirm_marketplace_payment(text,text,text,jsonb)
  to service_role;

