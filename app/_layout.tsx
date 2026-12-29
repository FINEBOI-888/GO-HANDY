import { useEffect } from 'react';
import { Stack, usePathname, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { supabase } from '../src/lib/supabase';
import { getAccountHomeRoute } from '../src/lib/account';

const GUEST_ROUTES = new Set(['/', '/index', '/login', '/home', '/explore', '/marketplace', '/auth/callback']);

export default function RootLayout() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    const routeUser = async (userId: string) => {
      try {
        const destination = await getAccountHomeRoute(userId);
        if (!active) return;

        if (pathname === '/' || pathname === '/index' || pathname === '/login') {
          router.replace(destination as Href);
          return;
        }

        if ((pathname === '/admin' || pathname === '/office') && destination !== '/admin') {
          router.replace(destination as Href);
          return;
        }

        if (pathname === '/admin-provider-review' && destination !== '/admin') {
          router.replace(destination as Href);
          return;
        }

        if ((pathname === '/provider' || pathname === '/artisan-profile') && destination !== '/provider') {
          router.replace(destination as Href);
          return;
        }

        if (pathname === '/provider-onboarding' && destination === '/provider') {
          router.replace('/provider');
        }
      } catch (error) {
        console.warn('Could not determine Go Handy account route', error);
      }
    };

    const enforceAccess = async () => {
      const { data, error } = await supabase!.auth.getSession();
      if (!active || error || pathname === '/auth/callback') return;
      if (!data.session) {
        if (!GUEST_ROUTES.has(pathname)) router.replace('/login');
        return;
      }
      await routeUser(data.session.user.id);
    };

    void enforceAccess();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active || pathname === '/auth/callback' || event === 'PASSWORD_RECOVERY') return;
      if (!session) {
        if (!GUEST_ROUTES.has(pathname)) router.replace('/login');
        return;
      }
      if (pathname === '/login' || pathname === '/' || pathname === '/index') {
        Promise.resolve().then(() => { if (active) void routeUser(session.user.id); });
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
