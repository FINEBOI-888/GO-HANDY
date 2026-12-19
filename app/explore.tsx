import { useEffect, useMemo, useState } from 'react';
import { router, Link, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from '../src/lib/supabase';

const GREEN='#075B3B', DARK='#12372B';
type PublicProvider={id:string;full_name:string;city:string|null;state:string|null;avatar_url:string|null;business_name:string|null;provider_bio:string|null;trade_category:string|null;experience_years:number|null;average_rating:number;review_count:number};
type Service={id:string;provider_id:string;service_name:string;description:string|null;base_price_ngn:number|null;profile?:PublicProvider};
export default function ExploreScreen(){
 const params=useLocalSearchParams<{category?:string;query?:string}>();
 const [services,setServices]=useState<Service[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[query,setQuery]=useState(typeof params.query==='string'?params.query:''),[category,setCategory]=useState(typeof params.category==='string'&&['Plumbing','Electrical','Cleaning','Carpentry','AC Repair','Painting','Moving'].includes(params.category)?params.category:'All');
 const categories=['All','Plumbing','Electrical','Cleaning','Carpentry','AC Repair','Painting','Moving'];
 useEffect(()=>{let alive=true;async function load(){
  if(!supabase){setError('Marketplace connection is not configured.');setLoading(false);return;}
  const {data,error:e}=await supabase.from('provider_services').select('id,provider_id,service_name,description,base_price_ngn,is_active,created_at').eq('is_active',true).order('created_at',{ascending:false});
  if(e){if(alive){setError(e.message);setLoading(false);}return;}
  const rows=(data||[]) as Service[],ids=[...new Set(rows.map(x=>x.provider_id))];
  const {data:profiles,error:profilesError}=ids.length
    ? await supabase.rpc('get_public_provider_profiles',{p_provider_ids:ids})
    : {data:[],error:null};
  if(profilesError){if(alive){setError(profilesError.message);setLoading(false);}return;}
  const map = new Map<string, PublicProvider>();
  (profiles || []).forEach((provider: PublicProvider) => map.set(provider.id, provider));
  if (alive) {
    const merged: Service[] = rows.map(row => ({ ...row, profile: map.get(row.provider_id) }));
    setServices(merged);
    setLoading(false);
  }
 }void load();return()=>{alive=false;};},[]);
 const visible=useMemo(()=>services.filter(x=>(category==='All'||x.service_name.toLowerCase()===category.toLowerCase())&&(!query.trim()||[x.service_name,x.description||'',x.profile?.full_name||'',x.profile?.city||'',x.profile?.state||''].join(' ').toLowerCase().includes(query.trim().toLowerCase()))),[services,category,query]);
 return <View style={s.page}><View style={s.header}><Link href="/home" style={s.back}>‹ Home</Link><Text style={s.kicker}>GO HANDY · DISCOVER</Text><Text style={s.title}>{category==='All'?'Find your professional':category+' professionals'}</Text><Text style={s.sub}>Explore services published by Go Handy artisans.</Text>
  <View style={s.search}><Feather name="search" size={17} color="#819088"/><TextInput value={query} onChangeText={setQuery} placeholder="Search service, artisan or location" style={s.searchInput}/></View>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>{categories.map(x=><Pressable key={x} onPress={()=>setCategory(x)} style={[s.chip,category===x&&s.chipActive]}><Text style={[s.chipText,category===x&&s.chipTextActive]}>{x}</Text></Pressable>)}</ScrollView>
 </View><ScrollView contentContainerStyle={s.list}>
 {loading?<ActivityIndicator color={GREEN} size="large" style={{marginTop:45}}/>:error?<View style={s.empty}><Feather name="alert-circle" size={26} color="#B45309"/><Text style={s.emptyTitle}>We couldn't load Explore</Text><Text style={s.sub}>{error}</Text><Pressable style={s.retry} onPress={()=>router.replace('/explore')}><Text style={s.retryText}>Try again</Text></Pressable></View>:visible.length===0?<View style={s.empty}><Feather name="search" size={28} color="#8A9991"/><Text style={s.emptyTitle}>No active services found</Text><Text style={s.sub}>Try another search. New artisans appear here when they publish services.</Text></View>:visible.map(item=><View key={item.id} style={s.card}>
  <View style={s.avatar}>
    {item.profile?.avatar_url ? <Image source={{uri:item.profile.avatar_url}} style={s.avatarImage}/> : <Text style={s.avatarText}>{(item.profile?.full_name||'GH').split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase()}</Text>}
  </View>
  <View style={s.info}>
    <Text style={s.name}>{item.service_name}</Text>
    <Text style={s.provider}>{item.profile?.business_name || item.profile?.full_name || 'Go Handy artisan'}</Text>
    {item.profile?.business_name ? <Text style={s.description}>{item.profile.full_name}</Text> : null}
    <Text style={s.description}>{item.profile?.provider_bio || item.description || 'Local service professional.'}</Text>
    <Text style={s.location}>{[item.profile?.city,item.profile?.state].filter(Boolean).join(', ')||'Location shared after matching'}{item.profile?.experience_years != null ? ' · '+item.profile.experience_years+' yrs experience' : ''}</Text>
    <Text style={s.rating}>{item.profile?.average_rating ? '★ '+Number(item.profile.average_rating).toFixed(1)+' · '+item.profile.review_count+' reviews' : 'New verified artisan'}</Text>
  </View>
  <View style={s.priceBox}><Text style={s.price}>{item.base_price_ngn!=null?'₦'+Number(item.base_price_ngn).toLocaleString('en-NG'):'Quote'}</Text><Text style={s.priceLabel}>Starting price</Text></View>
  <Pressable style={s.book} onPress={async()=>{const {data}=await supabase?.auth.getUser()||{data:{user:null}};if(!data.user){router.push('/login');return;}router.push({pathname:'/customer',params:{category:item.service_name}});}}><Text style={s.bookText}>Request booking</Text><Feather name="arrow-right" size={14} color="#fff"/></Pressable>
 </View>)}</ScrollView><View style={s.tabs}><Link href="/home" style={s.tab}>⌂ Home</Link><Text style={s.tabActive}>⌕ Explore</Text><Link href="/login" style={s.tab}>Sign in</Link></View></View>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:'#F7FAF8'},header:{paddingHorizontal:19,paddingTop:48,paddingBottom:10},back:{color:GREEN,fontSize:11,fontWeight:'900',marginBottom:20},kicker:{fontSize:9,fontWeight:'900',letterSpacing:1.3,color:'#839188'},title:{fontSize:26,fontWeight:'900',color:DARK,marginTop:7},sub:{fontSize:11,color:'#75847D',lineHeight:17,marginTop:5},search:{height:47,backgroundColor:'#fff',borderWidth:1,borderColor:'#E5ECE7',borderRadius:13,marginTop:15,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:9},searchInput:{flex:1,fontSize:11,color:DARK},chips:{gap:7,paddingVertical:13},chip:{paddingHorizontal:12,paddingVertical:8,borderRadius:18,backgroundColor:'#fff',borderWidth:1,borderColor:'#E5ECE7'},chipActive:{backgroundColor:GREEN,borderColor:GREEN},chipText:{fontSize:9,fontWeight:'800',color:'#65756C'},chipTextActive:{color:'#fff'},list:{paddingHorizontal:16,paddingBottom:25},card:{backgroundColor:'#fff',borderRadius:15,borderWidth:1,borderColor:'#E8EEE9',padding:13,marginBottom:10,flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:10},avatar:{width:52,height:52,borderRadius:16,backgroundColor:'#EAF3ED',alignItems:'center',justifyContent:'center',overflow:'hidden'},avatarImage:{width:52,height:52,borderRadius:16},avatarText:{fontWeight:'900',color:GREEN},info:{flex:1,minWidth:140},name:{fontSize:12,fontWeight:'900',color:DARK},provider:{fontSize:10,color:GREEN,fontWeight:'800',marginTop:3},rating:{fontSize:9,color:'#A46B15',fontWeight:'800',marginTop:4},description:{fontSize:9,color:'#75847D',marginTop:4,lineHeight:14},location:{fontSize:9,color:'#8A9991',marginTop:4},priceBox:{alignItems:'flex-end'},price:{fontSize:12,fontWeight:'900',color:DARK},priceLabel:{fontSize:8,color:'#8A9991',marginTop:2},book:{width:'100%',backgroundColor:GREEN,borderRadius:10,padding:12,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:7},bookText:{fontSize:10,fontWeight:'900',color:'#fff'},empty:{alignItems:'center',padding:35,gap:9},emptyTitle:{fontSize:15,fontWeight:'900',color:DARK},retry:{backgroundColor:GREEN,borderRadius:10,paddingHorizontal:18,paddingVertical:10},retryText:{color:'#fff',fontWeight:'900',fontSize:10},tabs:{height:60,backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#E8EEE9',flexDirection:'row',alignItems:'center',justifyContent:'space-around'},tab:{fontSize:10,color:'#809087',fontWeight:'700'},tabActive:{fontSize:10,color:GREEN,fontWeight:'900'}});
