import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  throw new Error(
    'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required by the Go Handy API'
  );
}

export const supabaseAdmin = createClient(url, serviceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

export async function verifyUser(accessToken: string) {
  const { data, error } = await supabaseAdmin.auth.getUser(accessToken);

  if (error || !data.user) return null;

  return data.user;
}

export type AccountRole = 'customer' | 'provider' | 'admin';

export async function getUserRole(
  userId: string
): Promise<AccountRole | null> {
  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;

  const role = data?.role;

  if (
    role === 'customer' ||
    role === 'provider' ||
    role === 'admin'
  ) {
    return role;
  }

  return null;
}

export async function isAdmin(userId: string) {
  return (await getUserRole(userId)) === 'admin';
}
