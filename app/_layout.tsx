import { useEffect } from 'react';
import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { supabase } from '../src/lib/supabase';
import { getAccountDestination } from '../src/lib/account-routing';

export default function RootLayout() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active || error) return;
      if (!data.session && pathname !== '/login') router.replace('/login');
      if (data.session && pathname === '/login') getAccountDestination(data.session.user).then((destination) => { if (active) router.replace(destination); }).catch(() => {});
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session && pathname !== '/login') router.replace('/login');
      if (session && pathname === '/login') setTimeout(() => { if (active) getAccountDestination(session.user).then((destination) => { if (active) router.replace(destination); }).catch(() => {}); }, 0);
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