import { Platform } from 'react-native';
import * as Linking from 'expo-linking';

/**
 * Returns the URL that Supabase email links should open after verification.
 * Set EXPO_PUBLIC_APP_URL to the public HTTPS app origin when the browser
 * origin is not directly reachable (for example, GitHub Codespaces).
 */
export type AuthRedirectFlow = 'confirmation' | 'recovery';

export function getAuthRedirectUrl(flow: AuthRedirectFlow = 'confirmation'): string | undefined {
  if (Platform.OS === 'web') {
    const configuredOrigin = process.env.EXPO_PUBLIC_APP_URL?.trim();
    const browserOrigin = typeof window !== 'undefined' ? window.location.origin : '';
    const origin = (configuredOrigin || browserOrigin).replace(/\/+$/, '');
    return origin ? `${origin}/auth/callback?flow=${flow}` : undefined;
  }

  return Linking.createURL('auth/callback', { queryParams: { flow } });
}

export function isLoopbackAuthRedirect(url?: string | null): boolean {
  if (!url) return false;

  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  } catch {
    return false;
  }
}
