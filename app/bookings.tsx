import { useCallback, useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import CustomerTabBar from '../src/components/CustomerTabBar';
import { supabase } from '../src/lib/supabase';
const GREEN='#075B3B',DARK='#12372B';
const FILTERS=['Active','Upcoming','Completed','Cancelled'] as const;
type Filter=typeof FILTERS[number];
const ACTIVE=['requested','accepted','in_progress'];
const label=(v:string)=>v.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
export default function BookingsScreen(){
 const [rows,setRows]=useState<any[]>([]),[tab,setTab]=useState<Filter>('Active'),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const load=useCallback(async()=>{
  if(!supabase){setError('Please sign in to see your bookings.');setLoading(false);return;}
  const {data:user}=await supabase.auth.getUser();if(!user.user){setLoading(false);return;}
  const {data,error:err}=await supabase.from('bookings').select('id,service_category,issue_description,status,created_at,scheduled_at,accepted_at,quote_amount_ngn,profiles!bookings_provider_id_fkey(id,full_name,avatar_url,city,state)').eq('customer_id',user.user.id).order('created_at',{ascending:false}).limit(100);
  if(err)setError(err.message);else{setError('');setRows(data||[]);}setLoading(false);
 },[]);
 useEffect(()=>{void load();const timer=setInterval(()=>{void load();},8000);return()=>clearInterval(timer);},[load]);
 const filtered=useMemo(()=>rows.filter(b=>tab==='Active'?ACTIVE.includes(b.status):tab==='Upcoming'?!!b.scheduled_at&&new Date(b.scheduled_at)>new Date()&&ACTIVE.includes(b.status):tab==='Completed'?b.status==='completed':['cancelled','declined','disputed'].includes(b.status)),[rows,tab]);
 const counts={Active:rows.filter(b=>ACTIVE.includes(b.status)).length,Upcoming:rows.filter(b=>!!b.scheduled_at&&new Date(b.scheduled_at)>new Date()&&ACTIVE.includes(b.status)).length,Completed:rows.filter(b=>b.status==='completed').length,Cancelled:rows.filter(b=>['cancelled','declined','disputed'].includes(b.status)).length};
 return <View style={s.page}><ScrollView contentContainerStyle={s.content}>
  <Text style={s.kicker}>GO HANDY · YOUR ACTIVITY</Text><Text style={s.title}>My bookings</Text><Text style={s.sub}>Follow current jobs and revisit your service history.</Text>
  <View style={s.tabs}>{FILTERS.map(f=><Pressable key={f} onPress={()=>setTab(f)} style={[s.tab,tab===f&&s.tabOn]}><Text style={[s.tabText,tab===f&&s.tabTextOn]}>{f} ({counts[f]})</Text></Pressable>)}</View>
  {loading?<ActivityIndicator color={GREEN} style={{marginTop:40}}/>:error?<View style={s.empty}><Feather name="alert-circle" size={25} color="#B45309"/><Text style={s.emptyText}>{error}</Text><Pressable onPress={()=>void load()} style={s.retry}><Text style={s.retryText}>Retry</Text></Pressable></View>:filtered.length===0?<View style={s.empty}><Feather name={tab==='Active'?'map-pin':'calendar'} size={28} color="#8B9991"/><Text style={s.emptyTitle}>{tab==='Active'?'No active bookings':'Nothing here yet'}</Text><Text style={s.emptyText}>{tab==='Active'?'Your accepted and matching bookings will appear here.':'Bookings in this section will appear here when available.'}</Text>{tab==='Active'?<Pressable style={s.primary} onPress={()=>router.push('/explore' as any)}><Text style={s.primaryText}>Explore services</Text></Pressable>:null}</View>:filtered.map(b=><Pressable key={b.id} onPress={()=>router.push({pathname:'/booking/[id]',params:{id:b.id}} as any)} style={s.card}>
   <View style={s.row}><Text style={s.trade}>{b.service_category||'Home service'}</Text><Text style={[s.status,ACTIVE.includes(b.status)&&s.live]}>{label(b.status)}</Text></View>
   <Text style={s.issue} numberOfLines={2}>{b.issue_description||'Service request'}</Text><Text style={s.artisan}>{b.profiles?.full_name?'Artisan · '+b.profiles.full_name:'Waiting for an artisan'}</Text>
   <View style={s.rowBottom}><Text style={s.date}>{new Date(b.created_at).toLocaleDateString('en-NG',{day:'numeric',month:'short',year:'numeric'})}</Text>{b.quote_amount_ngn!=null?<Text style={s.amount}>₦{Number(b.quote_amount_ngn).toLocaleString('en-NG')}</Text>:null}<Feather name="chevron-right" size={18} color={GREEN}/></View>
  </Pressable>)}
 </ScrollView><CustomerTabBar/></View>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:'#F7FAF8'},content:{padding:20,paddingTop:36,paddingBottom:30,maxWidth:850,width:'100%',alignSelf:'center'},kicker:{fontSize:9,fontWeight:'900',letterSpacing:1.2,color:'#819187'},title:{fontSize:28,fontWeight:'900',color:DARK,marginTop:8},sub:{fontSize:11,color:'#75847D',marginTop:5,marginBottom:20},tabs:{flexDirection:'row',backgroundColor:'#EAF0EC',borderRadius:13,padding:4,gap:3,marginBottom:16},tab:{flex:1,paddingVertical:10,borderRadius:10,alignItems:'center'},tabOn:{backgroundColor:'#fff'},tabText:{fontSize:9,fontWeight:'800',color:'#78867E'},tabTextOn:{color:GREEN},card:{backgroundColor:'#fff',borderRadius:15,borderWidth:1,borderColor:'#E8EEE9',padding:14,marginBottom:10},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},trade:{fontSize:13,fontWeight:'900',color:DARK},status:{fontSize:9,fontWeight:'800',color:'#75847D',backgroundColor:'#F0F3F1',paddingHorizontal:8,paddingVertical:5,borderRadius:8,textTransform:'capitalize'},live:{color:GREEN,backgroundColor:'#EAF3ED'},issue:{fontSize:10,color:'#65746B',marginTop:8,lineHeight:15},artisan:{fontSize:10,color:GREEN,fontWeight:'700',marginTop:7},rowBottom:{flexDirection:'row',alignItems:'center',gap:12,marginTop:13},date:{fontSize:9,color:'#87948D',flex:1},amount:{fontSize:11,fontWeight:'900',color:DARK},empty:{backgroundColor:'#fff',borderRadius:16,alignItems:'center',padding:35,marginTop:12},emptyTitle:{fontSize:14,fontWeight:'900',color:DARK,marginTop:10},emptyText:{fontSize:10,color:'#75847D',textAlign:'center',lineHeight:16,marginTop:7},primary:{backgroundColor:GREEN,borderRadius:10,paddingHorizontal:18,paddingVertical:11,marginTop:17},primaryText:{color:'#fff',fontSize:10,fontWeight:'900'},retry:{backgroundColor:GREEN,borderRadius:10,paddingHorizontal:18,paddingVertical:10,marginTop:15},retryText:{color:'#fff',fontSize:10,fontWeight:'900'}});
