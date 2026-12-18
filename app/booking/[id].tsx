import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import TrackingMap from '../../src/components/TrackingMap';
import { supabase } from '../../src/lib/supabase';
const GREEN='#075B3B',DARK='#12372B';
export default function BookingTrackingScreen(){
 const {id}=useLocalSearchParams<{id:string}>();
 const [booking,setBooking]=useState<any>(null),[artisan,setArtisan]=useState<any>(null),[tracking,setTracking]=useState<any>(null);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[radius,setRadius]=useState(5),[lastUpdated,setLastUpdated]=useState<Date|null>(null);
 const load=useCallback(async()=>{
  if(!supabase||!id)return;
  const {data,error}=await supabase.from('bookings').select('id,customer_id,provider_id,service_category,issue_description,status,created_at,accepted_at,arrived_at,assessment_started_at,assessment_ends_at,quote_amount_ngn,quote_notes,diagnosis,estimated_completion_minutes,quote_approved_at,match_radius_miles').eq('id',id).maybeSingle();
  if(error){setLoading(false);return;}
  if(data){
   setBooking(data);setRadius(Number(data.match_radius_miles||5));
   if(data.provider_id){
    const {data:p}=await supabase.from('profiles').select('id,full_name,avatar_url,city,state,phone,professional_bio,experience_years').eq('id',data.provider_id).maybeSingle();setArtisan(p);
    const {data:t}=await supabase.rpc('get_booking_tracking',{p_booking_id:id});setTracking(Array.isArray(t)?t[0]:t);
   }
  }
  setLastUpdated(new Date());setLoading(false);
 },[id]);
 useEffect(()=>{void load();const timer=setInterval(()=>{void load();},5000);return()=>clearInterval(timer);},[load]);
 async function runAction(action:string){
  if(!supabase||!id)return;setBusy(true);
  const {error}=await supabase.rpc(action,{p_booking_id:id});setBusy(false);
  if(error)Alert.alert('Could not update booking',error.message);else await load();
 }
 async function expand(){
  if(!supabase||!id)return;setBusy(true);
  const {data,error}=await supabase.rpc('expand_booking_radius',{p_booking_id:id});setBusy(false);
  if(error)Alert.alert('Search not expanded',error.message);else{setRadius(Number(data));await load();}
 }
 function cancel(){
  Alert.alert('Cancel this request?','This will withdraw your request while no artisan has accepted it.',[
   {text:'Keep request',style:'cancel'},
   {text:'Cancel request',style:'destructive',onPress:async()=>{if(!supabase||!id)return;setBusy(true);const {error}=await supabase.rpc('cancel_booking_request',{p_booking_id:id});setBusy(false);if(error)Alert.alert('Could not cancel',error.message);else await load();}}
  ]);
 }
 if(loading)return <View style={s.loading}><ActivityIndicator color={GREEN}/><Text style={s.loadingText}>Loading your booking…</Text></View>;
 if(!booking)return <View style={s.loading}><Text style={s.title}>Booking not found</Text><Pressable onPress={()=>router.replace('/bookings' as any)}><Text style={s.link}>Back to bookings</Text></Pressable></View>;
 const status=booking.status;
 const steps=[
  {label:'Finding an artisan',done:!!booking.provider_id||status!=='requested'},
  {label:'Artisan accepted',done:!!booking.accepted_at},
  {label:'Artisan arrived',done:!!booking.arrived_at},
  {label:'Free assessment',done:!!booking.assessment_started_at},
  {label:'Work in progress',done:status==='in_progress'||status==='completed'},
  {label:'Service completed',done:status==='completed'}
 ];
 const activeIndex=steps.findIndex(x=>!x.done);
 const trackingReady=tracking?.provider_latitude!=null&&tracking?.provider_longitude!=null;
 return <View style={s.page}><ScrollView contentContainerStyle={s.content}>
  <Pressable onPress={()=>router.replace('/bookings' as any)} style={s.back}><Feather name="arrow-left" size={17} color={GREEN}/><Text style={s.backText}>My bookings</Text></Pressable>
  <Text style={s.kicker}>GO HANDY · LIVE BOOKING</Text><Text style={s.title}>{booking.service_category}</Text><Text style={s.issue}>{booking.issue_description}</Text>
  <View style={s.matchCard}>
   <View style={s.pulse}><Feather name={status==='requested'?'search':status==='completed'?'check-circle':'activity'} size={25} color={GREEN}/></View>
   <Text style={s.matchTitle}>{status==='requested'?'Finding your professional':status==='completed'?'Service completed':status==='cancelled'?'Booking cancelled':status==='in_progress'?'Your service is in progress':booking.arrived_at?'Your artisan has arrived':'Your artisan is on the way'}</Text>
   <Text style={s.matchCopy}>{status==='requested'?'We are notifying eligible artisans nearby. This screen refreshes automatically as your booking changes.':status==='completed'?'Thank you for choosing Go Handy. Your service has been marked complete.':'Follow the booking milestones below. Location appears here when your artisan shares it.'}</Text>
   {status==='requested'?<><View style={s.searchLine}><View style={s.searchLineFill}/></View><Text style={s.radius}>Search area · {(radius*1.609).toFixed(1)} km</Text><Pressable disabled={busy||radius>=50} onPress={expand} style={s.secondary}>{busy?<ActivityIndicator color={GREEN}/>:<Text style={s.secondaryText}>Expand search area</Text>}</Pressable><Pressable disabled={busy} onPress={cancel} style={s.cancel}><Text style={s.cancelText}>Cancel request</Text></Pressable></>:null}
   {lastUpdated?<Text style={s.updated}>Updated {lastUpdated.toLocaleTimeString('en-NG')}</Text>:null}
  </View>
  <Text style={s.section}>Booking progress</Text>
  {steps.map((step,index)=><View key={step.label} style={s.step}><View style={[s.dot,step.done&&s.dotOn]}>{step.done?<Feather name="check" size={12} color="#fff"/>:null}</View><View style={{flex:1}}><Text style={[s.stepTitle,step.done&&s.stepTitleOn]}>{step.label}</Text>{index===1&&booking.accepted_at?<Text style={s.stepMeta}>{new Date(booking.accepted_at).toLocaleString('en-NG')}</Text>:null}{index===2&&booking.arrived_at?<Text style={s.stepMeta}>{new Date(booking.arrived_at).toLocaleString('en-NG')}</Text>:null}{index===3&&booking.assessment_ends_at?<Text style={s.stepMeta}>Assessment ends {new Date(booking.assessment_ends_at).toLocaleTimeString('en-NG')}</Text>:null}{index===activeIndex&&!step.done?<Text style={s.stepMeta}>In progress</Text>:null}</View></View>)}
  {artisan?<View style={s.artisan}><View style={s.avatar}><Feather name="user" size={24} color={GREEN}/></View><View style={{flex:1}}><Text style={s.artisanName}>{artisan.full_name||'Your artisan'}</Text><Text style={s.artisanMeta}>{[artisan.city,artisan.state].filter(Boolean).join(', ')||'Go Handy professional'}</Text>{artisan.professional_bio?<Text style={s.artisanMeta}>{artisan.professional_bio}</Text>:null}</View>{artisan.phone?<Pressable onPress={()=>Alert.alert('Artisan contact',artisan.phone)} style={s.call}><Feather name="phone" size={17} color={GREEN}/></Pressable>:null}</View>:null}
  {trackingReady?<View style={{marginTop:16}}><Text style={s.section}>Artisan location</Text><TrackingMap latitude={Number(tracking.provider_latitude)} longitude={Number(tracking.provider_longitude)}/><Text style={s.stepMeta}>Last shared {tracking.location_updated_at?new Date(tracking.location_updated_at).toLocaleTimeString('en-NG'):'recently'}</Text></View>:null}
  {booking.diagnosis?<View style={s.quote}><Text style={s.section}>Assessment & quote</Text><Text style={s.issue}>{booking.diagnosis}</Text><Text style={s.quoteAmount}>₦{Number(booking.quote_amount_ngn||0).toLocaleString('en-NG')}</Text><Text style={s.stepMeta}>{booking.quote_notes}</Text>{booking.estimated_completion_minutes?<Text style={s.stepMeta}>Estimated work time: {booking.estimated_completion_minutes} minutes</Text>:null}{status==='accepted'&&booking.arrived_at&&!booking.assessment_started_at?<Pressable onPress={()=>runAction('start_booking_assessment')} disabled={busy} style={s.primary}>{busy?<ActivityIndicator color="#fff"/>:<Text style={s.primaryText}>Start free 20-minute assessment</Text>}</Pressable>:null}{booking.quote_amount_ngn!=null&&!booking.quote_approved_at?<Pressable onPress={()=>runAction('approve_booking_quote')} disabled={busy} style={s.primary}>{busy?<ActivityIndicator color="#fff"/>:<Text style={s.primaryText}>Approve quote and start work</Text>}</Pressable>:null}{booking.quote_approved_at?<Text style={s.approved}>Quote approved · Work authorized</Text>:null}</View>:booking.arrived_at&&!booking.assessment_started_at?<Pressable onPress={()=>runAction('start_booking_assessment')} disabled={busy} style={s.primary}>{busy?<ActivityIndicator color="#fff"/>:<Text style={s.primaryText}>Confirm arrival & start free assessment</Text>}</Pressable>:null}
  <Text style={s.footer}>Your exact service address is shared only with the artisan assigned to this booking.</Text>
 </ScrollView></View>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:'#F7FAF8'},content:{padding:20,paddingTop:35,paddingBottom:40,maxWidth:760,width:'100%',alignSelf:'center'},loading:{flex:1,justifyContent:'center',alignItems:'center',backgroundColor:'#F7FAF8',gap:12},loadingText:{fontSize:11,color:'#75847D'},back:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:20},backText:{fontSize:11,fontWeight:'800',color:GREEN},kicker:{fontSize:9,fontWeight:'900',letterSpacing:1.2,color:'#819187'},title:{fontSize:27,fontWeight:'900',color:DARK,marginTop:7},issue:{fontSize:11,lineHeight:17,color:'#65746B',marginTop:8},matchCard:{backgroundColor:'#fff',borderRadius:19,padding:18,alignItems:'center',marginTop:20,borderWidth:1,borderColor:'#E8EEE9'},pulse:{width:58,height:58,borderRadius:29,backgroundColor:'#EAF3ED',alignItems:'center',justifyContent:'center'},matchTitle:{fontSize:17,fontWeight:'900',color:DARK,marginTop:13,textAlign:'center'},matchCopy:{fontSize:10,lineHeight:16,color:'#75847D',marginTop:7,textAlign:'center'},searchLine:{height:6,width:'100%',backgroundColor:'#E8EEE9',borderRadius:9,marginTop:18,overflow:'hidden'},searchLineFill:{width:'65%',height:6,backgroundColor:GREEN,borderRadius:9},radius:{fontSize:9,fontWeight:'800',color:GREEN,marginTop:9},secondary:{padding:12,borderWidth:1,borderColor:GREEN,borderRadius:10,marginTop:14,width:'100%',alignItems:'center'},secondaryText:{fontSize:10,fontWeight:'900',color:GREEN},cancel:{padding:10,marginTop:3},cancelText:{fontSize:10,fontWeight:'800',color:'#B45309'},updated:{fontSize:8,color:'#96A19A',marginTop:10},section:{fontSize:15,fontWeight:'900',color:DARK,marginTop:21,marginBottom:12},step:{flexDirection:'row',alignItems:'flex-start',gap:12,minHeight:51},dot:{width:23,height:23,borderRadius:12,borderWidth:1.5,borderColor:'#C7D2CB',alignItems:'center',justifyContent:'center',backgroundColor:'#fff'},dotOn:{backgroundColor:GREEN,borderColor:GREEN},stepTitle:{fontSize:11,fontWeight:'800',color:'#859188'},stepTitleOn:{color:DARK},stepMeta:{fontSize:9,color:'#87948D',marginTop:4},artisan:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#fff',borderRadius:14,padding:14,marginTop:12,borderWidth:1,borderColor:'#E8EEE9'},avatar:{width:45,height:45,borderRadius:15,backgroundColor:'#EAF3ED',alignItems:'center',justifyContent:'center'},artisanName:{fontSize:12,fontWeight:'900',color:DARK},artisanMeta:{fontSize:9,color:'#75847D',marginTop:4},call:{width:38,height:38,borderRadius:12,backgroundColor:'#EAF3ED',alignItems:'center',justifyContent:'center'},quote:{backgroundColor:'#fff',borderRadius:15,padding:15,marginTop:18,borderWidth:1,borderColor:'#E8EEE9'},quoteAmount:{fontSize:24,fontWeight:'900',color:GREEN,marginTop:6},primary:{backgroundColor:GREEN,borderRadius:11,padding:14,alignItems:'center',marginTop:15},primaryText:{fontSize:10,fontWeight:'900',color:'#fff'},approved:{fontSize:10,fontWeight:'900',color:GREEN,marginTop:12},footer:{fontSize:9,color:'#859188',lineHeight:14,marginTop:20},link:{color:GREEN,fontWeight:'800'}});
