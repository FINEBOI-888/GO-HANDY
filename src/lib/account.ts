import { supabase } from './supabase';

export async function getAccountHomeRoute(userId: string): Promise<'/provider' | '/home'> {
  if (!supabase) return '/home';
  const { data } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle();
  return data?.role === 'provider' ? '/provider' : '/home';
}
