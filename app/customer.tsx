import { useEffect, useState } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import CustomerTabBar from '../src/components/CustomerTabBar';
import { supabase } from '../src/lib/supabase';

const GREEN='#075B3B',DARK='#12372B';
const CATEGORIES=['Plumbing','Electrical','Cleaning','Carpentry','AC Repair','Painting','Moving','Other'];
export default function CustomerScreen(){
 const params=useLocalSearchParams<{category?:string}>();
 const [category,setCategory]=useState(CATEGORIES.includes(params.category||'')?params.category!:'Plumbing');
 const [issue,setIssue]=useState(''),[address,setAddress]=useState(''),[radius,setRadius]=useState(5),[busy,setBusy]=useState(false);
 useEffect(()=>{if(params.category&&CATEGORIES.includes(params.category))setCategory(params.category);},[params.category]);
 async function createRequest(){
  if(!supabase){Alert.alert('Connection needed','Please sign in again to request a professional.');return;}
  if(!issue.trim()||!address.trim()){Alert.alert('A little more detail','Describe the problem and enter the service address.');return;}
  setBusy(true);
  try{
   const permission=await Location.requestForegroundPermissionsAsync();
   if(!permission.granted)throw new Error('Allow location access so we can match nearby artisans.');
   const position=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced});
   const {data,error}=await supabase.rpc('create_booking_request',{p_category:category,p_issue:issue.trim(),p_address:address.trim(),p_latitude:position.coords.latitude,p_longitude:position.coords.longitude,p_radius_miles:radius});
   if(error)throw error;
   if(!data)throw new Error('The request was not created. Please try again.');
   router.replace({pathname:'/booking/[id]',params:{id:data}} as any);
  }catch(e:any){Alert.alert('Could not send request',e?.message||'Please try again.');}
  finally{setBusy(false);}
 }
 return <View style={s.page}><ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
  <Pressable onPress={()=>router.back()} style={s.back}><Feather name="arrow-left" size={17} color={GREEN}/><Text style={s.backText}>Back</Text></Pressable>
  <Text style={s.kicker}>GO HANDY · BOOK A PROFESSIONAL</Text><Text style={s.title}>What do you need help with?</Text><Text style={s.sub}>Tell us what needs doing. We'll send your request to eligible artisans nearby.</Text>
  <View style={s.hero}><View style={s.heroIcon}><MaterialCommunityIcons name="home-search" size={27} color={GREEN}/></View><View style={{flex:1}}><Text style={s.heroTitle}>A professional, right when you need one.</Text><Text style={s.heroCopy}>You review the artisan's quote before repair work begins.</Text></View></View>
  <Text style={s.heading}>1. Choose a service</Text><View style={s.categories}>{CATEGORIES.map(c=><Pressable key={c} onPress={()=>setCategory(c)} style={[s.chip,category===c&&s.chipOn]}><Text style={[s.chipText,category===c&&s.chipTextOn]}>{c}</Text></Pressable>)}</View>
  <Text style={s.heading}>2. Describe the job</Text><TextInput value={issue} onChangeText={setIssue} placeholder="What has happened? Include useful details…" placeholderTextColor="#98A49D" multiline style={[s.input,s.multiline]}/>
  <Text style={s.heading}>3. Where do you need help?</Text><TextInput value={address} onChangeText={setAddress} placeholder="Enter the full service address" placeholderTextColor="#98A49D" style={s.input}/><Text style={s.hint}>Your exact address stays private until an artisan accepts.</Text>
  <Text style={s.heading}>4. Search distance</Text><View style={s.radius}>{[5,10,15,25].map(v=><Pressable key={v} onPress={()=>setRadius(v)} style={[s.radiusChip,radius===v&&s.radiusOn]}><Text style={[s.radiusText,radius===v&&s.radiusTextOn]}>{(v*1.609).toFixed(0)} km</Text></Pressable>)}</View>
  <Pressable disabled={busy} onPress={createRequest} style={[s.button,busy&&{opacity:.65}]}>{busy?<ActivityIndicator color="#fff"/>:<><Text style={s.buttonText}>Find a professional</Text><Feather name="arrow-right" size={17} color="#fff"/></>}</Pressable>
  <View style={s.notice}><Feather name="shield-check" size={17} color={GREEN}/><Text style={s.noticeText}>A free 20-minute assessment is available after your artisan arrives. Repair work starts only after you approve the quote.</Text></View>
 </ScrollView><CustomerTabBar/></View>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:'#F7FAF8'},content:{padding:21,paddingTop:31,paddingBottom:35,maxWidth:760,width:'100%',alignSelf:'center'},back:{flexDirection:'row',alignItems:'center',gap:7,marginBottom:19},backText:{fontSize:11,fontWeight:'800',color:GREEN},kicker:{fontSize:9,fontWeight:'900',letterSpacing:1.25,color:'#819187'},title:{fontSize:27,fontWeight:'900',color:DARK,marginTop:8},sub:{fontSize:11,lineHeight:17,color:'#75847D',marginTop:6},hero:{backgroundColor:'#EAF3ED',borderRadius:15,padding:14,flexDirection:'row',alignItems:'center',gap:12,marginTop:19},heroIcon:{height:47,width:47,borderRadius:14,backgroundColor:'#fff',alignItems:'center',justifyContent:'center'},heroTitle:{fontSize:12,fontWeight:'900',color:DARK},heroCopy:{fontSize:9,lineHeight:14,color:'#68776E',marginTop:5},heading:{fontSize:14,fontWeight:'900',color:DARK,marginTop:22,marginBottom:10},categories:{flexDirection:'row',flexWrap:'wrap',gap:8},chip:{paddingHorizontal:13,paddingVertical:10,borderRadius:20,borderWidth:1,borderColor:'#E2EAE4',backgroundColor:'#fff'},chipOn:{backgroundColor:GREEN,borderColor:GREEN},chipText:{fontSize:10,fontWeight:'800',color:'#66756C'},chipTextOn:{color:'#fff'},input:{borderWidth:1,borderColor:'#E3EAE5',backgroundColor:'#fff,borderRadius:12,padding:13,fontSize:11,color:DARK},multiline:{height:105,textAlignVertical:'top'},hint:{fontSize:9,color:'#819087',marginTop:6},radius:{flexDirection:'row',gap:8},radiusChip:{flex:1,padding:11,borderRadius:10,borderWidth:1,borderColor:'#E3EAE5',backgroundColor:'#fff',alignItems:'center'},radiusOn:{backgroundColor:GREEN,borderColor:GREEN},radiusText:{fontSize:10,fontWeight:'800',color:'#66756C'},radiusTextOn:{color:'#fff'},button:{backgroundColor:GREEN,borderRadius:13,padding:16,marginTop:24,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9},buttonText:{fontSize:12,fontWeight:'900',color:'#fff'},notice:{backgroundColor:'#EAF3ED',borderRadius:12,padding:13,flexDirection:'row',gap:9,marginTop:15},noticeText:{flex:1,fontSize:9,lineHeight:15,color:'#52635A'}});
