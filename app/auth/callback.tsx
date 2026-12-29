import { useEffect, useState } from 'react';
import { router, type Href } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../../src/lib/supabase';
import { getAccountHomeRoute } from '../../src/lib/account';

const GREEN = '#075B3B';
const DARK = '#12372B';
const ORANGE = '#F58A24';

export default function AuthCallbackScreen() {
  const [checking, setChecking] = useState(true);
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setError('Go Handy authentication is not configured. Please return to the app and contact support.');
      setChecking(false);
      return;
    }

    const client = supabase;
    if (!client) return;

    let active = true;
    const currentUrl = typeof window !== 'undefined' ? new URL(window.location.href) : null;
    const hash = new URLSearchParams(currentUrl?.hash.replace(/^#/, '') || '');
    const flowType = currentUrl?.searchParams.get('flow') || currentUrl?.searchParams.get('type') || hash.get('type');
    const linkError = currentUrl?.searchParams.get('error_description')
      || hash.get('error_description');

    const { data: listener } = client.auth.onAuthStateChange((event) => {
      if (active && event === 'PASSWORD_RECOVERY') {
        setRecovery(true);
        setChecking(false);
        setError('');
      }
    });

    const finishRedirect = async () => {
      if (linkError) {
        if (active) {
          setError(linkError);
          setChecking(false);
        }
        return;
      }

      const { data, error: sessionError } = await client.auth.getSession();
      if (!active) return;

      if (sessionError) {
        setError(sessionError.message);
        setChecking(false);
        return;
      }

      if (flowType === 'recovery') {
        if (data.session) {
          setRecovery(true);
        } else {
          setError('This password-reset link is expired or has already been used. Return to login and request a fresh link.');
        }
        setChecking(false);
        return;
      }

      if (!data.session) {
        setError('We could not complete this email link. It may have expired. Return to login and request a fresh confirmation or reset email.');
        setChecking(false);
        return;
      }

      try {
        const destination = await getAccountHomeRoute(data.session.user.id);
        if (active) router.replace(destination as Href);
      } catch {
        if (active) router.replace('/home');
      }
    };

    void finishRedirect();

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const savePassword = async () => {
    setError('');
    if (!supabase) {
      setError('Go Handy authentication is not configured.');
      return;
    }
    if (password.length < 8) {
      setError('Your new password must contain at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match. Please check them and try again.');
      return;
    }

    setBusy(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;

      const { data, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!data.user) throw new Error('Your recovery session has expired. Request a new password-reset link.');

      const destination = await getAccountHomeRoute(data.user.id);
      router.replace(destination as Href);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'We could not update your password. Please request a fresh reset link.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.page}>
      <View style={s.brandMark}><Feather name="home" size={25} color="#fff" /></View>
      <Text style={s.brand}>Go <Text style={{ color: ORANGE }}>Handy</Text></Text>
      <View style={s.card}>
        <Text style={s.title}>{recovery ? 'Choose a new password' : 'Securing your link'}</Text>
        <Text style={s.subtitle}>
          {recovery
            ? 'Set a new password for your Go Handy account.'
            : 'We are securely checking your email link. Please keep this page open.'}
        </Text>

        {checking && !recovery ? (
          <View style={s.loading}><ActivityIndicator size="large" color={GREEN} /><Text style={s.loadingText}>Verifying your link…</Text></View>
        ) : recovery ? (
          <>
            <Text style={s.label}>New password</Text>
            <View style={s.field}>
              <Feather name="lock" size={17} color="#8A9991" />
              <TextInput value={password} onChangeText={setPassword} placeholder="At least 8 characters" placeholderTextColor="#9AA69F" secureTextEntry={!showPassword} autoCapitalize="none" style={s.input} />
              <Pressable onPress={() => setShowPassword(!showPassword)}><Feather name={showPassword ? 'eye-off' : 'eye'} size={17} color="#8A9991" /></Pressable>
            </View>
            <Text style={s.label}>Confirm new password</Text>
            <View style={s.field}>
              <Feather name="lock" size={17} color="#8A9991" />
              <TextInput value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Enter the new password again" placeholderTextColor="#9AA69F" secureTextEntry={!showPassword} autoCapitalize="none" style={s.input} />
            </View>
            {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
            <Pressable disabled={busy} onPress={savePassword} style={[s.primary, busy && { opacity: 0.65 }]}>
              {busy ? <ActivityIndicator color={DARK} /> : <><Text style={s.primaryText}>Update password</Text><Feather name="arrow-right" size={17} color={DARK} /></>}
            </Pressable>
          </>
        ) : (
          <>
            {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
            <Pressable onPress={() => router.replace('/login')} style={s.secondary}>
              <Text style={s.secondaryText}>Back to login</Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FAF8', alignItems: 'center', justifyContent: 'center', padding: 22 },
  brandMark: { width: 46, height: 46, borderRadius: 15, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' },
  brand: { fontSize: 24, fontWeight: '900', color: DARK, marginTop: 10, marginBottom: 22 },
  card: { width: '100%', maxWidth: 500, backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: '#E8EEE9', padding: 22 },
  title: { fontSize: 23, fontWeight: '900', color: DARK },
  subtitle: { fontSize: 12, lineHeight: 18, color: '#75847D', marginTop: 7, marginBottom: 18 },
  loading: { alignItems: 'center', paddingVertical: 24, gap: 12 },
  loadingText: { fontSize: 11, color: '#75847D' },
  label: { fontSize: 11, fontWeight: '800', color: DARK, marginTop: 12, marginBottom: 7 },
  field: { height: 49, borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 12, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, fontSize: 12, color: DARK },
  primary: { height: 51, backgroundColor: ORANGE, borderRadius: 13, marginTop: 19, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  primaryText: { fontSize: 12, fontWeight: '900', color: DARK },
  secondary: { height: 46, borderWidth: 1, borderColor: '#DCE8DF', borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  secondaryText: { fontSize: 11, fontWeight: '900', color: GREEN },
  error: { fontSize: 11, lineHeight: 16, color: '#B42318', backgroundColor: '#FEF0EF', padding: 11, borderRadius: 10, marginTop: 13 },
});
