import { useCallback, useEffect, useState } from 'react';
import { Link } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../src/lib/supabase';

const GREEN = '#075B3B';
const DARK = '#15372B';
const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
const team = [
  ['Alex Morgan','Chief AI Orchestrator','orchestrator'],['Todd Walker','Product Strategist','product_manager'],
  ['Sophie Carter','Customer Experience','customer_assistant'],['Ethan Brooks','Artisan Matching','provider_matching'],
  ['Jacob Turner','Booking Coordinator','booking'],['Emma Clarke','Customer Support','customer_support'],
  ['Amelia Foster','Artisan Onboarding','provider_onboarding'],['Grace Mitchell','Trust and Safety','trust_safety'],
  ['Jason Reed','Marketplace Intelligence','admin_intelligence'],['Charlotte Hayes','Quality Assurance','quality_assurance'],['Olivia Bennett','Marketing & Growth Director','marketing_growth'],['Daniel Okafor','Sales & Partnerships','sales_partnerships'],
] as const;
type Task = { id:string; title:string; description:string; agent_name:string; priority:string; status:string; created_at:string; last_error?:string|null };
type Report = { id:string; display_name:string; title:string; status:string; summary:string; next_step:string; reported_at:string };
export default function OfficeScreen() {
  const [tasks,setTasks]=useState<Task[]>([]);
  const [reports,setReports]=useState<Report[]>([]);
  const [title,setTitle]=useState('');
  const [description,setDescription]=useState('');
  const [agent,setAgent]=useState<string>('orchestrator');
  const [priority,setPriority]=useState('normal');
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [notice,setNotice]=useState('Connecting to the secure operations API…');
  const [isAdmin,setIsAdmin]=useState(false);

  const api = useCallback(async (path:string, init:RequestInit={}) => {
    if(!supabase) throw new Error('Supabase is not configured in this app build.');
    if(!API_URL) throw new Error('Set EXPO_PUBLIC_API_URL to the deployed Go Handy API address.');
    const {data,error}=await supabase.auth.getSession();
    if(error || !data.session) throw new Error('Please sign in again.');
    const response=await fetch(API_URL+path,{...init,headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token,...init.headers}});
    const body=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(body.error||'The operations API request failed.');
    return body;
  },[]);

  const load=useCallback(async()=>{
    try {
      const [taskData,reportData]=await Promise.all([api('/admin/agent-tasks'),api('/admin/agent-reports')]);
      setTasks(taskData.tasks||[]);setReports(reportData.reports||[]);setIsAdmin(true);setNotice('Secure admin connection active. Activity below comes from saved backend records.');
    } catch(e) {setIsAdmin(false);setNotice(e instanceof Error?e.message:'Could not connect to the operations API.');}
    finally{setLoading(false);}
  },[api]);
  useEffect(()=>{void load();},[load]);

  async function createTask(){
    if(!title.trim()||!description.trim()) return Alert.alert('Task details required','Enter a title and a clear task description.');
    setBusy(true);
    try{await api('/admin/agent-tasks',{method:'POST',body:JSON.stringify({title:title.trim(),description:description.trim(),agent_name:agent,priority})});setTitle('');setDescription('');await load();}
    catch(e){Alert.alert('Could not assign task',e instanceof Error?e.message:'Try again.');}
    finally{setBusy(false);}
  }
  async function runTask(id:string){
    setBusy(true);
    try{await api('/admin/agent-tasks/'+id+'/run',{method:'POST'});await load();}
    catch(e){Alert.alert('Agent task did not run',e instanceof Error?e.message:'Try again.');await load();}
    finally{setBusy(false);}
  }

  const counts={queued:tasks.filter(t=>t.status==='queued').length,running:tasks.filter(t=>t.status==='in_progress').length,completed:tasks.filter(t=>t.status==='completed').length,approval:tasks.filter(t=>t.status==='needs_human_approval').length};
  return <View style={s.page}><ScrollView contentContainerStyle={s.content}>
    <View style={s.hero}><Link href="/admin" style={s.back}>‹ Admin dashboard</Link><Text style={s.kicker}>GO HANDY · OPERATIONS</Text><Text style={s.title}>AI Staff Office</Text><Text style={s.subtitle}>Your team workspace, reporting to you through Alex Morgan.</Text>
      <View style={s.lead}><View style={s.leadIcon}><Feather name="compass" size={22} color="#fff"/></View><View><Text style={s.leadName}>Alex Morgan</Text><Text style={s.leadRole}>Chief AI Orchestrator · Team lead</Text></View></View>
    </View>
    <View style={s.notice}><Feather name="shield" color={GREEN} size={16}/><Text style={s.noticeText}>{notice}</Text></View>
    {isAdmin?<View style={s.stats}><View style={s.stat}><Text style={s.statValue}>{counts.queued}</Text><Text style={s.statLabel}>QUEUED</Text></View><View style={s.stat}><Text style={s.statValue}>{counts.running}</Text><Text style={s.statLabel}>IN PROGRESS</Text></View><View style={s.stat}><Text style={s.statValue}>{counts.completed}</Text><Text style={s.statLabel}>COMPLETED</Text></View><View style={s.stat}><Text style={s.statValue}>{counts.approval}</Text><Text style={s.statLabel}>NEEDS APPROVAL</Text></View></View>:null}
    <Text style={s.section}>Your AI team</Text>
    {team.map(([name,role,key])=><View key={key} style={s.agent}><View style={s.avatar}><Text style={s.initials}>{name.split(' ').map(x=>x[0]).join('')}</Text></View><View style={{flex:1}}><Text style={s.agentName}>{name}</Text><Text style={s.agentRole}>{role}</Text></View><Text style={s.agentState}>ROLE SET</Text></View>)}
    <Text style={s.section}>Assign a task</Text>
    <View style={s.card}><Text style={s.label}>Task title</Text><TextInput value={title} onChangeText={setTitle} placeholder="e.g. Review today's booking flow" style={s.input}/><Text style={s.label}>Instructions</Text><TextInput value={description} onChangeText={setDescription} multiline placeholder="Describe the task, expected output and constraints…" style={[s.input,s.multiline]}/>
      <Text style={s.label}>Assign to</Text><View style={s.choices}>{team.map(([name,role,key])=><Pressable key={key} onPress={()=>setAgent(key)} style={[s.choice,agent===key&&s.choiceOn]}><Text style={[s.choiceText,agent===key&&s.choiceTextOn]}>{name}</Text></Pressable>)}</View>
      <Text style={s.label}>Priority</Text><View style={s.choices}>{['low','normal','high','urgent'].map(p=><Pressable key={p} onPress={()=>setPriority(p)} style={[s.choice,priority===p&&s.choiceOn]}><Text style={[s.choiceText,priority===p&&s.choiceTextOn]}>{p.toUpperCase()}</Text></Pressable>)}</View>
      <Pressable disabled={busy||!isAdmin} onPress={createTask} style={[s.button,(busy||!isAdmin)&&{opacity:.5}]}>{busy?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>Assign task to agent</Text>}</Pressable>
    </View>
    <Text style={s.section}>Task queue</Text>
    {loading?<ActivityIndicator color={GREEN}/>:tasks.length===0?<Text style={s.empty}>No tasks have been assigned yet.</Text>:tasks.map(task=><View key={task.id} style={s.card}><View style={s.row}><Text style={s.taskTitle}>{task.title}</Text><Text style={s.state}>{task.status.replace(/_/g,' ').toUpperCase()}</Text></View><Text style={s.muted}>{team.find(x=>x[2]===task.agent_name)?.[0]||task.agent_name} · {task.priority.toUpperCase()}</Text><Text style={s.body}>{task.description}</Text>{task.last_error?<Text style={s.error}>{task.last_error}</Text>:null}{task.status==='queued'?<Pressable disabled={busy} onPress={()=>runTask(task.id)} style={s.run}><Text style={s.runText}>Run task</Text></Pressable>:task.status==='needs_human_approval'?<Text style={s.approval}>Awaiting your review — no external action has been taken.</Text>:null}</View>)}
    <Text style={s.section}>Latest agent reports</Text>
    {reports.length===0?<Text style={s.empty}>No saved reports yet. Reports appear after an agent completes a task.</Text>:reports.slice(0,12).map(report=><View key={report.id} style={s.card}><View style={s.row}><Text style={s.taskTitle}>{report.display_name}</Text><Text style={s.state}>{report.status.replace(/_/g,' ').toUpperCase()}</Text></View><Text style={s.agentRole}>{report.title}</Text><Text style={s.body}>{report.summary}</Text><Text style={s.muted}>{report.next_step} · {new Date(report.reported_at).toLocaleString()}</Text></View>)}
    <Pressable onPress={()=>{setLoading(true);void load();}} style={s.refresh}><Feather name="refresh-cw" size={14} color={GREEN}/><Text style={s.refreshText}>Refresh office</Text></Pressable>
    <Text style={s.footer}>Agent reports reflect actual backend runs. Marketplace actions, payments and account enforcement remain human-controlled until their integrations are explicitly enabled.</Text>
  </ScrollView></View>;
}
const s=StyleSheet.create({
 page:{flex:1,backgroundColor:'#F4F7F5'},content:{paddingBottom:40},hero:{backgroundColor:DARK,padding:22,paddingTop:54,borderBottomLeftRadius:26,borderBottomRightRadius:26},back:{color:'#DCECE2',fontSize:11,fontWeight:'800',marginBottom:20},kicker:{fontSize:9,letterSpacing:1.5,fontWeight:'900',color:'#A7C7B3'},title:{fontSize:30,fontWeight:'900',color:'#fff',marginTop:7},subtitle:{fontSize:12,color:'#C6D8CD',marginTop:5},lead:{flexDirection:'row',alignItems:'center',gap:11,backgroundColor:'#FFFFFF15',padding:13,borderRadius:15,marginTop:20},leadIcon:{width:42,height:42,borderRadius:13,backgroundColor:'#F58A24',alignItems:'center',justifyContent:'center'},leadName:{fontSize:14,fontWeight:'900',color:'#fff'},leadRole:{fontSize:10,color:'#C6D8CD',marginTop:3},
 notice:{margin:16,padding:12,borderRadius:13,backgroundColor:'#EAF3ED',flexDirection:'row',gap:8,alignItems:'center'},noticeText:{flex:1,fontSize:10,lineHeight:16,color:DARK},stats:{marginHorizontal:16,flexDirection:'row',gap:8},stat:{flex:1,backgroundColor:'#fff',borderRadius:13,padding:12},statValue:{fontSize:22,fontWeight:'900',color:GREEN},statLabel:{fontSize:8,fontWeight:'900',color:'#7B8982',marginTop:3},
 section:{fontSize:17,fontWeight:'900',color:DARK,marginHorizontal:17,marginTop:24,marginBottom:10},agent:{marginHorizontal:16,backgroundColor:'#fff',borderRadius:13,padding:10,marginBottom:7,flexDirection:'row',alignItems:'center',gap:10},avatar:{width:38,height:38,borderRadius:12,backgroundColor:'#E4F0E8',alignItems:'center',justifyContent:'center'},initials:{fontSize:11,fontWeight:'900',color:GREEN},agentName:{fontSize:11,fontWeight:'900',color:DARK},agentRole:{fontSize:9,color:GREEN,marginTop:3},agentState:{fontSize:8,fontWeight:'900',color:'#7B8982'},
 card:{marginHorizontal:16,backgroundColor:'#fff',padding:14,borderRadius:15,borderWidth:1,borderColor:'#E5ECE7',marginBottom:9},label:{fontSize:10,fontWeight:'900',color:DARK,marginTop:10,marginBottom:5},input:{backgroundColor:'#F8FAF8',borderWidth:1,borderColor:'#E4EBE6',borderRadius:10,padding:11,fontSize:11,color:DARK},multiline:{minHeight:85,textAlignVertical:'top'},choices:{flexDirection:'row',flexWrap:'wrap',gap:6,marginTop:3},choice:{borderWidth:1,borderColor:'#E2EAE4',borderRadius:18,paddingHorizontal:9,paddingVertical:7},choiceOn:{backgroundColor:GREEN,borderColor:GREEN},choiceText:{fontSize:9,color:'#52635A',fontWeight:'800'},choiceTextOn:{color:'#fff'},button:{backgroundColor:GREEN,borderRadius:10,padding:13,alignItems:'center',marginTop:14},buttonText:{color:'#fff',fontSize:11,fontWeight:'900'},
 row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},taskTitle:{fontSize:12,fontWeight:'900',color:DARK,flex:1},state:{fontSize:8,fontWeight:'900',color:GREEN},muted:{fontSize:9,color:'#7B8982',marginTop:5},body:{fontSize:10,lineHeight:16,color:'#52635A',marginTop:8},error:{fontSize:9,color:'#A33A32',marginTop:6},run:{backgroundColor:'#EAF3ED',padding:9,borderRadius:9,alignSelf:'flex-start',marginTop:10},runText:{fontSize:9,fontWeight:'900',color:GREEN},approval:{fontSize:9,lineHeight:15,fontWeight:'800',color:'#A36A19',marginTop:9},empty:{marginHorizontal:17,color:'#7B8982',fontSize:10,lineHeight:16},refresh:{margin:16,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,padding:12,backgroundColor:'#EAF3ED',borderRadius:12},refreshText:{fontSize:10,fontWeight:'900',color:GREEN},footer:{marginHorizontal:20,fontSize:9,lineHeight:15,color:'#7B8982',textAlign:'center'}
});
