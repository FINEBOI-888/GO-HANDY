import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type AccountDestination = '/home' | '/provider' | '/provider-onboarding';

export async function getAccountDestination(user: User): Promise<AccountDestination> {
  if (!supabase) return '/home';
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('role,provider_status')
    .eq('id', user.id)
    .maybeSingle();

  if (error) throw error;

  if (!profile) {
    const { error: createError } = await supabase.from('profiles').insert({
      id: user.id,
      full_name: String(user.user_metadata?.full_name || user.email || 'Go Handy user'),
      role: 'customer',
    });
    if (createError) throw createError;
  }

  const role = profile?.role ?? 'customer';
  const providerStatus = profile?.provider_status ?? 'not_applied';

  if (role === 'provider' && providerStatus === 'approved') return '/provider';

  const { data: application, error: applicationError } = await supabase
    .from('provider_applications')
    .select('status')
    .eq('user_id', user.id)
    .maybeSingle();
  if (applicationError) throw applicationError;

  if (
    user.user_metadata?.role === 'provider_applicant'
    || role === 'provider'
    || providerStatus !== 'not_applied'
    || application
  ) return '/provider-onboarding';

  return '/home';
}
