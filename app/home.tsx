import { Link, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { Animated, ScrollView, StyleSheet, Text, TextInput, View, Pressable, StatusBar } from 'react-native';
import Svg, { Path, Circle, Rect } from 'react-native-svg';

const GREEN='#075B3B', DARK='#12372B', ORANGE='#F58A24';
const services=[
 ['Electrical','flash','#FFF0D9','#D98213'],['Plumbing','water','#E3F3FF','#2685C7'],
 ['Cleaning','broom','#E8F6ED','#32945A'],['Carpentry','hammer','#F8EBDD','#A86B32'],
 ['AC Repair','air-conditioner','#E5F4F4','#258B91'],['Painting','format-paint','#F5E9FF','#8951B8'],
 ['Moving','truck-fast','#FDE9E9','#C65C5C'],['More','dots-horizontal','#EEF1EF','#52635A']
];
function Brand(){return <View style={s.brandRow}><View style={s.brandMark}><MaterialCommunityIcons name="home-variant" size={22} color="#fff"/></View><Text style={s.brand}>Go <Text style={{color:ORANGE}}>Handy</Text></Text></View>}
function HeroArt(){
 const customerOpacity=useRef(new Animated.Value(1)).current;
 const artisanOpacity=useRef(new Animated.Value(0)).current;
 useEffect(()=>{
  const loop=Animated.loop(Animated.sequence([
   Animated.delay(2800),
   Animated.parallel([
    Animated.timing(customerOpacity,{toValue:0,duration:700,useNativeDriver:true}),
    Animated.timing(artisanOpacity,{toValue:1,duration:700,useNativeDriver:true})
   ]),
   Animated.delay(2800),
   Animated.parallel([
    Animated.timing(customerOpacity,{toValue:1,duration:700,useNativeDriver:true}),
    Animated.timing(artisanOpacity,{toValue:0,duration:700,useNativeDriver:true})
   ])
  ]));
  loop.start();
  return ()=>loop.stop();
 },[customerOpacity,artisanOpacity]);
 return <View style={s.heroArt}>
  <View style={s.artHalo}/>
  <Animated.View pointerEvents="none" style={[s.artLayer,{opacity:customerOpacity}]}>
   <Svg width="100%" height="174" viewBox="0 0 320 174">
    <Circle cx="160" cy="82" r="72" fill="#FFFFFF" opacity=".07"/>
    <Circle cx="155" cy="52" r="24" fill="#C98761"/>
    <Path d="M131 52 Q128 20 157 22 Q184 23 181 54 L171 43 Q150 37 136 51Z" fill="#20382E"/>
    <Path d="M111 164 Q115 91 155 91 Q199 91 204 164Z" fill="#F7F8F4"/>
    <Path d="M137 101 L155 124 L174 101 L189 164 H121Z" fill="#F5A340"/>
    <Path d="M137 58 Q145 65 151 58 M162 58 Q169 65 175 58" stroke="#273A30" strokeWidth="2" fill="none" strokeLinecap="round"/>
    <Path d="M147 73 Q155 80 164 73" stroke="#8B4D3A" strokeWidth="2" fill="none" strokeLinecap="round"/>
    <Rect x="183" y="91" width="25" height="45" rx="5" fill="#20382E" transform="rotate(-10 183 91)"/>
    <Rect x="188" y="97" width="15" height="31" rx="2" fill="#DCEFE2" transform="rotate(-10 188 97)"/>
    <Circle cx="196" cy="132" r="2" fill="#F5A340"/>
    <Rect x="214" y="28" width="91" height="30" rx="15" fill="#FFFFFF"/>
    <Circle cx="230" cy="43" r="5" fill="#F58A24"/>
    <Path d="M243 43 H288" stroke="#075B3B" strokeWidth="3" strokeLinecap="round"/>
    <Path d="M43 132 L61 114 L79 132" stroke="#FFB14A" strokeWidth="5" fill="none" strokeLinecap="round"/>
   </Svg>
  </Animated.View>
  <Animated.View pointerEvents="none" style={[s.artLayer,{opacity:artisanOpacity}]}>
   <Svg width="100%" height="174" viewBox="0 0 320 174">
    <Circle cx="160" cy="82" r="72" fill="#FFFFFF" opacity=".07"/>
    <Path d="M55 119 L91 88 L127 119 V160 H55Z" fill="#FFFFFF" opacity=".2"/>
    <Path d="M63 116 L91 92 L119 116" stroke="#FFB14A" strokeWidth="5" fill="none" strokeLinecap="round"/>
    <Rect x="72" y="126" width="38" height="34" rx="3" fill="#DCEFE2"/>
    <Circle cx="185" cy="50" r="23" fill="#B97855"/>
    <Path d="M162 50 Q160 21 187 21 Q211 22 209 53 L199 40 Q181 36 167 49Z" fill="#20382E"/>
    <Path d="M145 164 Q148 88 185 88 Q224 88 230 164Z" fill="#F5A340"/>
    <Path d="M164 94 L185 119 L207 94" stroke="#F7F8F4" strokeWidth="8" fill="none"/>
    <Path d="M158 110 L137 135 L122 125" stroke="#B97855" strokeWidth="12" fill="none" strokeLinecap="round"/>
    <Path d="M209 109 L232 129 L249 117" stroke="#B97855" strokeWidth="12" fill="none" strokeLinecap="round"/>
    <Path d="M245 111 L260 94 M252 89 L267 104" stroke="#DCEFE2" strokeWidth="7" strokeLinecap="round"/>
    <Path d="M245 111 L260 94" stroke="#F58A24" strokeWidth="4" strokeLinecap="round"/>
    <Rect x="51" y="137" width="57" height="29" rx="6" fill="#FFB14A"/>
    <Rect x="66" y="129" width="27" height="10" rx="4" fill="none" stroke="#FFB14A" strokeWidth="4"/>
    <Path d="M64 150 H96" stroke="#075B3B" strokeWidth="3" strokeLinecap="round"/>
    <Circle cx="273" cy="42" r="15" fill="#FFFFFF"/>
    <Path d="M266 42 L271 47 L281 36" stroke="#075B3B" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
   </Svg>
  </Animated.View>
  <View style={s.artCaption}><Text style={s.artCaptionText}>FROM YOUR PHONE TO YOUR DOORSTEP</Text></View>
 </View>
}
function ProviderCard({initials,name,trade,rating,price,tone}:{initials:string;name:string;trade:string;rating:string;price:string;tone:string}){return <View style={s.providerCard}><View style={[s.avatar,{backgroundColor:tone}]}><Text style={s.avatarText}>{initials}</Text></View><View style={{flex:1}}><Text style={s.providerName}>{name}</Text><Text style={s.providerTrade}>{trade}</Text><Text style={s.rating}>★ {rating} · Sample listing</Text></View><Text style={s.price}>{price}</Text></View>}
export default function HomeScreen(){const [search,setSearch]=useState('');const openExplore=(category?:string)=>router.push({pathname:'/explore',params:{...(category?{category}:{}),...(search.trim()?{query:search.trim()}:{})}});return <View style={s.screen}><StatusBar barStyle="dark-content" backgroundColor="#F7FAF8"/><ScrollView contentContainerStyle={s.content}>
<View style={s.topbar}><Brand/><View style={s.topActions}><Text style={s.location}>⌖ Your local area</Text><Link href="/marketplace" style={s.marketLink}><Feather name="shopping-bag" size={13} color="#fff"/> Shop</Link></View></View>
<Text style={s.eyebrow}>YOUR LOCAL SERVICES MARKETPLACE</Text><Text style={s.greeting}>Hello there 👋</Text><Text style={s.subGreeting}>What do you need help with today?</Text>
<Pressable style={s.searchBox} onPress={()=>openExplore()}><Feather name="search" size={19} color="#819088"/><TextInput value={search} onChangeText={setSearch} onSubmitEditing={()=>openExplore()} returnKeyType="search" placeholder="Search services or professionals" placeholderTextColor="#9AA69F" style={s.searchInput}/><Pressable accessibilityRole="button" accessibilityLabel="Search" onPress={()=>openExplore()} hitSlop={10}><Feather name="arrow-right-circle" size={21} color={GREEN}/></Pressable></Pressable>
<View style={s.hero}><View style={s.heroCopyWrap}><Text style={s.heroPill}>TRUSTED LOCAL PROFESSIONALS</Text><Text style={s.heroTitle}>Reliable help, right at your door.</Text><Text style={s.heroCopy}>Find skilled experts for your home and everyday needs.</Text><Link href="/explore" asChild><Pressable style={s.heroButton}><Text style={s.heroButtonText}>Explore professionals  ↗</Text></Pressable></Link></View><HeroArt/></View>
<View style={s.sectionHead}><Text style={s.sectionTitle}>Popular services</Text><Link href="/explore" style={s.seeAll}>View all →</Link></View>
<View style={s.categoryGrid}>{services.map(([name,icon,color,tint])=><Pressable key={name} onPress={()=>openExplore(name==="More"?undefined:name)} android_ripple={{color:"#DCEBE1",borderless:false}} style={s.category}><View style={[s.categoryIcon,{backgroundColor:color}]}><MaterialCommunityIcons name={icon as any} size={24} color={tint}/></View><Text style={s.categoryName}>{name}</Text></Pressable>)}</View>
<View style={s.sectionHead}><Text style={s.sectionTitle}>Recommended for you</Text><Text style={s.seeAll}>Nearby</Text></View>
<View style={s.providerCard}><View style={{flex:1}}><Text style={s.providerName}>Discover approved local artisans</Text><Text style={s.providerTrade}>Browse real services, profiles and starting prices.</Text></View><Link href="/explore" style={s.seeAll}>Explore →</Link></View>
<View style={s.providerCta}><View style={{flex:1}}><Text style={s.ctaTitle}>Are you a skilled professional?</Text><Text style={s.ctaCopy}>Join Go Handy and grow your business.</Text><Link href="/login" style={s.ctaLink}>Sign in to apply →</Link></View><MaterialCommunityIcons name="toolbox-outline" size={42} color={ORANGE}/></View>
<View style={s.trustRow}><Feather name="shield" size={18} color={GREEN}/><Text style={s.trustText}>Trusted professionals</Text><Feather name="credit-card" size={18} color={GREEN}/><Text style={s.trustText}>Secure payments</Text></View>
<Text style={s.footer}>GO HANDY · FIND · BOOK · GET IT DONE</Text>
</ScrollView><View style={s.tabbar}><Text style={s.tabActive}>⌂  Home</Text><Link href="/explore" style={s.tab}>Explore</Link><Link href="/login" style={s.tab}>Sign in</Link></View></View>}
const s=StyleSheet.create({
screen:{flex:1,backgroundColor:'#F7FAF8'},content:{paddingHorizontal:20,paddingTop:18,paddingBottom:22},topbar:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:25},topActions:{flexDirection:'row',alignItems:'center',gap:10},marketLink:{backgroundColor:GREEN,paddingHorizontal:12,paddingVertical:9,borderRadius:11,overflow:'hidden',color:'#fff',fontSize:10,fontWeight:'900'},brandRow:{flexDirection:'row',alignItems:'center',gap:8},brandMark:{height:36,width:36,borderRadius:12,backgroundColor:GREEN,alignItems:'center',justifyContent:'center'},brand:{fontSize:22,fontWeight:'900',color:DARK},location:{fontSize:11,fontWeight:'800',color:GREEN},eyebrow:{fontSize:9,fontWeight:'900',letterSpacing:1.25,color:'#8A9991'},greeting:{fontSize:26,fontWeight:'900',color:DARK,marginTop:7},subGreeting:{fontSize:13,color:'#75847D',marginTop:4,marginBottom:17},searchBox:{height:52,backgroundColor:'#fff',borderRadius:15,borderWidth:1,borderColor:'#E7EEE9',flexDirection:'row',alignItems:'center',paddingHorizontal:14,gap:10,marginBottom:18},searchInput:{flex:1,fontSize:12,color:DARK},hero:{backgroundColor:GREEN,borderRadius:23,padding:18,marginBottom:25,overflow:'hidden'},heroArt:{height:174,marginTop:8,position:'relative'},artHalo:{position:'absolute',width:150,height:150,borderRadius:75,backgroundColor:'#FFFFFF',opacity:.035,alignSelf:'center',top:8},artLayer:{position:'absolute',left:0,right:0,top:0},artCaption:{position:'absolute',bottom:0,alignSelf:'center',backgroundColor:'#FFFFFF',paddingHorizontal:12,paddingVertical:6,borderRadius:20},artCaptionText:{fontSize:8,fontWeight:'900',letterSpacing:1,color:GREEN},heroCopyWrap:{zIndex:2},heroPill:{fontSize:8,fontWeight:'900',letterSpacing:1,color:'#D4F1DD'},heroTitle:{fontSize:25,fontWeight:'900',lineHeight:30,color:'#fff',marginTop:11,maxWidth:275},heroCopy:{fontSize:11,color:'#D7E9DE',lineHeight:17,marginTop:6,maxWidth:270},heroButton:{marginTop:13,backgroundColor:ORANGE,borderRadius:11,paddingVertical:11,paddingHorizontal:14,alignSelf:'flex-start'},heroButtonText:{fontSize:10,fontWeight:'900',color:DARK},sectionHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:13},sectionTitle:{fontSize:17,fontWeight:'900',color:DARK},seeAll:{fontSize:10,fontWeight:'800',color:GREEN},categoryGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',marginBottom:18},category:{width:'23%',alignItems:'center',marginBottom:15},categoryIcon:{width:55,height:55,borderRadius:17,alignItems:'center',justifyContent:'center',marginBottom:7},categoryName:{fontSize:9,fontWeight:'800',color:'#52635A'},providerCard:{backgroundColor:'#fff',borderRadius:17,padding:11,flexDirection:'row',alignItems:'center',gap:10,marginBottom:9,borderWidth:1,borderColor:'#EAF0EC'},avatar:{width:45,height:45,borderRadius:15,alignItems:'center',justifyContent:'center'},avatarText:{fontSize:13,fontWeight:'900',color:GREEN},providerName:{fontSize:11,fontWeight:'900',color:DARK},providerTrade:{fontSize:9,color:'#75847D',marginTop:3},rating:{fontSize:9,color:DARK,marginTop:5},price:{fontSize:10,fontWeight:'900',color:GREEN},providerCta:{marginTop:10,backgroundColor:'#EAF3ED',borderRadius:16,padding:15,flexDirection:'row',alignItems:'center'},ctaTitle:{fontSize:12,fontWeight:'900',color:DARK},ctaCopy:{fontSize:10,color:'#75847D',marginTop:4},ctaLink:{fontSize:10,fontWeight:'900',color:GREEN,marginTop:8},trustRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-around',marginTop:19,marginBottom:8},trustText:{fontSize:9,fontWeight:'800',color:'#52635A'},footer:{textAlign:'center',fontSize:8,fontWeight:'800',letterSpacing:1,color:'#A4B0A9',paddingVertical:18},tabbar:{height:60,backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#E8EEE9',flexDirection:'row',alignItems:'center',justifyContent:'space-around'},tab:{fontSize:10,color:'#8A9890'},tabActive:{fontSize:10,color:GREEN,fontWeight:'900'}
});