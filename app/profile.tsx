import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import CustomerTabBar from '../src/components/CustomerTabBar';
import { supabase } from '../src/lib/supabase';
const GREEN='#075B3B',DARK='#12372B';
export default function ProfileScreen(){
 const [loading,setLoading]=useState(true),[userId,setUserId]=useState(''),[role,setRole]=useState('customer'),[name,setName]=useState(''),[phone,setPhone]=useState(''),[city,setCity]=useState(''),[state,setState]=useState(''),[bio,setBio]=useState('');
 const [bookings,setBookings]=useState<any[]>([]),[ratings,setRatings]=useState<any[]>([]),[saving,setSaving]=useState(false);
 const load=useCallback(async()=>{
  if(!supabase){setLoading(false);return;}
  const {data:auth}=await supabase.auth.getUser();if(!auth.user){setLoading(false);return;}
  setUserId(auth.user.id);
  const {data:p}=await supabase.from('profiles').select('*').eq('id',auth.user.id).maybeSingle();
  if(p){setRole(p.role||'customer');setName(p.full_name||'');setPhone(p.phone||'');setCity(p.city||'');setState(p.state||'');setBio(p.professional_bio||'');}
  const field=p?.role==='provider'?'provider_id':'customer_id';
  const {data:b}=await supabase.from('bookings').select('id,status,service_category,quote_amount_ngn,created_at').eq(field,auth.user.id).order('created_at',{ascending:false}).limit(200);
  setBookings(b||[]);
  if(p?.role==='provider'){
   const {data:r}=await supabase.from('reviews').select('rating').eq('provider_id',auth.user.id);setRatings(r||[]);
  }else{
   const {data:r}=await supabase.from('customer_reviews').select('rating').eq('customer_id',auth.user.id);setRatings(r||[]);
  }
  setLoading(false);
 },[]);
 useEffect(()=>{void load();},[load]);
 async function save(){
  if(!supabase||!userId)return;setSaving(true);
  const {error}=await supabase.from('profiles').update({full_name:name.trim(),phone:phone.trim()||null,city:city.trim()||null,state:state.trim()||null,professional_bio:bio.trim()||null}).eq('id',userId);
  setSaving(false);if(error)Alert.alert('Profile not saved',error.message);else Alert.alert('Saved','Your profile has been updated.');
 }
 const completed=bookings.filter(b=>b.status==='completed');
 const spend=completed.reduce((sum,b)=>sum+Number(b.quote_amount_ngn||0),0);
 const byCategory=completed.reduce((a,b)=>{const k=b.service_category||'Other';a[k]=(a[k]||0)+1;return a;},{} as Record<string,number>);
 const favorite=Object.entries(byCategory).sort((a,b)=>b[1]-a[1])[0];
 const average=ratings.length?ratings.reduce((n,r)=>n+Number(r.rating),0)/ratings.length:null;
 if(loading)return <View style={s.loading}><ActivityIndicator color={GREEN}/></View>;
 return <View style={s.page}><ScrollView contentContainerStyle={s.content}>
  <View style={s.head}><View><Text style={s.kicker}>GO HANDY · ACCOUNT</Text><Text style={s.title}>Your profile</Text></View><Pressable onPress={async()=>{await supabase?.auth.signOut();router.replace('/login' as any);}} style={s.signout}><Feather name="log-out" size={16} color={GREEN}/><Text style={s.signoutText}>Log out</Text></Pressable></View>
  <View style={s.hero}><View style={s.avatar}><Text style={s.initial}>{(name||'G').trim().charAt(0).toUpperCase()}</Text></View><View style={{flex:1}}><Text style={s.person}>{name||'Go Handy member'}</Text><Text style={s.role}>{role==='provider'?'ARTISAN PROFILE':'CUSTOMER PROFILE'}</Text><Text style={s.rating}>{average===null?'Not rated yet':'★ '+average.toFixed(1)+' / 5'} · {ratings.length} {role==='provider'?'customer reviews':'artisan ratings'}</Text></View></View>
  <Text style={s.section}>Your activity</Text>
  <View style={s.stats}><View style={s.stat}><Text style={s.number}>{completed.length}</Text><Text style={s.statLabel}>Completed jobs</Text></View><View style={s.stat}><Text style={s.number}>{bookings.filter(b=>['requested','accepted','in_progress'].includes(b.status)).length}</Text><Text style={s.statLabel}>Active jobs</Text></View><View style={s.stat}><Text style={s.number}>{bookings.length}</Text><Text style={s.statLabel}>Total bookings</Text></View></View>
  <View style={s.insight}><Text style={s.insightLabel}>{role==='provider'?'Completed job value':'Your service spending'}</Text><Text style={s.insightValue}>₦{spend.toLocaleString('en-NG')}</Text><Text style={s.insightNote}>Calculated from quote amounts recorded for completed bookings.</Text></View>
  {role==='customer'?<View style={s.insight}><Text style={s.insightLabel}>Most-used service</Text><Text style={s.insightValueSmall}>{favorite?favorite[0]:'Not enough history yet'}</Text><Text style={s.insightNote}>{favorite?String(favorite[1])+' completed booking(s)':'Your frequently used services will appear here.'}</Text></View>:<View style={s.insight}><Text style={s.insightLabel}>Artisan performance</Text><Text style={s.insightValueSmall}>{completed.length} jobs completed</Text><Text style={s.insightNote}>Keep your experience, description and service area current so customers can assess your profile.</Text></View>}
  <Text style={s.section}>Personal information</Text>
  <View style={s.form}><Text style={s.label}>Full name</Text><TextInput style={s.input} value={name} onChangeText={setName} placeholder="Full name"/><Text style={s.label}>Phone number</Text><TextInput style={s.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Phone number"/><Text style={s.label}>City</Text><TextInput style={s.input} value={city} onChangeText={setCity} placeholder="City"/><Text style={s.label}>State</Text><TextInput style={s.input} value={state} onChangeText={setState} placeholder="State"/>{role==='provider'?<><Text style={s.label}>Professional bio</Text><TextInput style={[s.input,s.bio]} multiline value={bio} onChangeText={setBio} placeholder="Describe your experience and skills"/></>:null}<Pressable onPress={save} disabled={saving} style={s.save}>{saving?<ActivityIndicator color="#fff"/>:<Text style={s.saveText}>Save profile</Text>}</Pressable></View>
  <Pressable style={s.switchRole} onPress={()=>router.push((role==='provider'?'/home':'/provider') as any)}><Feather name="repeat" size={16} color={GREEN}/><Text style={s.switchText}>{role==='provider'?'Go to customer experience':'Open artisan workspace'}</Text><Feather name="chevron-right" size={16} color={GREEN}/></Pressable>
 </ScrollView>{role==='customer'?<CustomerTabBar/>:null}</View>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:'#F7FAF8'},content:{padding:20,paddingTop:35,paddingBottom:35,maxWidth:850,width:'100%',alignSelf:'center'},loading:{flex:1,justifyContent:'center',alignItems:'center',backgroundColor:'#F7FAF8'},head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},kicker:{fontSize:9,fontWeight:'900',letterSpacing:1.2,color:'#819187'},title:{fontSize:28,fontWeight:'900',color:DARK,marginTop:7},signout:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:'#fff',borderRadius:10,padding:10},signoutText:{fontSize:10,fontWeight:'800',color:GREEN},hero:{backgroundColor:GREEN,borderRadius:18,padding:17,marginTop:20,flexDirection:'row',alignItems:'center',gap:13},avatar:{width:56,height:56,borderRadius:18,backgroundColor:'#D9EEE1',alignItems:'center',justifyContent:'center'},initial:{fontSize:24,fontWeight:'900',color:GREEN},person:{fontSize:17,fontWeight:'900',color:'#fff'},role:{fontSize:8,fontWeight:'900',letterSpacing:1,color:'#CDE8D7',marginTop:5},rating:{fontSize:10,fontWeight:'700',color:'#fff',marginTop:8},section:{fontSize:16,fontWeight:'900',color:DARK,marginTop:22,marginBottom:11},stats:{flexDirection:'row',gap:8},stat:{flex:1,backgroundColor:'#fff',borderRadius:13,padding:13,borderWidth:1,borderColor:'#EAF0EC'},number:{fontSize:22,fontWeight:'900',color:GREEN},statLabel:{fontSize:9,color:'#78867E',marginTop:4},insight:{backgroundColor:'#fff',borderRadius:14,padding:15,marginTop:10,borderWidth:1,borderColor:'#EAF0EC'},insightLabel:{fontSize:10,fontWeight:'800',color:'#718078'},insightValue:{fontSize:25,fontWeight:'900',color:DARK,marginTop:6},insightValueSmall:{fontSize:17,fontWeight:'900',color:GREEN,marginTop:7},insightNote:{fontSize:9,lineHeight:14,color:'#87948D',marginTop:5},form:{backgroundColor:'#fff',borderRadius:15,padding:15,borderWidth:1,borderColor:'#EAF0EC'},label:{fontSize:10,fontWeight:'800',color:DARK,marginTop:9,marginBottom:6},input:{height:44,borderWidth:1,borderColor:'#E3EAE5',borderRadius:10,paddingHorizontal:11,fontSize:11,color:DARK},bio:{height:88,textAlignVertical:'top',paddingTop:11},save:{backgroundColor:GREEN,borderRadius:11,alignItems:'center',padding:13,marginTop:16},saveText:{fontSize:11,fontWeight:'900',color:'#fff'},switchRole:{flexDirection:'row',alignItems:'center',gap:9,backgroundColor:'#EAF3ED',borderRadius:13,padding:14,marginTop:15},switchText:{fontSize:11,fontWeight:'900',color:GREEN,flex:1}});
