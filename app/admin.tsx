import { Link, type Href } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

const GREEN = '#075B3B';
const DARK = '#15372B';

function AdminLink({ href, icon, title, detail }: { href: '/office' | '/admin-provider-review' | '/home' | '/marketplace' | '/bookings'; icon: keyof typeof Feather.glyphMap; title: string; detail: string }) {
  return <Link href={href as Href} style={s.link}>
    <View style={s.icon}><Feather name={icon} size={20} color={GREEN}/></View>
    <View style={s.copy}><Text style={s.linkTitle}>{title}</Text><Text style={s.detail}>{detail}</Text></View>
    <Feather name="chevron-right" size={18} color="#84948B"/>
  </Link>;
}

export default function AdminDashboard() {
  return <ScrollView style={s.page} contentContainerStyle={s.content}>
    <Text style={s.kicker}>GO HANDY · CONTROL CENTER</Text>
    <Text style={s.title}>Admin Dashboard</Text>
    <Text style={s.subtitle}>Manage marketplace operations, artisan verification, and your AI operations team.</Text>
    <View style={s.hero}>
      <Text style={s.heroLabel}>ADMINISTRATOR WORKSPACE</Text>
      <Text style={s.heroTitle}>Welcome to Go Handy Operations</Text>
      <Text style={s.heroText}>Your AI staff report through Alex Morgan. You remain in control of sensitive marketplace decisions.</Text>
    </View>
    <Text style={s.section}>Operations</Text>
    <AdminLink href="/office" icon="users" title="AI Staff Office" detail="Assign tasks, run agents, and review saved reports."/>
    <AdminLink href="/admin-provider-review" icon="user-check" title="Artisan application review" detail="Review verification documents and approve provider applications."/>
    <AdminLink href="/marketplace" icon="shopping-bag" title="Marketplace" detail="Open the Go Handy shopping marketplace."/>
    <AdminLink href="/bookings" icon="calendar" title="Booking workspace" detail="Review the customer booking experience."/>
    <AdminLink href="/home" icon="smartphone" title="Open customer app" detail="Return to the public Go Handy experience."/>
    <Text style={s.footer}>Payments, refunds, account enforcement, and booking changes remain subject to human authorization.</Text>
  </ScrollView>;
}

const s=StyleSheet.create({
 page:{flex:1,backgroundColor:'#F4F7F5'},content:{padding:20,paddingTop:58,paddingBottom:40,maxWidth:850,width:'100%',alignSelf:'center'},
 kicker:{fontSize:9,fontWeight:'900',letterSpacing:1.5,color:'#84948B'},title:{fontSize:30,fontWeight:'900',color:DARK,marginTop:8},subtitle:{fontSize:12,lineHeight:18,color:'#738178',marginTop:7},
 hero:{backgroundColor:DARK,borderRadius:18,padding:20,marginTop:24},heroLabel:{fontSize:9,fontWeight:'900',letterSpacing:1.2,color:'#A8CBB6'},heroTitle:{fontSize:20,fontWeight:'900',color:'#fff',marginTop:9},heroText:{fontSize:11,lineHeight:17,color:'#D3E2D9',marginTop:7},
 section:{fontSize:16,fontWeight:'900',color:DARK,marginTop:27,marginBottom:10},link:{backgroundColor:'#fff',borderRadius:14,padding:14,marginBottom:9,flexDirection:'row',alignItems:'center',gap:12,borderWidth:1,borderColor:'#E5ECE7'},icon:{width:42,height:42,borderRadius:12,backgroundColor:'#EAF3ED',alignItems:'center',justifyContent:'center'},copy:{flex:1},linkTitle:{fontSize:12,fontWeight:'900',color:DARK},detail:{fontSize:10,lineHeight:15,color:'#7A8981',marginTop:4},footer:{fontSize:9,lineHeight:15,color:'#7A8981',textAlign:'center',marginTop:25}
});
