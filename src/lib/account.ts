import { supabase } from './supabase';

export type AccountHomeRoute = '/home' | '/provider' | '/provider-onboarding' | '/admin-provider-review';

export async function getAccountHomeRoute(userId: string): Promise<AccountHomeRoute> {
  if (!supabase) return '/home';

  const [{ data: profile, error: profileError }, { data: application, error: applicationError }, { data: auth }] = await Promise.all([
    supabase.from('profiles').select('role,provider_status').eq('id', userId).maybeSingle(),
    supabase.from('provider_applications').select('id,status').eq('user_id', userId).maybeSingle(),
    supabase.auth.getUser(),
  ]);

  if (profileError) throw profileError;
  if (applicationError) throw applicationError;

  if (profile?.role === 'admin') return '/admin-provider-review';

  if (profile?.role === 'provider' && profile.provider_status === 'approved') {
    return '/provider';
  }

  const requestedProvider = auth.user?.id === userId
    && auth.user.user_metadata?.role === 'provider';
  const hasProviderApplication = Boolean(application);
  const providerInReview = profile?.provider_status
    && profile.provider_status !== 'not_applied';

  if (requestedProvider || hasProviderApplication || providerInReview) {
    return '/provider-onboarding';
  }

  return '/home';
}
