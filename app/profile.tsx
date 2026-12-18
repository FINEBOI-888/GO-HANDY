import { useCallback, useEffect, useState } from 'react';
import { router, Link } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../src/lib/supabase';

const GREEN='#075B3B',DARK='#12372B';
type Profile={id:string;full_name:string;phone:string|null;city:string|null;state:string|null;avatar_url:string|null;role:string};
export default function ProfileScreen(){
 const [profile,setProfile]=useState<Profile|null>(null);const [name,setName]=useState('');const [phone,setPhone]=useState('');const [city,setCity]=useState('');const [stateName,setStateName]=useState('');
 const [stats,setStats]=useState({total:0,completed:0,active:0,spent:0,avgRating:0,topCategory:'No services yet'});const [loading,setLoading]=useState(true);const [saving,setSaving]=useState(false);
 const load=useCallback(async()=>{
  if(!supabase){setLoading(false);return;}
  const {data:auth}=await supabase.auth.getUser();if(!auth.user){setLoading(false);return;}
  const [{data:p,error:pErr},{data:bookings,error:bErr},{data:ratings}]=await Promise.all([
   supabase.from('profiles').select('id,full_name,phone,city,state,avatar_url,role').eq('id',auth.user.id).maybeSingle(),
   supabase.from('bookings').select('id,status,service_category,quote_amount_ngn').eq('customer_id',auth.user.id),
   supabase.from('booking_ratings').select('rating').eq('reviewee_id',auth.user.id).eq('reviewee_role','customer')
  ]);
  if(pErr)Alert.alert('Profile unavailable',pErr.message);
  const prof=(p||null) as Profile|null;setProfile(prof);setName(prof?.full_name||'');setPhone(prof?.phone||'');setCity(prof?.city||'');setStateName(prof?.state||'');
  if(bErr){Alert.alert('Booking stats unavailable',bErr.message);}
  const list=bookings||[];const counts=new Map<string,number>();list.forEach((b:any)=>{if(b.service_category)counts.set(b.service_category,(counts.get(b.service_category)||0)+1);});
  const top=[...counts.entries()].sort((a,b)=>b[1]-a[1])[0]?.[0]||'No services yet';
  const completed=list.filter((b:any)=>b.status==='completed');
  setStats({total:list.length,completed:completed.length,active:list.filter((b:any)=>['requested','accepted','in_progress'].includes(b.status)).length,spent:completed.reduce((sum:number,b:any)=>sum+Number(b.quote_amount_ngn||0),0),avgRating:ratings?.length?ratings.reduce((sum:number,r:any)=>sum+Number(r.rating),0)/ratings.length:0,topCategory:top});
  setLoading(false);
 },[]);
 useEffect(()=>{void load();},[load]);
 async function save(){
  if(!supabase||!profile)return; if(!name.trim())return Alert.alert('Name required','Enter your full name.');
  setSaving(true);const {error}=await supabase.from('profiles').update({full_name:name.trim(),phone:phone.trim()||null,city:city.trim()||null,state:stateName.trim()||null,updated_at:new Date().toISOString()}).eq('id',profile.id);setSaving(false);
  if(error)Alert.alert('Could not update profile',error.message);else{Alert.alert('Profile updated','Your customer profile has been saved.');await load();}
 }
 async function signOut(){if(!supabase)return;const {error}=await supabase.auth.signOut();if(error)Alert.alert('Could not sign out',error.message);else router.replace('/login');}
 return <View style={s.page}><ScrollView contentContainerStyle={s.content}>
  <Link href="/home" style={s.back}>‹ Home</Link><Text style={s.kicker}>YOUR GO HANDY ACCOUNT</Text><Text style={s.title}>My profile</Text>
  {loading?<ActivityIndicator color={GREEN} style={{marginTop:35}}/>:<>
   <View style={s.hero}><View style={s.avatar}><Feather name="user" size={30} color={GREEN}/></View><Text style={s.name}>{profile?.full_name||'Go Handy customer'}</Text><Text style={s.email}>{profile?.role==='provider'?'Artisan account':'Customer account'}</Text><View style={s.rating}><Text style={s.star}>★</Text><Text style={s.ratingText}>{stats.avgRating?stats.avgRating.toFixed(1)+' customer rating':'No customer rating yet'}</Text></View></View>
   <View style={s.stats}><View style={s.stat}><Text style={s.number}>{stats.total}</Text><Text style={s.caption}>Bookings</Text></View><View style={s.stat}><Text style={s.number}>{stats.completed}</Text><Text style={s.caption}>Completed</Text></View><View style={s.stat}><Text style={s.number}>{stats.active}</Text><Text style={s.caption}>Active</Text></View></View>
   <View style={s.panel}><Text style={s.section}>Your activity</Text><View style={s.row}><Text style={s.metric}>Total spent on completed jobs</Text><Text style={s.metricValue}>₦{stats.spent.toLocaleString('en-NG')}</Text></View><View style={s.row}><Text style={s.metric}>Most-used service</Text><Text style={s.metricValue}>{stats.topCategory}</Text></View><Text style={s.note}>Figures are calculated from your completed bookings and recorded artisan ratings.</Text></View>
   <View style={s.panel}><Text style={s.section}>Personal details</Text><Text style={s.label}>Full name</Text><TextInput value={name} onChangeText={setName} style={s.input} placeholder="Your full name"/><Text style={s.label}>Phone number</Text><TextInput value={phone} onChangeText={setPhone} style={s.input} keyboardType="phone-pad" placeholder="Phone number"/><Text style={s.label}>City</Text><TextInput value={city} onChangeText={setCity} style={s.input} placeholder="City"/><Text style={s.label}>State</Text><TextInput value={stateName} onChangeText={setStateName} style={s.input} placeholder="State"/><Pressable style={s.button} disabled={saving} onPress={save}>{saving?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>Save profile</Text>}</Pressable></View>
   {profile?.role==='provider'?<Pressable style={s.linkPanel} onPress={()=>router.push('/provider')}><Text style={s.linkText}>Open artisan workspace</Text><Feather name="arrow-right" color={GREEN}/></Pressable>:null}
   <Pressable style={s.signout} onPress={signOut}><Feather name="log-out" size={16} color="#A03A32"/><Text style={s.signoutText}>Sign out</Text></Pressable>
  </>}
 </ScrollView><View style={s.nav}><Link href="/home" style={s.navText}>⌂ Home</Link><Link href="/explore" style={s.navText}>⌕ Explore</Link><Link href="/bookings" style={s.navText}>▣ Bookings</Link><Text style={s.navActive}>◉ Profile</Text></View></View>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:'#F7FAF8'},content:{padding:20,paddingTop:48,paddingBottom:30,maxWidth:700,width:'100%',alignSelf:'center'},back:{color:GREEN,fontSize:11,fontWeight:'900',marginBottom:22},kicker:{fontSize:9,fontWeight:'900',letterSpacing:1.2,color:'#839188'},title:{fontSize:27,fontWeight:'900',color:DARK,marginTop:7},hero:{backgroundColor:GREEN,borderRadius:18,padding:19,alignItems:'center',marginTop:17},avatar:{width:62,height:62,borderRadius:22,backgroundColor:'#fff',alignItems:'center',justifyContent:'center'},name:{fontSize:17,fontWeight:'900',color:'#fff',marginTop:10},email:{fontSize:10,color:'#D8E9DF',marginTop:4},rating:{flexDirection:'row',alignItems:'center',gap:6,marginTop:10,backgroundColor:'#FFFFFF22',paddingHorizontal:12,paddingVertical:7,borderRadius:20},star:{color:'#FFC85C',fontSize:14},ratingText:{color:'#fff',fontWeight:'800',fontSize:10},stats:{flexDirection:'row',gap:9,marginTop:12},stat:{flex:1,backgroundColor:'#fff',borderRadius:14,padding:13,alignItems:'center',borderWidth:1,borderColor:'#E8EEE9'},number:{fontSize:21,fontWeight:'900',color:GREEN},caption:{fontSize:9,color:'#75847D',marginTop:3},panel:{backgroundColor:'#fff',borderWidth:1,borderColor:'#E8EEE9',borderRadius:15,padding:15,marginTop:13},section:{fontSize:14,fontWeight:'900',color:DARK,marginBottom:12},row:{flexDirection:'row',justifyContent:'space-between',gap:12,paddingVertical:9,borderBottomWidth:1,borderBottomColor:'#F0F3F1'},metric:{fontSize:10,color:'#75847D',flex:1},metricValue:{fontSize:10,fontWeight:'900',color:DARK,textAlign:'right',maxWidth:'55%'},note:{fontSize:9,lineHeight:14,color:'#8A9991',marginTop:10},label:{fontSize:10,fontWeight:'800',color:DARK,marginTop:10,marginBottom:5},input:{backgroundColor:'#F8FAF8',borderWidth:1,borderColor:'#E5ECE7',borderRadius:10,padding:11,fontSize:11,color:DARK},button:{backgroundColor:GREEN,borderRadius:11,padding:13,alignItems:'center',marginTop:14},buttonText:{fontSize:11,fontWeight:'900',color:'#fff'},linkPanel:{backgroundColor:'#EAF3ED',padding:14,borderRadius:12,marginTop:12,flexDirection:'row',justifyContent:'space-between'},linkText:{fontSize:11,fontWeight:'900',color:GREEN},signout:{alignSelf:'center',flexDirection:'row',alignItems:'center',gap:8,padding:15,marginTop:10},signoutText:{fontSize:11,fontWeight:'900',color:'#A03A32'},nav:{height:60,backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#E8EEE9',flexDirection:'row',alignItems:'center',justifyContent:'space-around'},navText:{fontSize:10,color:'#809087'},navActive:{fontSize:10,color:GREEN,fontWeight:'900'}});
