import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { ActivityIndicator, ScrollView, StatusBar, StyleSheet, Text, Pressable, View } from 'react-native';
import { supabase } from '../src/lib/supabase';

const GREEN = '#075B3B';
const DARK = '#15372B';
const MUTED = '#7B8982';
const agents = [
  { name: 'Alex Morgan', role: 'Chief AI Orchestrator', initials: 'AM', color: '#E7F0FF', focus: 'Coordinates the specialist team' },
  { name: 'Todd Walker', role: 'Product Strategist', initials: 'OB', color: '#F3EAFE', focus: 'Product insights and priorities' },
  { name: 'Sophie Carter', role: 'Customer Experience', initials: 'SC', color: '#FCEBDD', focus: 'Customer questions and guidance' },
  { name: 'Ethan Brooks', role: 'Artisan Matching', initials: 'EB', color: '#E2F3EC', focus: 'Provider discovery and matching' },
  { name: 'Jacob Turner', role: 'Booking Coordinator', initials: 'JT', color: '#E5F1FA', focus: 'Booking requests and changes' },
  { name: 'Emma Clarke', role: 'Customer Support', initials: 'EC', color: '#FBE8EB', focus: 'Support cases and escalation' },
  { name: 'Amelia Foster', role: 'Artisan Onboarding', initials: 'AF', color: '#F6F0DD', focus: 'Provider registration and setup' },
  { name: 'Grace Mitchell', role: 'Trust and Safety', initials: 'GM', color: '#FDE9E3', focus: 'Risk flags and human escalation' },
  { name: 'Jason Reed', role: 'Marketplace Intelligence', initials: 'LR', color: '#E8EAFB', focus: 'Authorised marketplace reporting' },
  { name: 'Charlotte Hayes', role: 'Quality Assurance', initials: 'CH', color: '#E5F2F2', focus: 'Response quality and policy checks' },
];
type AgentReport = { id: string; agent_name: string; display_name: string; title: string; status: 'completed'|'blocked'|'needs_human_approval'; summary: string; actions_taken: string[]; limitations: string[]; next_step: string; reported_at: string; };
const API_URL = process.env.EXPO_PUBLIC_GO_HANDY_API_URL;
export default function OfficeScreen() {
  const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState('Alex Morgan');
  const [reports, setReports] = useState<AgentReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [accessState, setAccessState] = useState<'checking'|'admin'|'denied'|'setup'|'error'>('checking');
  const [notice, setNotice] = useState('Checking administrator access…');
  const loadReports = useCallback(async () => {
    if (!supabase || !API_URL) { setAccessState('setup'); setNotice(!supabase ? 'Supabase is not configured in this app build.' : 'Set EXPO_PUBLIC_GO_HANDY_API_URL to your deployed Go Handy API URL.'); setLoading(false); setRefreshing(false); return; }
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setAccessState('denied'); setNotice('Sign in with your Go Handy administrator account.'); return; }
      const { data: profile, error: profileError } = await supabase.from('profiles').select('role').eq('id', session.user.id).maybeSingle();
      if (profileError || profile?.role !== 'admin') { setAccessState('denied'); setNotice('This area is restricted to Go Handy administrators.'); return; }
      setAccessState('admin');
      const response = await fetch(API_URL.replace(/\/$/, '') + '/admin/agent-reports?limit=100', { headers: { Authorization: 'Bearer ' + session.access_token } });
      if (!response.ok) throw new Error(response.status === 401 ? 'Session expired. Sign in again.' : response.status === 403 ? 'Administrator access required.' : 'Could not load agent reports.');
      const payload = await response.json(); setReports(Array.isArray(payload.reports) ? payload.reports : []); setNotice('Live report history connected.');
    } catch (error) { setAccessState('error'); setNotice(error instanceof Error ? error.message : 'Unable to connect to the Go Handy API.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { void loadReports(); }, [loadReports]);
  const onRefresh = useCallback(() => { setRefreshing(true); void loadReports(); }, [loadReports]);
  const visible = useMemo(() => filter === 'All' ? agents : agents.filter(a => a.role.toLowerCase().includes(filter.toLowerCase())), [filter]);
  const active = agents.find(a => a.name === selected) || agents[0];
  return <View style={s.page}>
    <StatusBar barStyle='light-content' backgroundColor={DARK} />
    <ScrollView contentContainerStyle={s.content}>
      <View style={s.header}>
        <View style={s.headerTop}><Link href='/home' style={s.back}><Feather name='arrow-left' size={15} color='#DDECE3' />  Go Handy</Link><Text style={s.liveTag}>{accessState === 'admin' ? 'ADMIN OFFICE' : 'SECURE OFFICE'}</Text></View>
        <Text style={s.eyebrow}>GO HANDY · OPERATIONS</Text>
        <Text style={s.title}>AI Office</Text>
        <Text style={s.subtitle}>Your specialist team, one command centre.</Text>
        <View style={s.lead}><View style={s.leadAvatar}><Feather name='compass' size={22} color='#fff' /></View><View style={{flex:1}}><Text style={s.leadName}>Alex Morgan</Text><Text style={s.leadRole}>Chief AI Orchestrator · Team lead</Text></View><View style={s.leadPill}><Text style={s.leadPillText}>LEAD</Text></View></View>
      </View>
      <View style={s.notice}><Feather name='info' size={17} color='#8A5A12' /><Text style={s.noticeText}>{notice}</Text></View>
      <View style={s.stats}>
        <View style={s.stat}><Text style={s.statValue}>10</Text><Text style={s.statLabel}>TEAM ROLES</Text></View>
        <View style={s.stat}><Text style={s.statValue}>{accessState === 'admin' ? 'API' : '—'}</Text><Text style={s.statLabel}>API ACCESS</Text></View>
        <View style={s.stat}><Text style={s.statValue}>{reports.length}</Text><Text style={s.statLabel}>SAVED REPORTS</Text></View>
      </View>
      <View style={s.sectionHead}><View><Text style={s.sectionTitle}>Your team</Text><Text style={s.sectionSub}>Choose a colleague to view their remit.</Text></View><Text style={s.count}>10 PEOPLE</Text></View>
      <View style={s.filters}>{['All','Support','Booking','Artisan','Safety'].map(f => <Pressable key={f} onPress={() => setFilter(f)} style={[s.filter, filter === f && s.filterOn]}><Text style={[s.filterText, filter === f && s.filterTextOn]}>{f}</Text></Pressable>)}</View>
      <View style={s.teamGrid}>{visible.map(a => <Pressable key={a.name} onPress={() => setSelected(a.name)} style={[s.person, selected === a.name && s.personSelected]}><View style={[s.avatar,{backgroundColor:a.color}]}><Text style={s.initials}>{a.initials}</Text></View><View style={{flex:1}}><Text style={s.personName}>{a.name}</Text><Text style={s.personRole}>{a.role}</Text><Text style={s.personFocus}>{a.focus}</Text></View><Feather name='chevron-right' size={17} color='#91A097' /></Pressable>)}</View>
      <View style={s.sectionHead}><View><Text style={s.sectionTitle}>Colleague profile</Text><Text style={s.sectionSub}>Role and reporting responsibilities</Text></View></View>
      <View style={s.profile}><View style={[s.avatar,s.profileAvatar,{backgroundColor:active.color}]}><Text style={s.profileInitials}>{active.initials}</Text></View><View style={{flex:1}}><Text style={s.profileName}>{active.name}</Text><Text style={s.profileRole}>{active.role}</Text></View><View style={s.status}><View style={s.statusDot}/><Text style={s.statusText}>ROLE DEFINED</Text></View><Text style={s.profileFocus}>{active.focus}. Reports through Alex Morgan. Execution permissions and connected tools are pending integration.</Text></View>
            <View style={s.sectionHead}><View><Text style={s.sectionTitle}>Activity & reports</Text><Text style={s.sectionSub}>Saved agent work, newest first.</Text></View><Pressable onPress={onRefresh} style={s.refresh}><Feather name='refresh-cw' size={13} color={GREEN}/><Text style={s.refreshText}>Refresh</Text></Pressable></View>
      {loading ? <View style={s.empty}><ActivityIndicator color={GREEN}/><Text style={s.emptyCopy}>Loading secure office data…</Text></View> : accessState === 'denied' || accessState === 'setup' || accessState === 'error' ? <View style={s.empty}><View style={s.emptyIcon}><Feather name='lock' size={22} color={GREEN}/></View><Text style={s.emptyTitle}>Office connection unavailable</Text><Text style={s.emptyCopy}>{notice}</Text></View> : reports.length === 0 ? <View style={s.empty}><View style={s.emptyIcon}><Feather name='clipboard' size={22} color={GREEN}/></View><Text style={s.emptyTitle}>No saved task reports yet</Text><Text style={s.emptyCopy}>Reports will appear after an authenticated request is handled by an agent.</Text></View> : reports.map(report => <View key={report.id} style={s.report}><View style={s.reportTop}><View style={{flex:1}}><Text style={s.reportAgent}>{report.display_name}</Text><Text style={s.reportTitle}>{report.title}</Text></View><Text style={[s.reportStatus, report.status === 'completed' ? s.statusComplete : report.status === 'blocked' ? s.statusBlocked : s.statusApproval]}>{report.status.replace(/_/g,' ').toUpperCase()}</Text></View><Text style={s.reportSummary}>{report.summary}</Text><Text style={s.reportDate}>{new Date(report.reported_at).toLocaleString()}</Text><Text style={s.reportNext}>NEXT: {report.next_step}</Text></View>)}
      {refreshing ? <Text style={s.refreshing}>Updating reports…</Text> : null}
      <View style={s.footer}><Feather name='shield' size={14} color={GREEN}/><Text style={s.footerText}>Internal operations preview · No customer or payment data is displayed</Text></View>
    </ScrollView>
  </View>;
}
const s = StyleSheet.create({
  page:{flex:1,backgroundColor:'#F4F7F5'},content:{paddingBottom:36},
  header:{backgroundColor:DARK,paddingHorizontal:20,paddingTop:18,paddingBottom:24,borderBottomLeftRadius:26,borderBottomRightRadius:26},
  headerTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:24},back:{color:'#DDECE3',fontSize:12,fontWeight:'700'},liveTag:{fontSize:9,fontWeight:'900',letterSpacing:1,color:'#F8C47E',backgroundColor:'#FFFFFF18',paddingHorizontal:10,paddingVertical:7,borderRadius:20},
  eyebrow:{fontSize:9,fontWeight:'900',letterSpacing:1.7,color:'#A7C7B3'},title:{fontSize:32,fontWeight:'900',color:'#fff',marginTop:7},subtitle:{fontSize:13,color:'#C6D8CD',marginTop:4},
  lead:{marginTop:22,backgroundColor:'#FFFFFF12',borderWidth:1,borderColor:'#FFFFFF22',borderRadius:17,padding:13,flexDirection:'row',alignItems:'center',gap:12},leadAvatar:{width:44,height:44,borderRadius:14,backgroundColor:'#F58A24',alignItems:'center',justifyContent:'center'},leadName:{fontSize:15,fontWeight:'900',color:'#fff'},leadRole:{fontSize:11,color:'#C8D9CE',marginTop:3},leadPill:{backgroundColor:'#D5EBDD',paddingHorizontal:9,paddingVertical:5,borderRadius:20},leadPillText:{fontSize:8,fontWeight:'900',color:GREEN,letterSpacing:1},
  notice:{marginHorizontal:18,marginTop:16,padding:13,borderRadius:14,backgroundColor:'#FFF5E4',borderWidth:1,borderColor:'#F1DFC0',flexDirection:'row',gap:9,alignItems:'flex-start'},noticeText:{flex:1,fontSize:11,lineHeight:17,color:'#75511F'},
  stats:{marginHorizontal:18,marginTop:15,flexDirection:'row',gap:9},stat:{flex:1,backgroundColor:'#fff',padding:13,borderRadius:15,borderWidth:1,borderColor:'#E7EDE9'},statValue:{fontSize:23,fontWeight:'900',color:DARK},statLabel:{fontSize:8,fontWeight:'900',letterSpacing:.5,color:MUTED,marginTop:5},
  sectionHead:{marginHorizontal:18,marginTop:25,marginBottom:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},sectionTitle:{fontSize:18,fontWeight:'900',color:DARK},sectionSub:{fontSize:11,color:MUTED,marginTop:3},count:{fontSize:9,fontWeight:'900',color:GREEN,letterSpacing:.8},
  filters:{marginHorizontal:18,flexDirection:'row',gap:7,marginBottom:11,flexWrap:'wrap'},filter:{paddingHorizontal:13,paddingVertical:8,borderRadius:20,backgroundColor:'#E9EFEB'},filterOn:{backgroundColor:GREEN},filterText:{fontSize:10,fontWeight:'800',color:'#5C6C63'},filterTextOn:{color:'#fff'},
  teamGrid:{marginHorizontal:18,gap:8},person:{backgroundColor:'#fff',borderRadius:15,borderWidth:1,borderColor:'#E7EDE9',padding:11,flexDirection:'row',alignItems:'center',gap:11},personSelected:{borderColor:GREEN,borderWidth:1.5,backgroundColor:'#F5FAF6'},avatar:{width:42,height:42,borderRadius:14,alignItems:'center',justifyContent:'center'},initials:{fontSize:12,fontWeight:'900',color:DARK},personName:{fontSize:12,fontWeight:'900',color:DARK},personRole:{fontSize:10,color:GREEN,fontWeight:'700',marginTop:2},personFocus:{fontSize:9,color:MUTED,marginTop:3},
  profile:{marginHorizontal:18,backgroundColor:'#fff',borderRadius:18,padding:16,borderWidth:1,borderColor:'#E5ECE7',flexDirection:'row',alignItems:'center',gap:11,flexWrap:'wrap'},profileAvatar:{width:48,height:48},profileInitials:{fontSize:14,fontWeight:'900',color:DARK},profileName:{fontSize:14,fontWeight:'900',color:DARK},profileRole:{fontSize:10,color:GREEN,marginTop:3},status:{flexDirection:'row',alignItems:'center',gap:5,backgroundColor:'#EAF3ED',paddingHorizontal:8,paddingVertical:6,borderRadius:15},statusDot:{width:6,height:6,borderRadius:3,backgroundColor:'#4B9566'},statusText:{fontSize:8,fontWeight:'900',color:GREEN},profileFocus:{width:'100%',fontSize:11,lineHeight:17,color:'#64746B',marginTop:3},
  empty:{marginHorizontal:18,backgroundColor:'#fff',borderRadius:18,borderWidth:1,borderColor:'#E5ECE7',padding:20,alignItems:'center'},emptyIcon:{width:46,height:46,borderRadius:15,backgroundColor:'#EAF3ED',alignItems:'center',justifyContent:'center'},emptyTitle:{fontSize:14,fontWeight:'900',color:DARK,marginTop:11},emptyCopy:{fontSize:11,lineHeight:17,color:MUTED,textAlign:'center',marginTop:7},
  footer:{marginHorizontal:18,marginTop:20,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7},footerText:{fontSize:9,color:MUTED},
  refresh:{flexDirection:'row',alignItems:'center',gap:6,padding:8,backgroundColor:'#EAF3ED',borderRadius:12},refreshText:{fontSize:10,fontWeight:'800',color:GREEN},refreshing:{textAlign:'center',fontSize:10,color:MUTED,marginTop:8},
  report:{marginHorizontal:18,marginBottom:9,padding:14,backgroundColor:'#fff',borderRadius:15,borderWidth:1,borderColor:'#E5ECE7'},reportTop:{flexDirection:'row',alignItems:'flex-start',gap:8},reportAgent:{fontSize:12,fontWeight:'900',color:DARK},reportTitle:{fontSize:10,color:GREEN,marginTop:3},reportStatus:{fontSize:8,fontWeight:'900',paddingHorizontal:8,paddingVertical:5,borderRadius:10,overflow:'hidden'},statusComplete:{backgroundColor:'#E5F4E9',color:'#23623A'},statusBlocked:{backgroundColor:'#FDE9E7',color:'#A53D32'},statusApproval:{backgroundColor:'#FFF2D8',color:'#875B0B'},reportSummary:{fontSize:11,lineHeight:17,color:'#53635A',marginTop:10},reportDate:{fontSize:9,color:MUTED,marginTop:8},reportNext:{fontSize:9,lineHeight:15,fontWeight:'800',color:GREEN,marginTop:7},
});