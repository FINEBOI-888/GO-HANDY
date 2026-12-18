import { useCallback, useEffect, useState } from 'react';
import { Link } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Alert, ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from '../src/lib/supabase';

const GREEN = '#075B3B';
export default function ProviderScreen() {
  const [jobs,setJobs] = useState<any[]>([]);
  const [busy,setBusy] = useState<string|null>(null);
  const [diagnosis,setDiagnosis] = useState<Record<string,string>>({});
  const [amount,setAmount] = useState<Record<string,string>>({});
  const [notes,setNotes] = useState<Record<string,string>>({});
  const [minutes,setMinutes] = useState<Record<string,string>>({});
  const [services,setServices] = useState<any[]>([]);
  const [serviceName,setServiceName] = useState('Plumbing');
  const [serviceDescription,setServiceDescription] = useState('');
  const [basePrice,setBasePrice] = useState('');
  const [userId,setUserId] = useState<string|null>(null);

  const load = useCallback(async () => {
    if (!supabase) return;
    const {data:auth} = await supabase.auth.getUser();
    if (!auth.user) return;
    setUserId(auth.user.id);
    const {data:serviceData} = await supabase.from('provider_services').select('*').eq('provider_id',auth.user.id);
    setServices(serviceData || []);
    const {data:jobData,error} = await supabase.from('bookings')
      .select('id,service_category,issue_description,status,created_at,accepted_at,arrived_at,assessment_ends_at,quote_approved_at')
      .eq('status','requested').is('provider_id',null).order('created_at',{ascending:false});
    if (error) console.warn('Could not load artisan requests',error.message);
    setJobs(jobData || []);
  },[]);

  useEffect(() => { load(); },[load]);

  async function addService() {
    if (!supabase || !userId) return;
    const {error} = await supabase.from('provider_services').insert({
      provider_id:userId,service_name:serviceName,description:serviceDescription.trim(),
      base_price_ngn:basePrice ? Number(basePrice) : null,is_active:true
    });
    if (error) Alert.alert('Could not save service',error.message);
    else { setServiceDescription(''); setBasePrice(''); await load(); }
  }

  async function accept(id:string) {
    if (!supabase) return;
    setBusy(id);
    const {error} = await supabase.rpc('accept_booking',{p_booking_id:id});
    if (error) Alert.alert('Request not accepted',error.message);
    else { Alert.alert('Job accepted','You are now the assigned artisan. Contact and tracking access are enabled for this booking.'); await load(); }
    setBusy(null);
  }

  async function arrive(id:string) {
    if (!supabase) return;
    const {error} = await supabase.rpc('confirm_booking_arrival',{p_booking_id:id});
    if (error) Alert.alert('Could not confirm arrival',error.message);
    else { Alert.alert('Arrival confirmed','Ask the customer to confirm and start the free twenty-minute assessment.'); await load(); }
  }

  async function submitQuote(id:string) {
    if (!supabase) return;
    const price = Number(amount[id]);
    const duration = Number(minutes[id]);
    if (!diagnosis[id]?.trim() || !Number.isFinite(price) || price < 0 || !Number.isInteger(duration) || duration <= 0) {
      Alert.alert('Complete the quote','Enter the diagnosis, a valid amount and estimated completion minutes.');
      return;
    }
    const {error} = await supabase.rpc('submit_booking_quote',{
      p_booking_id:id,p_diagnosis:diagnosis[id].trim(),p_quote_amount_ngn:price,
      p_quote_notes:notes[id] || '',p_estimated_completion_minutes:duration
    });
    if (error) Alert.alert('Could not submit quote',error.message);
    else { Alert.alert('Quote submitted','The customer can review and approve the quote in their bookings.'); await load(); }
  }

  return <ScrollView style={s.page} contentContainerStyle={s.content}>
    <Link href="/home" style={s.back}>‹  Back to home</Link>
    <Text style={s.kicker}>GO HANDY · ARTISAN WORKSPACE</Text>
    <Text style={s.title}>Your jobs. Your business.</Text>
    <Text style={s.subtitle}>Set up the services you offer, receive matching requests and manage accepted jobs.</Text>
    <View style={s.panel}>
      <Text style={s.heading}>Your services</Text>
      <View style={s.chips}>{['Plumbing','Electrical','Cleaning','Carpentry','AC Repair','Painting','Moving','Other'].map(x=><Pressable key={x} onPress={()=>setServiceName(x)} style={[s.chip,serviceName===x&&s.chipActive]}><Text style={[s.chipText,serviceName===x&&s.chipTextActive]}>{x}</Text></Pressable>)}</View>
      <TextInput value={serviceDescription} onChangeText={setServiceDescription} placeholder="Describe your experience and services" style={s.input}/>
      <TextInput value={basePrice} onChangeText={setBasePrice} placeholder="Indicative base price in NGN (optional)" keyboardType="numeric" style={s.input}/>
      <Pressable style={s.button} onPress={addService}><Text style={s.buttonText}>Add service</Text></Pressable>
      {services.map(x=><Text key={x.id} style={s.serviceLine}>✓ {x.service_name} {x.is_active?'· Active':'· Inactive'}</Text>)}
    </View>
    <View style={s.headRow}><Text style={s.heading}>Available job requests</Text><Pressable onPress={load}><Feather name="refresh-cw" size={16} color={GREEN}/></Pressable></View>
    {jobs.length===0 ? <Text style={s.empty}>No matching requests are available right now. Add your services and refresh later.</Text> : jobs.map(job=><View key={job.id} style={s.job}>
      <View style={s.headRow}><Text style={s.jobTitle}>{job.service_category}</Text><Text style={s.status}>New request</Text></View>
      <Text style={s.copy}>{job.issue_description}</Text>
      <Text style={s.hint}>The exact customer address remains private until you accept the job.</Text>
      <Pressable style={s.button} disabled={busy===job.id} onPress={()=>accept(job.id)}>{busy===job.id?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>Accept job</Text>}</Pressable>
    </View>)}
    <Text style={s.heading}>Accepted jobs</Text>
    <Text style={s.empty}>Accepted jobs will appear here after the booking feed is refreshed. Use the customer booking screen to follow assessment and quote approval.</Text>
  </ScrollView>;
}
const s=StyleSheet.create({
 page:{flex:1,backgroundColor:'#F7FAF8'},content:{padding:22,paddingTop:55,paddingBottom:45},back:{color:GREEN,fontWeight:'800',marginBottom:28},kicker:{fontSize:9,fontWeight:'900',letterSpacing:1.4,color:'#7E9186'},title:{fontSize:29,fontWeight:'900',color:'#12372B',marginTop:9},subtitle:{fontSize:12,lineHeight:19,color:'#75847D',marginTop:8,marginBottom:20},panel:{backgroundColor:'#fff',borderRadius:15,padding:14,borderWidth:1,borderColor:'#EAF0EC'},heading:{fontSize:16,fontWeight:'900',color:'#12372B',marginBottom:12},chips:{flexDirection:'row',flexWrap:'wrap',gap:7,marginBottom:12},chip:{paddingHorizontal:10,paddingVertical:8,borderRadius:18,backgroundColor:'#F5F8F6'},chipActive:{backgroundColor:GREEN},chipText:{fontSize:9,fontWeight:'800',color:'#52635A'},chipTextActive:{color:'#fff'},input:{backgroundColor:'#F8FAF8',borderWidth:1,borderColor:'#E5ECE7',borderRadius:10,padding:12,fontSize:11,color:'#12372B',marginTop:8},button:{backgroundColor:GREEN,borderRadius:11,padding:13,alignItems:'center',marginTop:11},buttonText:{fontSize:11,fontWeight:'900',color:'#fff'},serviceLine:{fontSize:10,color:GREEN,marginTop:9},headRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:20},job:{backgroundColor:'#fff',borderRadius:14,padding:14,marginBottom:10,borderWidth:1,borderColor:'#EAF0EC'},jobTitle:{fontSize:13,fontWeight:'900',color:'#12372B'},status:{fontSize:9,fontWeight:'900',color:GREEN},copy:{fontSize:11,lineHeight:17,color:'#52635A',marginTop:8},hint:{fontSize:9,lineHeight:14,color:'#75847D',marginTop:8},empty:{fontSize:11,lineHeight:17,color:'#75847D',marginBottom:8}
});