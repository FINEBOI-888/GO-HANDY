import { useMemo, useState } from 'react';
import { Link } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { ScrollView, StatusBar, StyleSheet, Text, Pressable, View } from 'react-native';

const GREEN = '#075B3B';
const DARK = '#15372B';
const MUTED = '#7B8982';
const agents = [
  { name: 'Alex Morgan', role: 'Chief AI Orchestrator', initials: 'AM', color: '#E7F0FF', focus: 'Coordinates the specialist team' },
  { name: 'Olivia Bennett', role: 'Product Strategist', initials: 'OB', color: '#F3EAFE', focus: 'Product insights and priorities' },
  { name: 'Sophie Carter', role: 'Customer Experience', initials: 'SC', color: '#FCEBDD', focus: 'Customer questions and guidance' },
  { name: 'Ethan Brooks', role: 'Artisan Matching', initials: 'EB', color: '#E2F3EC', focus: 'Provider discovery and matching' },
  { name: 'Jacob Turner', role: 'Booking Coordinator', initials: 'JT', color: '#E5F1FA', focus: 'Booking requests and changes' },
  { name: 'Emma Clarke', role: 'Customer Support', initials: 'EC', color: '#FBE8EB', focus: 'Support cases and escalation' },
  { name: 'Amelia Foster', role: 'Artisan Onboarding', initials: 'AF', color: '#F6F0DD', focus: 'Provider registration and setup' },
  { name: 'Grace Mitchell', role: 'Trust and Safety', initials: 'GM', color: '#FDE9E3', focus: 'Risk flags and human escalation' },
  { name: 'Lucas Reed', role: 'Marketplace Intelligence', initials: 'LR', color: '#E8EAFB', focus: 'Authorised marketplace reporting' },
  { name: 'Charlotte Hayes', role: 'Quality Assurance', initials: 'CH', color: '#E5F2F2', focus: 'Response quality and policy checks' },
];
export default function OfficeScreen() {
  const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState('Alex Morgan');
  const visible = useMemo(() => filter === 'All' ? agents : agents.filter(a => a.role.toLowerCase().includes(filter.toLowerCase())), [filter]);
  const active = agents.find(a => a.name === selected) || agents[0];
  return <View style={s.page}>
    <StatusBar barStyle='light-content' backgroundColor={DARK} />
    <ScrollView contentContainerStyle={s.content}>
      <View style={s.header}>
        <View style={s.headerTop}><Link href='/home' style={s.back}><Feather name='arrow-left' size={15} color='#DDECE3' />  Go Handy</Link><Text style={s.liveTag}>INTERNAL PREVIEW</Text></View>
        <Text style={s.eyebrow}>GO HANDY · OPERATIONS</Text>
        <Text style={s.title}>AI Office</Text>
        <Text style={s.subtitle}>Your specialist team, one command centre.</Text>
        <View style={s.lead}><View style={s.leadAvatar}><Feather name='compass' size={22} color='#fff' /></View><View style={{flex:1}}><Text style={s.leadName}>Alex Morgan</Text><Text style={s.leadRole}>Chief AI Orchestrator · Team lead</Text></View><View style={s.leadPill}><Text style={s.leadPillText}>LEAD</Text></View></View>
      </View>
      <View style={s.notice}><Feather name='info' size={17} color='#8A5A12' /><Text style={s.noticeText}>Preview mode: agent roles and names are configured. Live task history, workload metrics and admin permissions are not connected yet.</Text></View>
      <View style={s.stats}>
        <View style={s.stat}><Text style={s.statValue}>10</Text><Text style={s.statLabel}>TEAM ROLES</Text></View>
        <View style={s.stat}><Text style={s.statValue}>0</Text><Text style={s.statLabel}>LIVE TOOLS VERIFIED</Text></View>
        <View style={s.stat}><Text style={s.statValue}>—</Text><Text style={s.statLabel}>SAVED REPORTS</Text></View>
      </View>
      <View style={s.sectionHead}><View><Text style={s.sectionTitle}>Your team</Text><Text style={s.sectionSub}>Choose a colleague to view their remit.</Text></View><Text style={s.count}>10 PEOPLE</Text></View>
      <View style={s.filters}>{['All','Support','Booking','Artisan','Safety'].map(f => <Pressable key={f} onPress={() => setFilter(f)} style={[s.filter, filter === f && s.filterOn]}><Text style={[s.filterText, filter === f && s.filterTextOn]}>{f}</Text></Pressable>)}</View>
      <View style={s.teamGrid}>{visible.map(a => <Pressable key={a.name} onPress={() => setSelected(a.name)} style={[s.person, selected === a.name && s.personSelected]}><View style={[s.avatar,{backgroundColor:a.color}]}><Text style={s.initials}>{a.initials}</Text></View><View style={{flex:1}}><Text style={s.personName}>{a.name}</Text><Text style={s.personRole}>{a.role}</Text><Text style={s.personFocus}>{a.focus}</Text></View><Feather name='chevron-right' size={17} color='#91A097' /></Pressable>)}</View>
      <View style={s.sectionHead}><View><Text style={s.sectionTitle}>Colleague profile</Text><Text style={s.sectionSub}>Role and reporting responsibilities</Text></View></View>
      <View style={s.profile}><View style={[s.avatar,s.profileAvatar,{backgroundColor:active.color}]}><Text style={s.profileInitials}>{active.initials}</Text></View><View style={{flex:1}}><Text style={s.profileName}>{active.name}</Text><Text style={s.profileRole}>{active.role}</Text></View><View style={s.status}><View style={s.statusDot}/><Text style={s.statusText}>ROLE DEFINED</Text></View><Text style={s.profileFocus}>{active.focus}. Reports through Alex Morgan. Execution permissions and connected tools are pending integration.</Text></View>
      <View style={s.sectionHead}><View><Text style={s.sectionTitle}>Activity & reports</Text><Text style={s.sectionSub}>A truthful view of what the team has done.</Text></View></View>
      <View style={s.empty}><View style={s.emptyIcon}><Feather name='clipboard' size={22} color={GREEN}/></View><Text style={s.emptyTitle}>No saved task reports yet</Text><Text style={s.emptyCopy}>The API can return a report with an agent response, but persistent report storage and a live activity feed have not been connected. When they are, this space will show task, owner, outcome, actions, blockers and approval status.</Text></View>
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
});