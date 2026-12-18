import { Link, usePathname } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
const GREEN = '#075B3B';
const TABS = [
  { path: '/home', label: 'Home', icon: 'home' },
  { path: '/explore', label: 'Explore', icon: 'compass' },
  { path: '/bookings', label: 'Bookings', icon: 'calendar' },
  { path: '/profile', label: 'Profile', icon: 'user' },
] as const;
export default function CustomerTabBar() {
 const pathname=usePathname();
 return <View style={s.bar}>{TABS.map(tab=>{const active=pathname===tab.path||(tab.path==='/bookings'&&pathname.startsWith('/booking/'));return <Link key={tab.path} href={tab.path as any} asChild><Pressable style={s.item} accessibilityRole="button" accessibilityState={{selected:active}}><Feather name={tab.icon as any} size={19} color={active?GREEN:'#87948D'}/><Text style={[s.label,active&&s.active]}>{tab.label}</Text></Pressable></Link>;})}</View>;
}
const s=StyleSheet.create({bar:{height:66,backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#E8EEE9',flexDirection:'row',alignItems:'center',justifyContent:'space-around',paddingBottom:Platform.select({ios:8,default:0})},item:{flex:1,alignItems:'center',justifyContent:'center',gap:4},label:{fontSize:10,fontWeight:'700',color:'#87948D'},active:{color:GREEN,fontWeight:'900'}});
