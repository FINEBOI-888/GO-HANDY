import { useCallback, useEffect, useState } from 'react';
import { Link, router, type Href } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../src/lib/supabase';

const GREEN = '#075B3B';
const DARK = '#15372B';

type Metrics = { pendingApplications:number; approvedArtisans:number; totalBookings:number; openRequests:number; queuedTasks:number; completedTasks:number };
const emptyMetrics:Metrics={pendingApplications:0,approvedArtisans:0,totalBookings:0,openRequests:0,queuedTasks:0,completedTasks:0};

function AdminLink({ href, icon, title, detail }: { href: '/office' | '/admin-provider-review' | '/home' | '/marketplace' | '/bookings'; icon: keyof typeof Feather.glyphMap; title: string; detail: string }) {
  return <Link href={href as Href} style={s.link}>
    <View style={s.icon}><Feather name={icon} size={20} color={GREEN}/></View>
    <View style={s.copy}><Text style={s.linkTitle}>{title}</Text><Text style={s.detail}>{detail}</Text></View>
    <Feather name="chevron-right" size={18} color="#84948B"/>
  </Link>;
}

export default function AdminDashboard() {
  const [metrics,setMetrics]=useState<Metrics>(emptyMetrics);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const load=useCallback(async()=>{
    if(!supabase){setError('Supabase is not configured in this build.');setLoading(false);return;}
    const {data:auth,error:authError}=await supabase.auth.getUser();
    if(authError||!auth.user){router.replace('/login');return;}
    const {data:profile,error:profileError}=await supabase.from('profiles').select('role').eq('id',auth.user.id).maybeSingle();
    if(profileError||profile?.role!=='admin'){router.replace('/home');return;}
    const [pending,approved,bookings,requests,queued,completed]=await Promise.all([
      supabase.from('provider_applications').select('id',{count:'exact',head:true}).eq('status','pending_review'),
      supabase.from('profiles').select('id',{count:'exact',head:true}).eq('role','provider').eq('provider_status','approved'),
      supabase.from('bookings').select('id',{count:'exact',head:true}),
      supabase.from('bookings').select('id',{count:'exact',head:true}).eq('status','requested'),
      supabase.from('ai_agent_tasks').select('id',{count:'exact',head:true}).eq('status','queued'),
      supabase.from('ai_agent_tasks').select('id',{count:'exact',head:true}).eq('status','completed'),
    ]);
    const failed=[pending,approved,bookings,requests,queued,completed].some(x=>x.error);
    setMetrics({pendingApplications:pending.count||0,approvedArtisans:approved.count||0,totalBookings:bookings.count||0,openRequests:requests.count||0,queuedTasks:queued.count||0,completedTasks:completed.count||0});
    setError(failed?'Some live totals could not be loaded. Check the relevant table permissions.':'');
    setLoading(false);
  },[]);
  useEffect(()=>{void load();},[load]);

  const stats=[
    {value:metrics.pendingApplications,label:'PENDING ARTISANS'},
    {value:metrics.approvedArtisans,label:'APPROVED ARTISANS'},
    {value:metrics.totalBookings,label:'TOTAL BOOKINGS'},
    {value:metrics.openRequests,label:'OPEN REQUESTS'},
  ];
  return <ScrollView style={s.page} contentContainerStyle={s.content}>
    <Text style={s.kicker}>GO HANDY · CONTROL CENTER</Text>
    <Text style={s.title}>Admin Dashboard</Text>
    <Text style={s.subtitle}>Your live operations overview and control center.</Text>
    <View style={s.hero}>
      <Text style={s.heroLabel}>ADMINISTRATOR WORKSPACE</Text>
      <Text style={s.heroTitle}>Welcome to Go Handy Operations</Text>
      <Text style={s.heroText}>Your AI staff report through Alex Morgan. You remain in control of sensitive marketplace decisions.</Text>
    </View>
    <View style={s.statsHeader}><Text style={s.section}>Live marketplace overview</Text><Pressable onPress={()=>{setLoading(true);void load();}}><Feather name="refresh-cw" color={GREEN} size={17}/></Pressable></View>
    {loading?<ActivityIndicator color={GREEN} style={{marginVertical:18}}/>:<View style={s.stats}>{stats.map(item=><View key={item.label} style={s.stat}><Text style={s.statValue}>{item.value}</Text><Text style={s.statLabel}>{item.label}</Text></View>)}</View>}
    {error?<Text style={s.error}>{error}</Text>:null}
    <View style={s.aiSummary}><View style={s.aiIcon}><Feather name="cpu" size={18} color={GREEN}/></View><View style={s.aiCopy}><Text style={s.aiTitle}>AI Staff Office</Text><Text style={s.aiText}>{metrics.queuedTasks} queued · {metrics.completedTasks} completed reports</Text></View><Link href="/office" style={s.aiAction}>Open office</Link></View>
    <Text style={s.section}>Operations</Text>
    <AdminLink href="/office" icon="users" title="AI Staff Office" detail="Assign work to Alex Morgan and the specialist agents; review real task records."/>
    <AdminLink href="/admin-provider-review" icon="user-check" title="Artisan application review" detail="Review verification documents and approve provider applications."/>
    <AdminLink href="/marketplace" icon="shopping-bag" title="Marketplace" detail="Open the Go Handy shopping marketplace."/>
    <AdminLink href="/bookings" icon="calendar" title="Booking workspace" detail="Review the customer booking experience."/>
    <AdminLink href="/home" icon="smartphone" title="Open customer app" detail="Return to the public Go Handy experience."/>
    <Text style={s.footer}>Payments, refunds, account enforcement, and sensitive booking changes remain subject to human authorization.</Text>
  </ScrollView>;
}

const s=StyleSheet.create({
 page:{flex:1,backgroundColor:'#F4F7F5'},content:{padding:20,paddingTop:58,paddingBottom:40,maxWidth:850,width:'100%',alignSelf:'center'},
 kicker:{fontSize:9,fontWeight:'900',letterSpacing:1.5,color:'#84948B'},title:{fontSize:30,fontWeight:'900',color:DARK,marginTop:8},subtitle:{fontSize:12,lineHeight:18,color:'#738178',marginTop:7},
 hero:{backgroundColor:DARK,borderRadius:18,padding:20,marginTop:24},heroLabel:{fontSize:9,fontWeight:'900',letterSpacing:1.2,color:'#A8CBB6'},heroTitle:{fontSize:20,fontWeight:'900',color:'#fff',marginTop:9},heroText:{fontSize:11,lineHeight:17,color:'#D3E2D9',marginTop:7},
 statsHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:25,marginBottom:10},section:{fontSize:16,fontWeight:'900',color:DARK},stats:{flexDirection:'row',flexWrap:'wrap',gap:8},stat:{width:'48%',flexGrow:1,backgroundColor:'#fff',borderRadius:13,padding:13,borderWidth:1,borderColor:'#E5ECE7'},statValue:{fontSize:23,fontWeight:'900',color:GREEN},statLabel:{fontSize:8,fontWeight:'900',color:'#7A8981',marginTop:4},error:{fontSize:10,lineHeight:15,color:'#A34D45',marginTop:8},
 aiSummary:{backgroundColor:'#EAF3ED',borderRadius:14,padding:13,marginTop:16,flexDirection:'row',alignItems:'center',gap:10},aiIcon:{width:38,height:38,borderRadius:11,backgroundColor:'#fff',alignItems:'center',justifyContent:'center'},aiCopy:{flex:1},aiTitle:{fontSize:11,fontWeight:'900',color:DARK},aiText:{fontSize:9,color:'#64756B',marginTop:3},aiAction:{fontSize:9,fontWeight:'900',color:GREEN},
 link:{backgroundColor:'#fff',borderRadius:14,padding:14,marginBottom:9,flexDirection:'row',alignItems:'center',gap:12,borderWidth:1,borderColor:'#E5ECE7'},icon:{width:42,height:42,borderRadius:12,backgroundColor:'#EAF3ED',alignItems:'center',justifyContent:'center'},copy:{flex:1},linkTitle:{fontSize:12,fontWeight:'900',color:DARK},detail:{fontSize:10,lineHeight:15,color:'#7A8981',marginTop:4},footer:{fontSize:9,lineHeight:15,color:'#7A8981',textAlign:'center',marginTop:25}
});
