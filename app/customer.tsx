import React, { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { router, Link } from 'expo-router';
import * as Location from 'expo-location';
import { ActivityIndicator, Alert, Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../src/lib/supabase';

const GREEN = '#075B3B';
const DARK = '#12372B';
const categories = ['Plumbing', 'Electrical', 'Cleaning', 'Carpentry', 'AC Repair', 'Painting', 'Moving', 'Other'];
type SavedAddress = { id: string; label: string; recipient_name: string; phone: string; address_line: string; city: string; state: string; is_default: boolean };
function MatchingRadar() {
  const pulse = React.useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 1450, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1.65] });
  const opacity = pulse.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.38, 0.24, 0] });
  return <View style={s.radarWrap} accessibilityLabel="Searching for an available professional">
    <Animated.View style={[s.radarRing, { transform: [{ scale }], opacity }]} />
    <View style={s.radarCore}><Feather name="search" size={25} color={GREEN} /></View>
  </View>;
}

function MatchStep({ label, active, complete }: { label: string; active?: boolean; complete?: boolean }) {
  return <View style={s.stepRow}>
    <View style={[s.stepDot, complete && s.stepDotComplete, active && s.stepDotActive]}>
      {complete ? <Feather name="check" size={10} color="#fff" /> : null}
    </View>
    <Text style={[s.stepLabel, active && s.stepLabelActive]}>{label}</Text>
    {active ? <Text style={s.stepLive}>LIVE</Text> : null}
  </View>;
}


export default function CustomerBookingScreen() {
  const { category: initialCategory } = useLocalSearchParams<{ category?: string }>();
  const [category, setCategory] = useState('Plumbing');
  useEffect(() => {
    if (typeof initialCategory === 'string' && categories.includes(initialCategory)) setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    let active = true;
    async function loadSavedAddresses() {
      if (!supabase) return;
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data, error } = await supabase
        .from('customer_addresses')
        .select('id,label,recipient_name,phone,address_line,city,state,is_default')
        .eq('user_id', auth.user.id)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) {
        console.warn('Could not load saved addresses', error.message);
        return;
      }
      if (!active) return;
      const rows = (data || []) as SavedAddress[];
      setSavedAddresses(rows);
      const preferred = rows.find(item => item.is_default) || rows[0];
      if (preferred) {
        setSelectedAddressId(preferred.id);
        setAddress(`${preferred.address_line}, ${preferred.city}, ${preferred.state}`);
      }
    }
    void loadSavedAddresses();
    return () => { active = false; };
  }, []);

  const chooseSavedAddress = (saved: SavedAddress) => {
    setSelectedAddressId(saved.id);
    setAddress(`${saved.address_line}, ${saved.city}, ${saved.state}`);
  };

  const [issue, setIssue] = useState('');
  const [address, setAddress] = useState('');
  const [preferredTime, setPreferredTime] = useState('As soon as possible');
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [radius, setRadius] = useState(5);
  const [busy, setBusy] = useState(false);
  const [matchingBookingId, setMatchingBookingId] = useState<string | null>(null);
  const [matchingStatus, setMatchingStatus] = useState('requested');

  useEffect(() => {
    if (!supabase || !matchingBookingId) return;
    let active = true;
    const refresh = async () => {
      const { data, error } = await supabase!.from('bookings').select('status').eq('id', matchingBookingId).maybeSingle();
      if (!active || error || !data) return;
      setMatchingStatus(data.status);
    };
    void refresh();
    const channel = supabase.channel(`booking-match-${matchingBookingId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bookings', filter: `id=eq.${matchingBookingId}` }, () => { void refresh(); })
      .subscribe();
    return () => { active = false; void supabase?.removeChannel(channel); };
  }, [matchingBookingId]);

  async function submit() {
    if (!supabase) return Alert.alert('Connection unavailable', 'Please check the app connection and try again.');
    if (!issue.trim() || !address.trim()) return Alert.alert('More details needed', 'Describe the job and enter the service address.');
    setBusy(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) throw new Error('Allow location access so we can find nearby artisans.');
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const result = await supabase.rpc('create_booking_request', {
        p_category: category,
        p_issue: issue.trim(),
        p_address: address.trim(),
        p_latitude: position.coords.latitude,
        p_longitude: position.coords.longitude,
        p_radius_miles: radius,
        p_preferred_time: preferredTime.trim() || 'As soon as possible',
      });
      if (result.error) throw result.error;
      const bookingId = result.data as string;
      if (!bookingId) throw new Error('The request was sent but no booking reference was returned.');
      setMatchingStatus('requested');
      setMatchingBookingId(bookingId);
    } catch (error) {
      Alert.alert('Could not send request', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return <View style={s.page}>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Link href="/home" style={s.back}>‹  Home</Link>
      <Text style={s.kicker}>GO HANDY · BOOK A PROFESSIONAL</Text>
      <Text style={s.title}>What needs fixing?</Text>
      <Text style={s.subtitle}>Tell us what you need. We’ll look for eligible artisans near your service location.</Text>
      <Text style={s.heading}>Choose a service</Text>
      <View style={s.chips}>{categories.map(item => <Pressable key={item} onPress={() => setCategory(item)} style={[s.chip, category === item && s.chipActive]}><Text style={[s.chipText, category === item && s.chipTextActive]}>{item}</Text></Pressable>)}</View>
      <Text style={s.label}>Search radius</Text>
      <View style={s.chips}>{[5, 10, 15, 25].map(value => <Pressable key={value} onPress={() => setRadius(value)} style={[s.chip, radius === value && s.chipActive]}><Text style={[s.chipText, radius === value && s.chipTextActive]}>{value} miles</Text></Pressable>)}</View>
      <Text style={s.label}>Describe the problem</Text>
      <TextInput value={issue} onChangeText={setIssue} placeholder="For example: the kitchen sink pipe is leaking..." multiline style={[s.input, s.multiline]} />
      <Text style={s.label}>Service address</Text>
      {savedAddresses.length > 0 ? <>
        <Text style={s.hint}>Choose a saved address or enter a different service location.</Text>
        <View style={s.savedAddressList}>
          {savedAddresses.map(saved => <Pressable
            key={saved.id}
            onPress={() => chooseSavedAddress(saved)}
            style={[s.savedAddress, selectedAddressId === saved.id && s.savedAddressActive]}
          >
            <Text style={[s.savedAddressLabel, selectedAddressId === saved.id && s.savedAddressLabelActive]}>{saved.label}{saved.is_default ? ' · DEFAULT' : ''}</Text>
            <Text style={s.savedAddressText}>{saved.address_line}, {saved.city}, {saved.state}</Text>
          </Pressable>)}
        </View>
      </> : null}
      <TextInput value={address} onChangeText={value => { setAddress(value); setSelectedAddressId(null); }} placeholder="Enter the address where help is needed" style={s.input} />
      <Text style={s.hint}>Your exact address is kept private until an artisan accepts the request.</Text>
      <Text style={s.label}>When do you need help?</Text>
      <View style={s.chips}>
        {['As soon as possible', 'Today · afternoon', 'Tomorrow · morning', 'Tomorrow · afternoon'].map(value => <Pressable key={value} onPress={() => setPreferredTime(value)} style={[s.chip, preferredTime === value && s.chipActive]}><Text style={[s.chipText, preferredTime === value && s.chipTextActive]}>{value}</Text></Pressable>)}
      </View>
      <Text style={s.hint}>Confirm the exact appointment with the artisan after they accept.</Text>
      <Pressable onPress={submit} disabled={busy} style={[s.button, busy && { opacity: 0.65 }]}>
        {busy ? <ActivityIndicator color="#fff" /> : <><Feather name="search" size={16} color="#fff"/><Text style={s.buttonText}>Find available professionals</Text></>}
      </Pressable>
      <View style={s.notice}><Feather name="shield" size={17} color={GREEN}/><Text style={s.noticeText}>The first twenty-minute assessment is free. Repair work starts only after you review and approve the artisan’s quotation. Final pricing is confirmed after assessment.</Text></View>
    </ScrollView>
    <View style={s.tabs}>
      <Link href="/home" style={s.tab}>⌂  Home</Link>
      <Link href="/explore" style={s.tab}>⌕  Explore</Link>
      <Link href="/bookings" style={s.tab}>▣  Bookings</Link>
      <Link href="/profile" style={s.tab}>◉  Profile</Link>
    </View>
    <Modal visible={!!matchingBookingId} transparent animationType="fade" onRequestClose={() => setMatchingBookingId(null)}>
      <View style={s.matchBackdrop}>
        <View style={s.matchCard}>
          {matchingStatus === 'requested' ? <MatchingRadar /> : <View style={s.matchIcon}><Feather name={matchingStatus === 'accepted' ? 'check-circle' : matchingStatus === 'disputed' ? 'alert-circle' : 'clipboard'} size={27} color={GREEN}/></View>}
          <Text style={s.matchKicker}>GO HANDY · LIVE BOOKING</Text>
          <Text style={s.matchTitle}>
            {matchingStatus === 'requested' ? 'Finding your professional' :
             matchingStatus === 'accepted' ? 'You’re matched!' :
             matchingStatus === 'in_progress' ? 'Your service is underway' :
             matchingStatus === 'completed' ? 'Job completed' :
             matchingStatus === 'cancelled' ? 'Request cancelled' :
             matchingStatus === 'disputed' ? 'Support is here to help' :
             'Your booking has been updated'}
          </Text>
          <Text style={s.matchCopy}>
            {matchingStatus === 'requested'
              ? `Your request is live. We’re checking eligible professionals within ${radius} miles. We’ll update this screen as soon as someone accepts.`
              : matchingStatus === 'accepted'
                ? 'An artisan has accepted your request. Open your bookings to see the assignment and next steps.'
                : matchingStatus === 'in_progress'
                  ? 'Your artisan has started the job after quotation approval. Follow progress in your booking.'
                  : matchingStatus === 'completed'
                    ? 'The job is marked complete. Open your bookings to review the details and rate your experience.'
                    : matchingStatus === 'disputed'
                      ? 'Your booking needs attention. Open it to contact Go Handy support.'
                      : 'You can review the latest request details and status in your bookings.'}
          </Text>
          {matchingStatus === 'requested' ? <View style={s.matchSteps}>
            <MatchStep label="Request received" complete />
            <MatchStep label="Searching nearby professionals" active />
            <MatchStep label="Professional accepts" />
          </View> : null}
          <View style={s.matchMeta}>
            <Text style={s.matchMetaText}>PREFERRED TIME</Text>
            <Text style={s.matchMetaAddress}>{preferredTime}</Text>
            <Text style={s.matchMetaText}>BOOKING REFERENCE</Text>
            <Text style={s.matchMetaAddress}>{matchingBookingId}</Text>
            <Text style={[s.matchMetaText,{marginTop:10}]}>STATUS: {matchingStatus.replaceAll('_',' ').toUpperCase()}</Text>
          </View>
          <Pressable style={s.matchPrimary} onPress={() => { setMatchingBookingId(null); router.push('/bookings'); }}>
            <Text style={s.matchPrimaryText}>View my bookings</Text>
            <Feather name="arrow-right" size={15} color="#fff"/>
          </Pressable>
          <Pressable style={s.matchSecondary} onPress={() => setMatchingBookingId(null)}>
            <Text style={s.matchSecondaryText}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  </View>;
}

const s = StyleSheet.create({
  page:{flex:1,backgroundColor:'#F7FAF8'},content:{padding:22,paddingTop:50,paddingBottom:36,maxWidth:680,width:'100%',alignSelf:'center'},
  back:{color:GREEN,fontWeight:'800',marginBottom:24},kicker:{fontSize:9,fontWeight:'900',letterSpacing:1.4,color:'#7E9186'},
  title:{fontSize:29,fontWeight:'900',color:DARK,marginTop:9},subtitle:{fontSize:12,lineHeight:19,color:'#75847D',marginTop:8,marginBottom:14},
  heading:{fontSize:16,fontWeight:'900',color:DARK,marginTop:17,marginBottom:11},chips:{flexDirection:'row',flexWrap:'wrap',gap:8},
  chip:{paddingHorizontal:13,paddingVertical:10,borderRadius:20,backgroundColor:'#fff',borderWidth:1,borderColor:'#E5ECE7'},
  chipActive:{backgroundColor:GREEN,borderColor:GREEN},chipText:{fontSize:10,fontWeight:'800',color:'#65756C'},chipTextActive:{color:'#fff'},
  label:{fontSize:11,fontWeight:'900',color:DARK,marginTop:18,marginBottom:7},
  input:{backgroundColor:'#fff',borderWidth:1,borderColor:'#E5ECE7',borderRadius:12,padding:14,fontSize:12,color:DARK},
  multiline:{height:110,textAlignVertical:'top'},hint:{fontSize:10,color:'#75847D',marginTop:7,lineHeight:15},
  savedAddressList:{gap:7,marginBottom:8},savedAddress:{backgroundColor:'#fff',borderWidth:1,borderColor:'#E5ECE7',borderRadius:11,padding:11},savedAddressActive:{borderColor:GREEN,backgroundColor:'#EAF3ED'},savedAddressLabel:{fontSize:9,fontWeight:'900',color:DARK},savedAddressLabelActive:{color:GREEN},savedAddressText:{fontSize:9,color:'#75847D',marginTop:4},
  button:{marginTop:20,backgroundColor:GREEN,borderRadius:13,padding:16,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:9},
  buttonText:{color:'#fff',fontSize:12,fontWeight:'900'},notice:{marginTop:18,padding:14,backgroundColor:'#EAF3ED',borderRadius:13,flexDirection:'row',gap:10,alignItems:'flex-start'},
  noticeText:{flex:1,fontSize:10,lineHeight:16,color:'#52635A'},tabs:{height:60,backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#E8EEE9',flexDirection:'row',alignItems:'center',justifyContent:'space-around'},
  tab:{fontSize:10,color:GREEN,fontWeight:'800'},
  matchBackdrop:{flex:1,backgroundColor:'rgba(10,28,20,0.62)',justifyContent:'center',alignItems:'center',padding:20},
  matchCard:{width:'100%',maxWidth:430,backgroundColor:'#fff',borderRadius:22,padding:24,alignItems:'center'},
  matchIcon:{width:62,height:62,borderRadius:31,backgroundColor:'#EAF3ED',alignItems:'center',justifyContent:'center'},
  radarWrap:{width:82,height:82,alignItems:'center',justifyContent:'center',marginTop:2,marginBottom:2},
  radarRing:{position:'absolute',width:58,height:58,borderRadius:29,borderWidth:2,borderColor:'#55A879',backgroundColor:'#DDF0E4'},
  radarCore:{width:58,height:58,borderRadius:29,backgroundColor:'#EAF3ED',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#CDE5D5'},
  matchSteps:{width:'100%',backgroundColor:'#F5F8F6',borderRadius:14,padding:14,marginTop:18,gap:13},
  stepRow:{flexDirection:'row',alignItems:'center',gap:10},
  stepDot:{width:17,height:17,borderRadius:9,borderWidth:1.5,borderColor:'#C9D6CE',alignItems:'center',justifyContent:'center',backgroundColor:'#fff'},
  stepDotComplete:{backgroundColor:GREEN,borderColor:GREEN},
  stepDotActive:{borderColor:GREEN,borderWidth:4},
  stepLabel:{fontSize:10,color:'#849189',fontWeight:'700',flex:1},
  stepLabelActive:{color:DARK,fontWeight:'900'},
  stepLive:{fontSize:8,fontWeight:'900',letterSpacing:0.8,color:GREEN},
  matchKicker:{fontSize:9,fontWeight:'900',letterSpacing:1.3,color:'#819187',marginTop:17},
  matchTitle:{fontSize:22,lineHeight:28,fontWeight:'900',color:DARK,textAlign:'center',marginTop:8},
  matchSpinner:{marginTop:20,marginBottom:4},
  matchCopy:{fontSize:12,lineHeight:19,color:'#718078',textAlign:'center',marginTop:13},
  matchMeta:{width:'100%',backgroundColor:'#F4F8F5',borderRadius:13,padding:13,marginTop:19},
  matchMetaText:{fontSize:10,fontWeight:'900',color:GREEN},
  matchMetaAddress:{fontSize:10,lineHeight:15,color:'#68776F',marginTop:5},
  matchPrimary:{width:'100%',backgroundColor:GREEN,borderRadius:12,padding:14,marginTop:17,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9},
  matchPrimaryText:{fontSize:11,fontWeight:'900',color:'#fff'},
  matchSecondary:{padding:13,marginTop:5},
  matchSecondaryText:{fontSize:10,fontWeight:'800',color:'#A34D45'}
});
