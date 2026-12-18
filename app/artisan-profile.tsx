import { useCallback, useEffect, useState } from 'react';
import { router, Link } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../src/lib/supabase';
import ProfileAvatarPicker from '../src/components/ProfileAvatarPicker';

const GREEN = '#075B3B', DARK = '#12372B';

type PublicProfile = {
  id: string;
  full_name: string;
  phone: string | null;
  city: string | null;
  state: string | null;
  avatar_url: string | null;
  role: string;
  provider_status: string;
  business_name: string | null;
  provider_bio: string | null;
  trade_category: string | null;
  experience_years: number | null;
};

export default function ArtisanProfileScreen() {
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [id, setId] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [bio, setBio] = useState('');
  const [trade, setTrade] = useState('');
  const [years, setYears] = useState('0');
  const [services, setServices] = useState<any[]>([]);
  const [stats, setStats] = useState({ completed: 0, active: 0, earnings: 0, rating: 0, reviews: 0, acceptance: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) { setLoading(false); return; }
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) { router.replace('/login'); return; }
    const uid = auth.user.id;
    setId(uid);
    setEmail(auth.user.email || '');

    const [{ data: p, error: profileError }, { data: serviceData, error: serviceError }, { data: jobs, error: jobsError }, { data: ratings, error: ratingsError }] = await Promise.all([
      supabase.from('profiles').select('id,full_name,phone,city,state,avatar_url,role,provider_status,business_name,provider_bio,trade_category,experience_years').eq('id', uid).maybeSingle(),
      supabase.from('provider_services').select('id,service_name,description,base_price_ngn,is_active').eq('provider_id', uid).order('created_at', { ascending: false }),
      supabase.from('bookings').select('id,status,quote_amount_ngn').eq('provider_id', uid),
      supabase.from('booking_ratings').select('rating').eq('reviewee_id', uid).eq('reviewee_role', 'provider'),
    ]);

    if (profileError) { Alert.alert('Profile unavailable', profileError.message); setLoading(false); return; }
    if (serviceError) Alert.alert('Services unavailable', serviceError.message);
    if (jobsError) Alert.alert('Job statistics unavailable', jobsError.message);
    if (ratingsError) Alert.alert('Ratings unavailable', ratingsError.message);

    const row = (p || null) as PublicProfile | null;
    if (!row) { Alert.alert('Profile missing', 'Please sign out and sign in again.'); setLoading(false); return; }
    if (row.role !== 'provider' || row.provider_status !== 'approved') {
      router.replace('/provider-onboarding');
      return;
    }

    setProfile(row);
    setName(row.full_name || '');
    setBusinessName(row.business_name || '');
    setPhone(row.phone || '');
    setCity(row.city || '');
    setStateName(row.state || '');
    setBio(row.provider_bio || '');
    setTrade(row.trade_category || '');
    setYears(String(row.experience_years ?? 0));
    setServices(serviceData || []);

    const allJobs = jobs || [];
    const completed = allJobs.filter((job: any) => job.status === 'completed');
    const reviewRows = ratings || [];
    setStats({
      completed: completed.length,
      active: allJobs.filter((job: any) => ['accepted', 'in_progress'].includes(job.status)).length,
      earnings: completed.reduce((sum: number, job: any) => sum + Number(job.quote_amount_ngn || 0), 0),
      rating: reviewRows.length ? reviewRows.reduce((sum: number, item: any) => sum + Number(item.rating), 0) / reviewRows.length : 0,
      reviews: reviewRows.length,
      acceptance: allJobs.length ? Math.round(allJobs.filter((job: any) => job.status !== 'requested').length / allJobs.length * 100) : 0,
    });
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function save() {
    if (!supabase || !profile) return;
    const experience = Number(years);
    if (!name.trim()) return Alert.alert('Name required', 'Enter your full name.');
    if (!Number.isInteger(experience) || experience < 0 || experience > 60) {
      return Alert.alert('Experience is invalid', 'Enter a whole number between 0 and 60.');
    }
    setSaving(true);
    const { error } = await supabase.from('profiles').update({
      full_name: name.trim(),
      business_name: businessName.trim() || null,
      phone: phone.trim() || null,
      city: city.trim() || null,
      state: stateName.trim() || null,
      provider_bio: bio.trim() || null,
      trade_category: trade.trim() || null,
      experience_years: experience,
      updated_at: new Date().toISOString(),
    }).eq('id', profile.id);
    setSaving(false);
    if (error) Alert.alert('Could not update artisan profile', error.message);
    else { Alert.alert('Profile saved', 'Your public artisan profile has been updated.'); await load(); }
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) Alert.alert('Could not sign out', error.message);
    else router.replace('/login');
  }

  if (loading) return <View style={s.center}><ActivityIndicator color={GREEN} /></View>;

  return (
    <View style={s.page}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Link href="/provider" style={s.back}>‹ Artisan dashboard</Link>
        <Text style={s.kicker}>GO HANDY PRO · YOUR BUSINESS</Text>
        <Text style={s.title}>Artisan profile</Text>

        <View style={s.hero}>
          <ProfileAvatarPicker userId={id} imageUrl={profile?.avatar_url} onUploaded={url => setProfile(old => old ? { ...old, avatar_url: url } : old)} />
          <Text style={s.heroName}>{businessName || name || 'Go Handy artisan'}</Text>
          <Text style={s.heroEmail}>{email}</Text>
          <Text style={s.rating}>{stats.rating ? stats.rating.toFixed(1) + ' ★ average rating' : 'Build your rating with completed jobs'} · {stats.reviews} reviews</Text>
        </View>

        <Text style={s.section}>Business performance</Text>
        <View style={s.stats}>
          <View style={s.stat}><Text style={s.statValue}>{stats.completed}</Text><Text style={s.statLabel}>Completed jobs</Text></View>
          <View style={s.stat}><Text style={s.statValue}>₦{stats.earnings.toLocaleString('en-NG')}</Text><Text style={s.statLabel}>Quoted job value</Text></View>
          <View style={s.stat}><Text style={s.statValue}>{stats.acceptance}%</Text><Text style={s.statLabel}>Request conversion</Text></View>
        </View>

        <View style={s.panel}>
          <Text style={s.section}>Job activity</Text>
          <View style={s.row}><Text style={s.muted}>Active jobs</Text><Text style={s.value}>{stats.active}</Text></View>
          <View style={s.row}><Text style={s.muted}>Average customer rating</Text><Text style={s.value}>{stats.rating ? stats.rating.toFixed(1) + ' / 5' : 'Not rated yet'}</Text></View>
        </View>

        <View style={s.panel}>
          <Text style={s.section}>Services you offer</Text>
          {services.length ? services.map(item => (
            <View key={item.id} style={s.service}>
              <View style={{ flex: 1 }}>
                <Text style={s.serviceName}>{item.service_name}</Text>
                <Text style={s.muted}>{item.description || 'No description added'}</Text>
                {item.base_price_ngn != null ? <Text style={s.servicePrice}>Starting at ₦{Number(item.base_price_ngn).toLocaleString('en-NG')}</Text> : null}
              </View>
              <Text style={s.serviceState}>{item.is_active ? 'Active' : 'Inactive'}</Text>
            </View>
          )) : <Text style={s.muted}>No services have been added yet.</Text>}
        </View>

        <View style={s.panel}>
          <Text style={s.section}>Public professional details</Text>
          <Text style={s.label}>Full name</Text><TextInput value={name} onChangeText={setName} style={s.input} placeholder="Your full name" />
          <Text style={s.label}>Business / trading name</Text><TextInput value={businessName} onChangeText={setBusinessName} style={s.input} placeholder="Business name (optional)" />
          <Text style={s.label}>Phone number</Text><TextInput value={phone} onChangeText={setPhone} style={s.input} keyboardType="phone-pad" placeholder="Phone number" />
          <Text style={s.label}>Primary trade</Text><TextInput value={trade} onChangeText={setTrade} style={s.input} placeholder="e.g. Plumbing" />
          <Text style={s.label}>Years of experience</Text><TextInput value={years} onChangeText={setYears} style={s.input} keyboardType="number-pad" />
          <Text style={s.label}>City</Text><TextInput value={city} onChangeText={setCity} style={s.input} placeholder="City" />
          <Text style={s.label}>State</Text><TextInput value={stateName} onChangeText={setStateName} style={s.input} placeholder="State" />
          <Text style={s.label}>Professional biography</Text><TextInput value={bio} onChangeText={setBio} style={[s.input, s.multiline]} multiline placeholder="Describe your skills, qualifications and experience." />
          <Pressable style={s.button} disabled={saving} onPress={() => void save()}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Save artisan profile</Text>}
          </Pressable>
        </View>

        <Pressable style={s.signout} onPress={() => void signOut()}><Feather name="log-out" size={16} color="#A03A32" /><Text style={s.signoutText}>Sign out</Text></Pressable>
      </ScrollView>
      <View style={s.nav}>
        <Link href="/provider" style={s.navText}>▦ Dashboard</Link>
        <Text style={s.navActive}>◉ Profile</Text>
        <Link href="/home" style={s.navText}>Customer app</Link>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FAF8' },
  content: { padding: 20, paddingTop: 48, paddingBottom: 32, maxWidth: 700, width: '100%', alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  back: { color: GREEN, fontSize: 11, fontWeight: '900', marginBottom: 20 },
  kicker: { fontSize: 9, fontWeight: '900', letterSpacing: 1.2, color: '#839188' },
  title: { fontSize: 27, fontWeight: '900', color: DARK, marginTop: 7 },
  hero: { backgroundColor: GREEN, borderRadius: 17, padding: 18, alignItems: 'center', marginTop: 16 },
  heroName: { fontSize: 17, fontWeight: '900', color: '#fff', marginTop: 9 },
  heroEmail: { fontSize: 10, color: '#D8E9DF', marginTop: 3 },
  rating: { fontSize: 10, fontWeight: '800', color: '#FFD48A', marginTop: 8 },
  section: { fontSize: 14, fontWeight: '900', color: DARK, marginTop: 5, marginBottom: 10 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#E8EEE9', padding: 11 },
  statValue: { fontSize: 14, fontWeight: '900', color: GREEN },
  statLabel: { fontSize: 8, color: '#75847D', marginTop: 4 },
  panel: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#E8EEE9', padding: 14, marginTop: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#EEF2EF' },
  muted: { fontSize: 10, color: '#75847D', lineHeight: 16 },
  value: { fontSize: 11, fontWeight: '900', color: DARK },
  service: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#EEF2EF' },
  serviceName: { fontSize: 11, fontWeight: '900', color: DARK },
  servicePrice: { fontSize: 9, fontWeight: '800', color: GREEN, marginTop: 3 },
  serviceState: { fontSize: 9, fontWeight: '900', color: GREEN },
  label: { fontSize: 9, fontWeight: '800', color: DARK, marginTop: 10, marginBottom: 5 },
  input: { borderWidth: 1, borderColor: '#E5ECE7', backgroundColor: '#FAFCFA', borderRadius: 10, padding: 11, fontSize: 11, color: DARK },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
  button: { backgroundColor: GREEN, borderRadius: 11, padding: 13, alignItems: 'center', marginTop: 14 },
  buttonText: { fontSize: 10, fontWeight: '900', color: '#fff' },
  signout: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, padding: 15 },
  signoutText: { fontSize: 11, fontWeight: '900', color: '#A03A32' },
  nav: { height: 60, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#E8EEE9', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  navText: { fontSize: 10, color: '#809087' },
  navActive: { fontSize: 10, color: GREEN, fontWeight: '900' },
});
