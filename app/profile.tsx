import { useCallback, useEffect, useState } from 'react';
import { router, Link } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../src/lib/supabase';
import ProfileAvatarPicker from '../src/components/ProfileAvatarPicker';

const GREEN = '#075B3B', DARK = '#12372B';

type Profile = {
  id: string;
  full_name: string;
  phone: string | null;
  city: string | null;
  state: string | null;
  avatar_url: string | null;
  role: string;
};
type SavedAddress = {
  id: string;
  label: string;
  recipient_name: string;
  phone: string;
  address_line: string;
  city: string;
  state: string;
  postal_code: string | null;
  delivery_instructions: string | null;
  is_default: boolean;
};

export default function ProfileScreen() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [userId, setUserId] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [label, setLabel] = useState('Home');
  const [recipient, setRecipient] = useState('');
  const [addressPhone, setAddressPhone] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [addressCity, setAddressCity] = useState('');
  const [addressState, setAddressState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [instructions, setInstructions] = useState('');
  const [stats, setStats] = useState({ total: 0, completed: 0, active: 0, spent: 0, avgRating: 0, topCategory: 'No services yet' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [addressSaving, setAddressSaving] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) { setLoading(false); return; }
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) { router.replace('/login'); return; }
    setUserId(auth.user.id);
    setEmail(auth.user.email || '');

    const [{ data: p, error: pErr }, { data: bookings, error: bErr }, { data: ratings }, { data: addressRows, error: addressErr }] = await Promise.all([
      supabase.from('profiles').select('id,full_name,phone,city,state,avatar_url,role').eq('id', auth.user.id).maybeSingle(),
      supabase.from('bookings').select('id,status,service_category,quote_amount_ngn').eq('customer_id', auth.user.id),
      supabase.from('booking_ratings').select('rating').eq('reviewee_id', auth.user.id).eq('reviewee_role', 'customer'),
      supabase.from('customer_addresses').select('id,label,recipient_name,phone,address_line,city,state,postal_code,delivery_instructions,is_default').eq('user_id', auth.user.id).order('is_default', { ascending: false }).order('created_at', { ascending: false }),
    ]);

    if (pErr) Alert.alert('Profile unavailable', pErr.message);
    if (bErr) Alert.alert('Booking activity unavailable', bErr.message);
    if (addressErr) Alert.alert('Saved addresses unavailable', addressErr.message);
    const prof = (p || null) as Profile | null;
    if (prof?.role === 'provider') { router.replace('/artisan-profile'); return; }
    setProfile(prof);
    setName(prof?.full_name || auth.user.user_metadata?.full_name || '');
    setPhone(prof?.phone || '');
    setCity(prof?.city || '');
    setStateName(prof?.state || '');
    setRecipient(prof?.full_name || auth.user.user_metadata?.full_name || '');
    setAddressPhone(prof?.phone || '');
    setAddressCity(prof?.city || '');
    setAddressState(prof?.state || '');
    setAddresses((addressRows || []) as SavedAddress[]);

    const list = bookings || [];
    const counts = new Map<string, number>();
    list.forEach((b: any) => { if (b.service_category) counts.set(b.service_category, (counts.get(b.service_category) || 0) + 1); });
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'No services yet';
    const completed = list.filter((b: any) => b.status === 'completed');
    setStats({
      total: list.length,
      completed: completed.length,
      active: list.filter((b: any) => ['requested', 'accepted', 'in_progress'].includes(b.status)).length,
      spent: completed.reduce((sum: number, b: any) => sum + Number(b.quote_amount_ngn || 0), 0),
      avgRating: ratings?.length ? ratings.reduce((sum: number, r: any) => sum + Number(r.rating), 0) / ratings.length : 0,
      topCategory: top,
    });
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function saveProfile() {
    if (!supabase || !profile) return;
    if (!name.trim()) return Alert.alert('Name required', 'Enter your full name.');
    setSaving(true);
    const { error } = await supabase.from('profiles').update({
      full_name: name.trim(),
      phone: phone.trim() || null,
      city: city.trim() || null,
      state: stateName.trim() || null,
      updated_at: new Date().toISOString(),
    }).eq('id', profile.id);
    setSaving(false);
    if (error) Alert.alert('Could not update profile', error.message);
    else { Alert.alert('Profile updated', 'Your customer profile has been saved.'); await load(); }
  }

  async function addAddress() {
    if (!supabase || !userId) return;
    if (!label.trim() || !recipient.trim() || !addressPhone.trim() || !addressLine.trim() || !addressCity.trim() || !addressState.trim()) {
      Alert.alert('Address details required', 'Complete the label, recipient, phone, street address, city and state.');
      return;
    }
    setAddressSaving(true);
    const { data, error } = await supabase.from('customer_addresses').insert({
      user_id: userId,
      label: label.trim(),
      recipient_name: recipient.trim(),
      phone: addressPhone.trim(),
      address_line: addressLine.trim(),
      city: addressCity.trim(),
      state: addressState.trim(),
      postal_code: postalCode.trim() || null,
      delivery_instructions: instructions.trim() || null,
      is_default: addresses.length === 0,
    }).select('id').single();
    if (!error && data && addresses.length === 0) {
      const { error: defaultError } = await supabase.rpc('set_default_customer_address', { p_address_id: data.id });
      if (defaultError) Alert.alert('Address saved, but default was not set', defaultError.message);
    }
    setAddressSaving(false);
    if (error) { Alert.alert('Could not save address', error.message); return; }
    setAddressLine('');
    setPostalCode('');
    setInstructions('');
    Alert.alert('Address saved', 'Your delivery address has been added.');
    await load();
  }

  async function makeDefault(addressId: string) {
    if (!supabase) return;
    const { error } = await supabase.rpc('set_default_customer_address', { p_address_id: addressId });
    if (error) Alert.alert('Could not set default address', error.message);
    else await load();
  }

  async function deleteAddress(addressId: string) {
    if (!supabase || !userId) return;
    const { error } = await supabase.from('customer_addresses').delete().eq('id', addressId).eq('user_id', userId);
    if (error) Alert.alert('Could not delete address', error.message);
    else await load();
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) Alert.alert('Could not sign out', error.message);
    else router.replace('/login');
  }

  return (
    <View style={s.page}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Link href="/home" style={s.back}>‹ Home</Link>
        <Text style={s.kicker}>YOUR GO HANDY ACCOUNT</Text>
        <Text style={s.title}>My profile</Text>
        {loading ? <ActivityIndicator color={GREEN} style={{ marginTop: 35 }} /> : <>
          <View style={s.hero}>
            {userId ? <ProfileAvatarPicker userId={userId} imageUrl={profile?.avatar_url} onUploaded={url => setProfile(old => old ? { ...old, avatar_url: url } : old)} /> : null}
            <Text style={s.name}>{profile?.full_name || 'Go Handy customer'}</Text>
            <Text style={s.email}>{email}</Text>
            <Text style={s.accountType}>Customer account</Text>
            <View style={s.rating}><Text style={s.star}>★</Text><Text style={s.ratingText}>{stats.avgRating ? stats.avgRating.toFixed(1) + ' customer rating' : 'No customer rating yet'}</Text></View>
          </View>

          <View style={s.stats}>
            <View style={s.stat}><Text style={s.number}>{stats.total}</Text><Text style={s.caption}>Bookings</Text></View>
            <View style={s.stat}><Text style={s.number}>{stats.completed}</Text><Text style={s.caption}>Completed</Text></View>
            <View style={s.stat}><Text style={s.number}>{stats.active}</Text><Text style={s.caption}>Active</Text></View>
          </View>

          <View style={s.panel}>
            <Text style={s.section}>Your activity</Text>
            <View style={s.row}><Text style={s.metric}>Total spent on completed jobs</Text><Text style={s.metricValue}>₦{stats.spent.toLocaleString('en-NG')}</Text></View>
            <View style={s.row}><Text style={s.metric}>Most-used service</Text><Text style={s.metricValue}>{stats.topCategory}</Text></View>
            <Text style={s.note}>Figures are calculated from your completed bookings and recorded artisan ratings.</Text>
          </View>

          <View style={s.panel}>
            <Text style={s.section}>Personal details</Text>
            <Text style={s.label}>Full name</Text><TextInput value={name} onChangeText={setName} style={s.input} placeholder="Your full name" />
            <Text style={s.label}>Phone number</Text><TextInput value={phone} onChangeText={setPhone} style={s.input} keyboardType="phone-pad" placeholder="Phone number" />
            <Text style={s.label}>City</Text><TextInput value={city} onChangeText={setCity} style={s.input} placeholder="City" />
            <Text style={s.label}>State</Text><TextInput value={stateName} onChangeText={setStateName} style={s.input} placeholder="State" />
            <Pressable style={s.button} disabled={saving} onPress={() => void saveProfile()}>{saving ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Save profile</Text>}</Pressable>
          </View>

          <View style={s.panel}>
            <Text style={s.section}>Saved addresses</Text>
            <Text style={s.note}>Keep addresses here for quicker booking and delivery details.</Text>
            {addresses.length === 0 ? <Text style={s.empty}>You have not saved an address yet.</Text> : addresses.map(address => (
              <View key={address.id} style={s.addressCard}>
                <View style={s.addressTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.addressTitle}>{address.label} {address.is_default ? '· DEFAULT' : ''}</Text>
                    <Text style={s.addressCopy}>{address.recipient_name} · {address.phone}</Text>
                    <Text style={s.addressCopy}>{address.address_line}, {address.city}, {address.state}{address.postal_code ? ' ' + address.postal_code : ''}</Text>
                    {address.delivery_instructions ? <Text style={s.addressHint}>{address.delivery_instructions}</Text> : null}
                  </View>
                  <Pressable onPress={() => void deleteAddress(address.id)} accessibilityLabel="Delete saved address" style={s.delete}><Feather name="trash-2" size={15} color="#A03A32" /></Pressable>
                </View>
                {!address.is_default ? <Pressable style={s.defaultButton} onPress={() => void makeDefault(address.id)}><Text style={s.defaultText}>Set as default</Text></Pressable> : null}
              </View>
            ))}
            <Text style={s.label}>Address label</Text><TextInput value={label} onChangeText={setLabel} style={s.input} placeholder="Home, Office, etc." />
            <Text style={s.label}>Recipient name</Text><TextInput value={recipient} onChangeText={setRecipient} style={s.input} placeholder="Who should receive the service?" />
            <Text style={s.label}>Contact phone</Text><TextInput value={addressPhone} onChangeText={setAddressPhone} style={s.input} keyboardType="phone-pad" placeholder="Contact phone" />
            <Text style={s.label}>Street address</Text><TextInput value={addressLine} onChangeText={setAddressLine} style={s.input} placeholder="House number, street and area" />
            <Text style={s.label}>City</Text><TextInput value={addressCity} onChangeText={setAddressCity} style={s.input} placeholder="City" />
            <Text style={s.label}>State</Text><TextInput value={addressState} onChangeText={setAddressState} style={s.input} placeholder="State" />
            <Text style={s.label}>Postal code (optional)</Text><TextInput value={postalCode} onChangeText={setPostalCode} style={s.input} keyboardType="number-pad" placeholder="Postal code" />
            <Text style={s.label}>Delivery / access instructions (optional)</Text><TextInput value={instructions} onChangeText={setInstructions} style={[s.input, s.multiline]} multiline placeholder="Gate details, directions or access notes" />
            <Pressable style={s.button} disabled={addressSaving} onPress={() => void addAddress()}>{addressSaving ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Save new address</Text>}</Pressable>
          </View>

          <Pressable style={s.signout} onPress={() => void signOut()}><Feather name="log-out" size={16} color="#A03A32" /><Text style={s.signoutText}>Sign out</Text></Pressable>
        </>}
      </ScrollView>
      <View style={s.nav}>
        <Link href="/home" style={s.navText}>⌂ Home</Link>
        <Link href="/explore" style={s.navText}>⌕ Explore</Link>
        <Link href="/bookings" style={s.navText}>▣ Bookings</Link>
        <Text style={s.navActive}>◉ Profile</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FAF8' },
  content: { padding: 20, paddingTop: 48, paddingBottom: 30, maxWidth: 700, width: '100%', alignSelf: 'center' },
  back: { color: GREEN, fontSize: 11, fontWeight: '900', marginBottom: 22 },
  kicker: { fontSize: 9, fontWeight: '900', letterSpacing: 1.2, color: '#839188' },
  title: { fontSize: 27, fontWeight: '900', color: DARK, marginTop: 7 },
  hero: { backgroundColor: GREEN, borderRadius: 18, padding: 19, alignItems: 'center', marginTop: 17 },
  name: { fontSize: 17, fontWeight: '900', color: '#fff', marginTop: 10 },
  email: { fontSize: 10, color: '#D8E9DF', marginTop: 4 },
  accountType: { fontSize: 9, color: '#D8E9DF', fontWeight: '800', marginTop: 4 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, backgroundColor: '#FFFFFF22', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20 },
  star: { color: '#FFC85C', fontSize: 14 },
  ratingText: { color: '#fff', fontWeight: '800', fontSize: 10 },
  stats: { flexDirection: 'row', gap: 9, marginTop: 12 },
  stat: { flex: 1, backgroundColor: '#fff', borderRadius: 14, padding: 13, alignItems: 'center', borderWidth: 1, borderColor: '#E8EEE9' },
  number: { fontSize: 21, fontWeight: '900', color: GREEN },
  caption: { fontSize: 9, color: '#75847D', marginTop: 3 },
  panel: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E8EEE9', borderRadius: 15, padding: 15, marginTop: 13 },
  section: { fontSize: 14, fontWeight: '900', color: DARK, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#F0F3F1' },
  metric: { fontSize: 10, color: '#75847D', flex: 1 },
  metricValue: { fontSize: 10, fontWeight: '900', color: DARK, textAlign: 'right', maxWidth: '55%' },
  note: { fontSize: 9, lineHeight: 14, color: '#8A9991', marginTop: 10 },
  label: { fontSize: 10, fontWeight: '800', color: DARK, marginTop: 10, marginBottom: 5 },
  input: { backgroundColor: '#F8FAF8', borderWidth: 1, borderColor: '#E5ECE7', borderRadius: 10, padding: 11, fontSize: 11, color: DARK },
  multiline: { minHeight: 76, textAlignVertical: 'top' },
  button: { backgroundColor: GREEN, borderRadius: 11, padding: 13, alignItems: 'center', marginTop: 14 },
  buttonText: { fontSize: 11, fontWeight: '900', color: '#fff' },
  addressCard: { backgroundColor: '#F8FAF8', borderRadius: 11, padding: 12, marginTop: 10, borderWidth: 1, borderColor: '#E8EEE9' },
  addressTop: { flexDirection: 'row', gap: 10 },
  addressTitle: { fontSize: 10, fontWeight: '900', color: GREEN },
  addressCopy: { fontSize: 9, lineHeight: 15, color: DARK, marginTop: 4 },
  addressHint: { fontSize: 8, lineHeight: 13, color: '#75847D', marginTop: 4 },
  delete: { padding: 7, alignSelf: 'flex-start' },
  defaultButton: { alignSelf: 'flex-start', paddingVertical: 7, paddingHorizontal: 10, backgroundColor: '#EAF3ED', borderRadius: 8, marginTop: 9 },
  defaultText: { fontSize: 9, color: GREEN, fontWeight: '900' },
  empty: { color: '#75847D', fontSize: 10, marginTop: 8 },
  signout: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, padding: 15, marginTop: 10 },
  signoutText: { fontSize: 11, fontWeight: '900', color: '#A03A32' },
  nav: { height: 60, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#E8EEE9', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  navText: { fontSize: 10, color: '#809087' },
  navActive: { fontSize: 10, color: GREEN, fontWeight: '900' },
});
