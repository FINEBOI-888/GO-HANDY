import { useEffect } from 'react';
import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { supabase } from '../src/lib/supabase';
import { getAccountHomeRoute } from '../src/lib/account';

export default function RootLayout() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const redirectForSession = async (userId: string) => {
      const destination = await getAccountHomeRoute(userId);
      if (active && (pathname === '/login' || pathname === '/' || pathname === '/index')) {
        router.replace(destination);
      }
    };

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active || error) return;
      if (!data.session && pathname !== '/login' && pathname !== '/') router.replace('/login');
      if (data.session) void redirectForSession(data.session.user.id);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session && pathname !== '/login' && pathname !== '/') router.replace('/login');
      if (session && pathname === '/login') {
        // Defer the profile lookup until after the auth callback returns.
        Promise.resolve().then(() => { if (active) void redirectForSession(session.user.id); });
      }
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [pathname, router]);

  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F7F8FA' } }} />
    </>
  );
}
