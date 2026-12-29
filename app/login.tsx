import { useEffect, useState } from 'react';
import { router, type Href } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from '../src/lib/supabase';
import { getAuthRedirectUrl, isLoopbackAuthRedirect } from '../src/lib/auth-redirect';
import { getAccountHomeRoute } from '../src/lib/account';

const GREEN = '#075B3B', DARK = '#12372B', ORANGE = '#F58A24';
type Mode = 'login' | 'register';
type Role = 'customer' | 'provider';

export default function LoginScreen() {
  const [mode, setMode] = useState<Mode>('login');
  const [recovery, setRecovery] = useState(false);
  const [role, setRole] = useState<Role>('customer');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecovery(true);
        setMode('login');
        setMessage('Choose a new password for your Go Handy account.');
        setError('');
      }
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const submit = async () => {
    setMessage('');
    setError('');
    setNeedsConfirmation(false);
    if (!supabase) {
      setError('Authentication is not configured yet. Add your Supabase project URL and anon key to the Codespaces environment.');
      return;
    }
    if (!email.trim() || !password) {
      setError('Enter your email address and password.');
      return;
    }
    if (mode === 'register' && !name.trim()) {
      setError('Enter your full name to create an account.');
      return;
    }
    if (password.length < 8) {
      setError('Your password must contain at least 8 characters.');
      return;
    }

    setBusy(true);
    try {
      if (recovery) {
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        setRecovery(false);
        setPassword('');
        setMessage('Your password has been updated. Opening your Go Handy workspace...');
        const { data: current } = await supabase.auth.getUser();
        if (current.user) {
          const destination = await getAccountHomeRoute(current.user.id);
          router.replace(destination as Href);
        }
      } else if (mode === 'register') {
        const emailRedirectTo = getAuthRedirectUrl();
        if (Platform.OS === 'web' && isLoopbackAuthRedirect(emailRedirectTo)) {
          setError('This Go Handy tab is using localhost. Open the app from your Codespaces Ports tab using its forwarded HTTPS address, then create your account again so the email link can return to Go Handy.');
          return;
        }
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: { full_name: name.trim(), role },
            ...(emailRedirectTo ? { emailRedirectTo } : {}),
          },
        });
        if (signUpError) throw signUpError;

        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setMode('login');
          setError('An account with this email already exists. Sign in with your password, or use Forgot password after email delivery is available. Creating the same account again will not reset its password.');
          return;
        }

        if (data.session && data.user) {
          // Database policy keeps new accounts as customers until provider review is approved.
          const { error: profileError } = await supabase.from('profiles').upsert({
            id: data.user.id,
            full_name: name.trim(),
          });
          if (profileError) throw profileError;

          router.replace(role === 'provider' ? '/provider-onboarding' : '/home');
        } else {
          setMessage(
            role === 'provider'
              ? 'Your account has been created. Confirm your email, then sign in to complete your artisan application.'
              : 'Your account has been created. Check your email for the confirmation link, then sign in here.'
          );
          setMode('login');
        }
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (signInError) throw signInError;
        if (data.user) {
          const { data: profile, error: profileError } = await supabase
            .from('profiles').select('id').eq('id', data.user.id).maybeSingle();
          if (profileError) throw profileError;

          if (!profile) {
            const { error: createProfileError } = await supabase.from('profiles').upsert({
              id: data.user.id,
              full_name: data.user.user_metadata?.full_name || data.user.email || 'Go Handy user',
            });
            if (createProfileError) throw createProfileError;
          }

          const destination = await getAccountHomeRoute(data.user.id);
          router.replace(destination as Href);
        }
      }
    } catch (e) {
      const raw = e instanceof Error ? e.message : 'Something went wrong. Please try again.';
      const lower = raw.toLowerCase();
      setNeedsConfirmation(lower.includes('email not confirmed'));
      setError(lower.includes('rate limit') || lower.includes('too many requests')
        ? 'Supabase’s shared test email service allows only 2 emails per hour across the whole project. Please stop retrying for now. A custom SMTP sender can raise this limit; Go Handy does not need to own a domain.'
        : lower.includes('email not confirmed')
          ? 'This account has not confirmed its email address yet. Use the button below to request a new confirmation email, then open that link before signing in.'
          : lower.includes('invalid login credentials')
            ? 'The email or password did not match. Check the email address, or use Forgot password to set a fresh password.'
            : raw);
    } finally {
      setBusy(false);
    }
  };

  const resendConfirmation = async () => {
    setError('');
    setMessage('');
    if (!supabase) {
      setError('Authentication is not configured yet.');
      return;
    }
    if (!email.trim()) {
      setError('Enter the email address you used to create the account.');
      return;
    }
    setBusy(true);
    try {
      const redirectTo = getAuthRedirectUrl();
      if (Platform.OS === 'web' && isLoopbackAuthRedirect(redirectTo)) {
        setError('This Go Handy tab is using localhost. Open the app from your Codespaces Ports tab using its forwarded HTTPS address, then request a new confirmation email.');
        return;
      }
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim().toLowerCase(),
        ...(redirectTo ? { options: { emailRedirectTo: redirectTo } } : {}),
      });
      if (resendError) throw resendError;
      setNeedsConfirmation(false);
      setMessage('A new confirmation email has been requested. Check your inbox and spam folder before trying to sign in.');
    } catch (error) {
      const raw = error instanceof Error ? error.message : 'Could not resend the confirmation email.';
      const lower = raw.toLowerCase();
      setError(lower.includes('rate limit') || lower.includes('too many requests')
        ? 'Supabase’s shared test email service allows only 2 emails per hour across the whole project. Stop retrying for now; custom SMTP is needed for reliable confirmation emails.'
        : raw);
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    setError('');
    setMessage('');
    if (!supabase) {
      setError('Add your Supabase project settings before using password reset.');
      return;
    }
    if (!email.trim()) {
      setError('Enter your email address first.');
      return;
    }
    setBusy(true);
    try {
      const redirectTo = getAuthRedirectUrl('recovery');
      if (Platform.OS === 'web' && isLoopbackAuthRedirect(redirectTo)) {
        setError('This Go Handy tab is using localhost. A password-reset email would send you back to an unreachable localhost page. Open Go Handy from your Codespaces Ports tab using its forwarded HTTPS address, then request a fresh reset link.');
        return;
      }
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        ...(redirectTo ? { redirectTo } : {}),
      });
      if (resetError) {
        const lower = resetError.message.toLowerCase();
        setError(lower.includes('rate limit') || lower.includes('too many requests')
          ? 'Supabase’s shared test email service has reached its project limit of 2 emails per hour. Please do not keep retrying. We can connect a verified Gmail SMTP sender for testing; Go Handy does not need its own domain for that.'
          : resetError.message);
      } else {
        setMessage('If an account exists for that email, a password-reset link has been requested. Check your inbox and spam folder.');
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not request a password reset. Please try again later.');
    } finally {
      setBusy(false);
    }
  };

  return <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <View style={s.brandRow}><View style={s.brandMark}><MaterialCommunityIcons name="home-variant" size={24} color="#fff"/></View><Text style={s.brand}>Go <Text style={{color:ORANGE}}>Handy</Text></Text></View>
      <View style={s.hero}><Text style={s.eyebrow}>YOUR EVERYDAY HELP, ALL IN ONE PLACE</Text><Text style={s.heroTitle}>Get things done. The handy way.</Text><Text style={s.heroCopy}>Discover trusted local services and shop for the things you need to fix, improve and care for your home.</Text><View style={s.heroIcons}><View style={s.heroIcon}><Feather name="tool" size={19} color="#fff"/></View><View style={s.heroIcon}><Feather name="shopping-bag" size={19} color="#fff"/></View><View style={s.heroIcon}><Feather name="shield" size={19} color="#fff"/></View></View></View>
      <View style={s.formCard}>
        <Text style={s.title}>{recovery ? 'Set a new password' : mode === 'login' ? 'Welcome back' : 'Create your account'}</Text>
        <Text style={s.subtitle}>{recovery ? 'Choose a new password to secure your account.' : mode === 'login' ? 'Sign in to continue to Go Handy.' : 'Join Go Handy and make everyday tasks easier.'}</Text>
        <View style={s.switcher}>
          <Pressable onPress={()=>{setMode('login');setError('');setMessage('');}} style={[s.switchTab,mode==='login'&&s.switchActive]}><Text style={[s.switchText,mode==='login'&&s.switchTextActive]}>Log in</Text></Pressable>
          <Pressable onPress={()=>{setMode('register');setError('');setMessage('');}} style={[s.switchTab,mode==='register'&&s.switchActive]}><Text style={[s.switchText,mode==='register'&&s.switchTextActive]}>Create account</Text></Pressable>
        </View>
        {mode==='register' && <>
          <Text style={s.label}>I want to join as</Text>
          <View style={s.roleRow}>
            <Pressable onPress={()=>setRole('customer')} style={[s.roleButton,role==='customer'&&s.roleSelected]}><Text style={[s.roleText,role==='customer'&&s.roleTextSelected]}>Customer</Text></Pressable>
            <Pressable onPress={()=>setRole('provider')} style={[s.roleButton,role==='provider'&&s.roleSelected]}><Text style={[s.roleText,role==='provider'&&s.roleTextSelected]}>Service provider</Text></Pressable>
          </View>
          <Text style={s.label}>Full name</Text>
          <View style={s.field}><Feather name="user" size={17} color="#8A9991"/><TextInput value={name} onChangeText={setName} placeholder="Enter your full name" placeholderTextColor="#9AA69F" autoCapitalize="words" style={s.input}/></View>
        </>}
        <Text style={s.label}>Email address</Text>
        <View style={s.field}><Feather name="mail" size={17} color="#8A9991"/><TextInput value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor="#9AA69F" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" style={s.input}/></View>
        <Text style={s.label}>{recovery ? 'New password' : 'Password'}</Text>
        <View style={s.field}><Feather name="lock" size={17} color="#8A9991"/><TextInput value={password} onChangeText={setPassword} placeholder="At least 8 characters" placeholderTextColor="#9AA69F" secureTextEntry={!showPassword} autoCapitalize="none" style={s.input}/><Pressable onPress={()=>setShowPassword(!showPassword)}><Feather name={showPassword?'eye-off':'eye'} size={17} color="#8A9991"/></Pressable></View>
        {mode==='login' && !recovery && <Pressable style={s.forgot} onPress={resetPassword}><Text style={s.forgotText}>Forgot password?</Text></Pressable>}
        {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
        {needsConfirmation && <Pressable disabled={busy} style={s.forgot} onPress={resendConfirmation}><Text style={s.forgotText}>Resend confirmation email</Text></Pressable>}
        {!!message && <Text accessibilityRole="alert" style={s.message}>{message}</Text>}
        <Pressable disabled={busy} style={[s.primary,busy&&{opacity:0.65}]} onPress={submit}>
          {busy ? <ActivityIndicator color={DARK}/> : <><Text style={s.primaryText}>{recovery?'Update password':mode==='login'?'Log in':'Create account'}</Text><Feather name="arrow-right" size={17} color={DARK}/></>}
        </Pressable>
        {!recovery && <Pressable style={s.guestButton} onPress={()=>router.replace('/home')}><Text style={s.guestText}>Continue browsing as guest</Text><Feather name="arrow-right" size={15} color={GREEN}/></Pressable>}
        <Text style={s.disclaimer}>{supabase ? 'Your account is protected by Supabase authentication. Never share your password with anyone.' : 'Setup required: add your Supabase project URL and anon key to the Codespaces environment before registering or signing in.'}</Text>
        <Text style={s.terms}>By continuing, you agree to Go Handy’s Terms of Service and Privacy Policy.</Text>
      </View>
      <Text style={s.footer}>GO HANDY  ·  FIND  ·  SHOP  ·  GET IT DONE</Text>
    </ScrollView>
  </KeyboardAvoidingView>;
}
const s=StyleSheet.create({
 page:{flex:1,backgroundColor:'#F7FAF8'},content:{padding:22,paddingTop:30,paddingBottom:35,maxWidth:620,width:'100%',alignSelf:'center'},
 brandRow:{flexDirection:'row',alignItems:'center',gap:9,marginBottom:23},brandMark:{width:39,height:39,borderRadius:13,backgroundColor:GREEN,alignItems:'center',justifyContent:'center'},brand:{fontSize:23,fontWeight:'900',color:DARK},
 hero:{backgroundColor:GREEN,borderRadius:22,padding:21,marginBottom:20},eyebrow:{fontSize:9,fontWeight:'900',letterSpacing:1.1,color:'#CDE8D7'},heroTitle:{fontSize:27,lineHeight:32,fontWeight:'900',color:'#fff',marginTop:10,maxWidth:390},heroCopy:{fontSize:12,lineHeight:19,color:'#DCEDE3',marginTop:8,maxWidth:420},heroIcons:{flexDirection:'row',gap:10,marginTop:17},heroIcon:{width:38,height:38,borderRadius:12,backgroundColor:'#FFFFFF22',alignItems:'center',justifyContent:'center'},
 formCard:{backgroundColor:'#fff',borderRadius:21,padding:20,borderWidth:1,borderColor:'#E8EEE9'},title:{fontSize:23,fontWeight:'900',color:DARK},subtitle:{fontSize:12,color:'#75847D',marginTop:5,marginBottom:17},switcher:{flexDirection:'row',backgroundColor:'#F1F5F2',borderRadius:12,padding:4,marginBottom:17},switchTab:{flex:1,padding:11,borderRadius:9,alignItems:'center'},switchActive:{backgroundColor:'#fff',elevation:1},switchText:{fontSize:11,fontWeight:'800',color:'#7D8A83'},switchTextActive:{color:GREEN},
 label:{fontSize:11,fontWeight:'800',color:DARK,marginBottom:7,marginTop:9},field:{height:49,borderWidth:1,borderColor:'#E3EAE5',borderRadius:12,paddingHorizontal:13,flexDirection:'row',alignItems:'center',gap:10},input:{flex:1,fontSize:12,color:DARK},roleRow:{flexDirection:'row',gap:9},roleButton:{flex:1,borderWidth:1,borderColor:'#E3EAE5',borderRadius:11,padding:12,alignItems:'center'},roleSelected:{borderColor:GREEN,backgroundColor:'#EAF3ED'},roleText:{fontSize:11,fontWeight:'800',color:'#7D8A83'},roleTextSelected:{color:GREEN},forgot:{alignSelf:'flex-end',marginTop:11},forgotText:{fontSize:10,fontWeight:'800',color:GREEN},
 guestButton:{height:46,borderWidth:1,borderColor:'#DCE8DF',borderRadius:12,marginTop:10,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},guestText:{fontSize:11,fontWeight:'900',color:GREEN},primary:{height:51,backgroundColor:ORANGE,borderRadius:13,marginTop:19,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9},primaryText:{fontSize:12,fontWeight:'900',color:DARK},error:{fontSize:11,lineHeight:16,color:'#B42318',backgroundColor:'#FEF0EF',padding:11,borderRadius:10,marginTop:13},message:{fontSize:11,lineHeight:16,color:GREEN,backgroundColor:'#EAF3ED',padding:11,borderRadius:10,marginTop:13},disclaimer:{fontSize:10,lineHeight:15,color:'#80612F',backgroundColor:'#FFF6E8',padding:11,borderRadius:10,marginTop:13},terms:{fontSize:9,lineHeight:15,color:'#89958E',textAlign:'center',marginTop:14},footer:{fontSize:8,fontWeight:'800',letterSpacing:1,color:'#A4B0A9',textAlign:'center',marginTop:20}
});
