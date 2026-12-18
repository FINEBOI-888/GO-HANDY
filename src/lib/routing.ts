import { supabase } from './supabase';

export async function getAccountHomeRoute(userId?: string): Promise<'/home' | '/provider'> {
  if (!supabase) return '/home';
  let id = userId;
  if (!id) {
    const { data } = await supabase.auth.getUser();
    id = data.user?.id;
  }
  if (!id) return '/home';
  const { data } = await supabase.from('profiles').select('role').eq('id', id).maybeSingle();
  return data?.role === 'provider' ? '/provider' : '/home';
}
