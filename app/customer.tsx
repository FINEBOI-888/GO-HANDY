import { useEffect, useState } from 'react';
import MapView, { Marker } from 'react-native-maps';
import { Link } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from '../src/lib/supabase';

const GREEN = '#075B3B';
const CATEGORIES = ['Plumbing', 'Electrical', 'Cleaning', 'Carpentry', 'AC Repair', 'Painting', 'Moving', 'Other'];

export default function CustomerScreen() {
  const [category, setCategory] = useState('Plumbing');
  const [issue, setIssue] = useState('');
  const [address, setAddress] = useState('');
  const [services, setServices] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [bookings, setBookings] = useState<any[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [radius, setRadius] = useState(5);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted || !data.user) return;
      setUserId(data.user.id);
      loadBookings(data.user.id);
    });

    return () => { mounted = false; };
  }, []);

  async function loadBookings(id = userId) {
    if (!supabase || !id) return;
    const client = supabase;
    const { data } = await client.from('bookings')
      .select('id,provider_id,service_category,issue_description,status,created_at,accepted_at,arrived_at,assessment_ends_at,quote_amount_ngn,quote_notes,diagnosis,estimated_completion_minutes')
      .eq('customer_id', id).order('created_at', { ascending: false }).limit(10);
    const enriched = await Promise.all((data || []).map(async (booking: any) => {
      if (!booking.provider_id || !booking.accepted_at) return booking;
      const { data: tracking } = await client.rpc('get_booking_tracking', { p_booking_id: booking.id });
      return { ...booking, tracking: Array.isArray(tracking) ? tracking[0] : tracking };
    }));
    setBookings(enriched);
  }

  useEffect(() => {
    if (!supabase || !userId) return;
    const client = supabase;
    const channel = client.channel('customer-bookings-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings', filter: 'customer_id=eq.' + userId }, () => {
        loadBookings(userId);
      }).subscribe();
    return () => { client.removeChannel(channel); };
  }, [userId]);

  async function createRequest() {
    if (!supabase) { Alert.alert('Connection needed', 'Supabase is not configured.'); return; }
    if (!issue.trim() || !address.trim()) { Alert.alert('A little more detail', 'Describe the problem and enter the service address.'); return; }
    setBusy(true); setMessage('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) throw new Error('Allow location access so we can find artisans within your selected radius.');
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { data, error } = await supabase.rpc('create_booking_request', {
        p_category: category, p_issue: issue.trim(), p_address: address.trim(),
        p_latitude: position.coords.latitude, p_longitude: position.coords.longitude,
        p_radius_miles: radius
      });
      if (error) throw error;
      setIssue(''); setAddress('');
      setMessage('Your request has been sent to eligible artisans within ' + radius + ' miles. We will show it to more artisans if you expand the search.');
      await loadBookings();
    } catch (e: any) {
      Alert.alert('Could not send request', e.message || 'Please try again.');
    } finally { setBusy(false); }
  }

  async function startAssessment(id: string) {
    if (!supabase) return;
    const { error } = await supabase.rpc('start_booking_assessment', { p_booking_id: id });
    if (error) Alert.alert('Assessment not started', error.message);
    else { Alert.alert('Assessment started', 'Your free twenty-minute assessment has begun.'); await loadBookings(); }
  }

  async function approveQuote(id: string) {
    if (!supabase) return;
    const { error } = await supabase.rpc('approve_booking_quote', { p_booking_id: id });
    if (error) Alert.alert('Could not approve quote', error.message);
    else { Alert.alert('Quote approved', 'The artisan can now begin the repair.'); await loadBookings(); }
  }

  return <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <Link href="/home" style={s.back}>‹  Back to home</Link>
    <Text style={s.kicker}>GO HANDY · BOOK A PROFESSIONAL</Text>
    <Text style={s.title}>What needs fixing?</Text>
    <Text style={s.subtitle}>Describe the job. We’ll make it available to eligible artisans, starting within five miles where location data is available.</Text>
    <Text style={s.heading}>Choose a service</Text>
    <View style={s.chips}>{CATEGORIES.map(c => <Pressable key={c} onPress={() => setCategory(c)} style={[s.chip, category === c && s.chipActive]}><Text style={[s.chipText, category === c && s.chipTextActive]}>{c}</Text></Pressable>)}</View>
    <Text style={s.label}>Search radius</Text><View style={s.chips}>{[5,10,15,25].map(v => <Pressable key={v} onPress={() => setRadius(v)} style={[s.chip, radius === v && s.chipActive]}><Text style={[s.chipText, radius === v && s.chipTextActive]}>{v} miles</Text></Pressable>)}</View>
    <Text style={s.label}>Describe the problem</Text>
    <TextInput value={issue} onChangeText={setIssue} placeholder="For example: the kitchen sink pipe is leaking..." multiline style={[s.input, s.multiline]} />
    <Text style={s.label}>Service address</Text>
    <TextInput value={address} onChangeText={setAddress} placeholder="Enter the address where help is needed" style={s.input} />
    <Text style={s.hint}>Your exact address is kept private until an artisan accepts the request.</Text>
    <Pressable onPress={createRequest} disabled={busy} style={[s.button, busy && { opacity: .65 }]}>{busy ? <ActivityIndicator color="#fff"/> : <Text style={s.buttonText}>Send booking request</Text>}</Pressable>
    {!!message && <Text style={s.success}>{message}</Text>}
    <View style={s.notice}><Feather name="clock" size={16} color={GREEN}/><Text style={s.noticeText}>The first twenty-minute assessment is free. Repair work starts only after you review and approve the artisan’s quote.</Text></View>
    <Text style={s.heading}>Your requests</Text>
    {bookings.length === 0 ? <Text style={s.empty}>Your booking requests will appear here.</Text> : bookings.map(b => <View key={b.id} style={s.booking}>
      <View style={s.bookingTop}><Text style={s.serviceName}>{b.service_category || 'Service request'}</Text><Text style={s.status}>{String(b.status).replace('_',' ')}</Text></View>
      <Text style={s.issue}>{b.issue_description}</Text>
      {b.tracking?.provider_latitude != null && b.tracking?.provider_longitude != null ? <View style={s.mapWrap}>
        <MapView style={s.map} initialRegion={{latitude:Number(b.tracking.provider_latitude),longitude:Number(b.tracking.provider_longitude),latitudeDelta:0.012,longitudeDelta:0.012}}>
          <Marker coordinate={{latitude:Number(b.tracking.provider_latitude),longitude:Number(b.tracking.provider_longitude)}} title="Your assigned artisan" description="Latest shared location"/>
        </MapView>
        <Text style={s.detail}>Last location update: {b.tracking.location_updated_at ? new Date(b.tracking.location_updated_at).toLocaleTimeString() : 'Just now'}</Text>
      </View> : null}
      {b.diagnosis ? <Text style={s.detail}>Diagnosis: {b.diagnosis}</Text> : null}
      {b.quote_amount_ngn != null ? <><Text style={s.quote}>Quote: ₦{Number(b.quote_amount_ngn).toLocaleString('en-NG')}</Text><Text style={s.detail}>{b.quote_notes}</Text><Pressable style={s.approve} onPress={() => approveQuote(b.id)}><Text style={s.buttonText}>Approve quote and start work</Text></Pressable></> : null}
      {b.status === 'accepted' && b.arrived_at && !b.assessment_ends_at ? <Pressable style={s.approve} onPress={() => startAssessment(b.id)}><Text style={s.buttonText}>Confirm and start free 20-minute assessment</Text></Pressable> : null}{b.assessment_ends_at ? <Text style={s.detail}>Assessment ends: {new Date(b.assessment_ends_at).toLocaleTimeString()}</Text> : null}
    </View>)}
  </ScrollView>;
}
const s = StyleSheet.create({
 page:{flex:1,backgroundColor:'#F7FAF8'},content:{padding:22,paddingTop:55,paddingBottom:45},back:{color:GREEN,fontWeight:'800',marginBottom:28},kicker:{fontSize:9,fontWeight:'900',letterSpacing:1.4,color:'#7E9186'},title:{fontSize:29,fontWeight:'900',color:'#12372B',marginTop:9},subtitle:{fontSize:12,lineHeight:19,color:'#75847D',marginTop:8,marginBottom:20},heading:{fontSize:17,fontWeight:'900',color:'#12372B',marginTop:20,marginBottom:12},chips:{flexDirection:'row',flexWrap:'wrap',gap:8},chip:{paddingHorizontal:12,paddingVertical:9,borderRadius:20,backgroundColor:'#fff',borderWidth:1,borderColor:'#E5ECE7'},chipActive:{backgroundColor:GREEN,borderColor:GREEN},chipText:{fontSize:10,fontWeight:'800',color:'#65756C'},chipTextActive:{color:'#fff'},label:{fontSize:11,fontWeight:'900',color:'#12372B',marginTop:17,marginBottom:7},input:{backgroundColor:'#fff',borderWidth:1,borderColor:'#E5ECE7',borderRadius:12,padding:13,fontSize:12,color:'#12372B'},multiline:{height:100,textAlignVertical:'top'},hint:{fontSize:10,color:'#75847D',marginTop:7,lineHeight:15},button:{marginTop:18,backgroundColor:GREEN,borderRadius:13,padding:16,alignItems:'center'},buttonText:{color:'#fff',fontSize:12,fontWeight:'900'},success:{fontSize:11,color:GREEN,marginTop:12,lineHeight:17},notice:{marginTop:17,padding:13,backgroundColor:'#EAF3ED',borderRadius:13,flexDirection:'row',gap:9},noticeText:{flex:1,fontSize:10,lineHeight:16,color:'#52635A'},empty:{fontSize:11,color:'#75847D'},booking:{backgroundColor:'#fff',borderRadius:14,padding:14,marginBottom:10,borderWidth:1,borderColor:'#EAF0EC'},mapWrap:{marginTop:10,borderRadius:12,overflow:'hidden'},map:{height:180,width:'100%'},bookingTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},serviceName:{fontSize:12,fontWeight:'900',color:'#12372B'},status:{fontSize:9,fontWeight:'900',color:GREEN,textTransform:'capitalize'},issue:{fontSize:11,color:'#52635A',marginTop:7},detail:{fontSize:10,color:'#75847D',marginTop:6},quote:{fontSize:14,fontWeight:'900',color:GREEN,marginTop:9},approve:{backgroundColor:GREEN,borderRadius:10,padding:12,alignItems:'center',marginTop:12}
});