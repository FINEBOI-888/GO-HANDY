import { Link, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { Animated, Image, ScrollView, StyleSheet, Text, TextInput, View, Pressable, StatusBar } from 'react-native';

const GREEN='#075B3B', DARK='#12372B', ORANGE='#F58A24';
const services=[
 ['Electrical','flash','#FFF0D9','#D98213'],['Plumbing','water','#E3F3FF','#2685C7'],
 ['Cleaning','broom','#E8F6ED','#32945A'],['Carpentry','hammer','#F8EBDD','#A86B32'],
 ['AC Repair','air-conditioner','#E5F4F4','#258B91'],['Painting','format-paint','#F5E9FF','#8951B8'],
 ['Moving','truck-fast','#FDE9E9','#C65C5C'],['More','dots-horizontal','#EEF1EF','#52635A']
];
function Brand(){return <View style={s.brandRow}><View style={s.brandMark}><MaterialCommunityIcons name="home-variant" size={22} color="#fff"/></View><Text style={s.brand}>Go <Text style={{color:ORANGE}}>Handy</Text></Text></View>}
// Photo sources: Pikwizard (customer lifestyle) and Ogle It (plumbing professional).
// The hero uses real photography with a gentle crossfade; all app controls remain native and interactive.
const heroScenes = [
 { image: 'https://thumbs.wbm.im/pw/medium/51e6378878a3178b660f5569ae582999.jpg', eyebrow: 'YOUR HOME, YOUR TIME', title: 'Book trusted help from your sofa.', copy: 'Find the right local professional in just a few taps.' },
 { image: 'https://www.ogleit.co.za/assets/hero-suppliers-HGOFpxtg.jpg', eyebrow: 'SKILLED PEOPLE. REAL RESULTS.', title: 'A great professional is on the way.', copy: 'From plumbing to everyday repairs, Go Handy gets it done.' }
];
function HeroCarousel(){
 const [active,setActive]=useState(0);
 const firstOpacity=useRef(new Animated.Value(1)).current;
 const secondOpacity=useRef(new Animated.Value(0)).current;
 useEffect(()=>{
  const timer=setInterval(()=>{
   const next=active===0?1:0;
   Animated.parallel([
    Animated.timing(firstOpacity,{toValue:next===0?1:0,duration:900,useNativeDriver:true}),
    Animated.timing(secondOpacity,{toValue:next===1?1:0,duration:900,useNativeDriver:true})
   ]).start();
   setActive(next);
  },5200);
  return ()=>clearInterval(timer);
 },[active,firstOpacity,secondOpacity]);
 return <View style={s.heroPhotoStage}>
  <Animated.Image source={{uri:heroScenes[0].image}} style={[s.heroPhoto,{opacity:firstOpacity}]} resizeMode="cover"/>
  <Animated.Image source={{uri:heroScenes[1].image}} style={[s.heroPhoto,{opacity:secondOpacity}]} resizeMode="cover"/>
  <View style={s.heroPhotoShade}/>
  <View style={s.heroPhotoCopy}>
   <Text style={s.heroPill}>{heroScenes[active].eyebrow}</Text>
   <Text style={s.heroTitle}>{heroScenes[active].title}</Text>
   <Text style={s.heroCopy}>{heroScenes[active].copy}</Text>
   <Link href="/explore" asChild><Pressable style={s.heroButton}><Text style={s.heroButtonText}>Explore professionals  ↗</Text></Pressable></Link>
  </View>
  <View style={s.heroDots}><View style={[s.heroDot,active===0&&s.heroDotActive]}/><View style={[s.heroDot,active===1&&s.heroDotActive]}/></View>
 </View>
}
function ProviderCard({initials,name,trade,rating,price,tone}:{initials:string;name:string;trade:string;rating:string;price:string;tone:string}){return <View style={s.providerCard}><View style={[s.avatar,{backgroundColor:tone}]}><Text style={s.avatarText}>{initials}</Text></View><View style={{flex:1}}><Text style={s.providerName}>{name}</Text><Text style={s.providerTrade}>{trade}</Text><Text style={s.rating}>★ {rating} · Sample listing</Text></View><Text style={s.price}>{price}</Text></View>}
export default function HomeScreen(){const [search,setSearch]=useState('');const openExplore=(category?:string)=>router.push({pathname:'/explore',params:{...(category?{category}:{}),...(search.trim()?{query:search.trim()}:{})}});return <View style={s.screen}><StatusBar barStyle="dark-content" backgroundColor="#F7FAF8"/><ScrollView contentContainerStyle={s.content}>
<View style={s.topbar}><Brand/><View style={s.topActions}><Text style={s.location}>⌖ Your local area</Text><Link href="/marketplace" style={s.marketLink}><Feather name="shopping-bag" size={13} color="#fff"/> Shop</Link></View></View>
<Text style={s.eyebrow}>YOUR LOCAL SERVICES MARKETPLACE</Text><Text style={s.greeting}>Hello there 👋</Text><Text style={s.subGreeting}>What do you need help with today?</Text>
<Pressable style={s.searchBox} onPress={()=>openExplore()}><Feather name="search" size={19} color="#819088"/><TextInput value={search} onChangeText={setSearch} onSubmitEditing={()=>openExplore()} returnKeyType="search" placeholder="Search services or professionals" placeholderTextColor="#9AA69F" style={s.searchInput}/><Pressable accessibilityRole="button" accessibilityLabel="Search" onPress={()=>openExplore()} hitSlop={10}><Feather name="arrow-right-circle" size={21} color={GREEN}/></Pressable></Pressable>
<View style={s.hero}><HeroCarousel/></View>
<View style={s.sectionHead}><Text style={s.sectionTitle}>Popular services</Text><Link href="/explore" style={s.seeAll}>View all →</Link></View>
<View style={s.categoryGrid}>{services.map(([name,icon,color,tint])=><Pressable key={name} onPress={()=>openExplore(name==="More"?undefined:name)} android_ripple={{color:"#DCEBE1",borderless:false}} style={s.category}><View style={[s.categoryIcon,{backgroundColor:color}]}><MaterialCommunityIcons name={icon as any} size={24} color={tint}/></View><Text style={s.categoryName}>{name}</Text></Pressable>)}</View>
<View style={s.sectionHead}><Text style={s.sectionTitle}>Recommended for you</Text><Text style={s.seeAll}>Nearby</Text></View>
<View style={s.providerCard}><View style={{flex:1}}><Text style={s.providerName}>Discover approved local artisans</Text><Text style={s.providerTrade}>Browse real services, profiles and starting prices.</Text></View><Link href="/explore" style={s.seeAll}>Explore →</Link></View>
<View style={s.providerCta}><View style={{flex:1}}><Text style={s.ctaTitle}>Are you a skilled professional?</Text><Text style={s.ctaCopy}>Join Go Handy and grow your business.</Text><Link href="/login" style={s.ctaLink}>Sign in to apply →</Link></View><MaterialCommunityIcons name="toolbox-outline" size={42} color={ORANGE}/></View>
<View style={s.trustRow}><Feather name="shield" size={18} color={GREEN}/><Text style={s.trustText}>Trusted professionals</Text><Feather name="credit-card" size={18} color={GREEN}/><Text style={s.trustText}>Secure payments</Text></View>
<Text style={s.footer}>GO HANDY · FIND · BOOK · GET IT DONE</Text>
</ScrollView><View style={s.tabbar}><Text style={s.tabActive}>⌂  Home</Text><Link href="/explore" style={s.tab}>Explore</Link><Link href="/login" style={s.tab}>Sign in</Link></View></View>}
const s=StyleSheet.create({
screen:{flex:1,backgroundColor:'#F7FAF8'},content:{paddingHorizontal:20,paddingTop:18,paddingBottom:22},topbar:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:25},topActions:{flexDirection:'row',alignItems:'center',gap:10},marketLink:{backgroundColor:GREEN,paddingHorizontal:12,paddingVertical:9,borderRadius:11,overflow:'hidden',color:'#fff',fontSize:10,fontWeight:'900'},brandRow:{flexDirection:'row',alignItems:'center',gap:8},brandMark:{height:36,width:36,borderRadius:12,backgroundColor:GREEN,alignItems:'center',justifyContent:'center'},brand:{fontSize:22,fontWeight:'900',color:DARK},location:{fontSize:11,fontWeight:'800',color:GREEN},eyebrow:{fontSize:9,fontWeight:'900',letterSpacing:1.25,color:'#8A9991'},greeting:{fontSize:26,fontWeight:'900',color:DARK,marginTop:7},subGreeting:{fontSize:13,color:'#75847D',marginTop:4,marginBottom:17},searchBox:{height:52,backgroundColor:'#fff',borderRadius:15,borderWidth:1,borderColor:'#E7EEE9',flexDirection:'row',alignItems:'center',paddingHorizontal:14,gap:10,marginBottom:18},searchInput:{flex:1,fontSize:12,color:DARK},hero:{borderRadius:23,marginBottom:25,overflow:'hidden',backgroundColor:DARK},heroPhotoStage:{height:330,position:'relative',justifyContent:'flex-end'},heroPhoto:{position:'absolute',top:0,left:0,right:0,bottom:0,width:'100%',height:'100%'},heroPhotoShade:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(5,28,19,0.52)'},heroPhotoCopy:{paddingHorizontal:19,paddingBottom:28,paddingTop:42,zIndex:2},heroPill:{fontSize:8,fontWeight:'900',letterSpacing:1,color:'#D4F1DD'},heroTitle:{fontSize:26,fontWeight:'900',lineHeight:31,color:'#fff',marginTop:11,maxWidth:290},heroCopy:{fontSize:12,color:'#F0F6F2',lineHeight:18,marginTop:7,maxWidth:285},heroButton:{marginTop:15,backgroundColor:ORANGE,borderRadius:11,paddingVertical:12,paddingHorizontal:15,alignSelf:'flex-start'},heroButtonText:{fontSize:10,fontWeight:'900',color:DARK},heroDots:{position:'absolute',right:17,bottom:17,flexDirection:'row',gap:6,zIndex:3},heroDot:{width:7,height:7,borderRadius:4,backgroundColor:'rgba(255,255,255,0.5)'},heroDotActive:{width:19,backgroundColor:'#fff'},sectionHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:13},sectionTitle:{fontSize:17,fontWeight:'900',color:DARK},seeAll:{fontSize:10,fontWeight:'800',color:GREEN},categoryGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',marginBottom:18},category:{width:'23%',alignItems:'center',marginBottom:15},categoryIcon:{width:55,height:55,borderRadius:17,alignItems:'center',justifyContent:'center',marginBottom:7},categoryName:{fontSize:9,fontWeight:'800',color:'#52635A'},providerCard:{backgroundColor:'#fff',borderRadius:17,padding:11,flexDirection:'row',alignItems:'center',gap:10,marginBottom:9,borderWidth:1,borderColor:'#EAF0EC'},avatar:{width:45,height:45,borderRadius:15,alignItems:'center',justifyContent:'center'},avatarText:{fontSize:13,fontWeight:'900',color:GREEN},providerName:{fontSize:11,fontWeight:'900',color:DARK},providerTrade:{fontSize:9,color:'#75847D',marginTop:3},rating:{fontSize:9,color:DARK,marginTop:5},price:{fontSize:10,fontWeight:'900',color:GREEN},providerCta:{marginTop:10,backgroundColor:'#EAF3ED',borderRadius:16,padding:15,flexDirection:'row',alignItems:'center'},ctaTitle:{fontSize:12,fontWeight:'900',color:DARK},ctaCopy:{fontSize:10,color:'#75847D',marginTop:4},ctaLink:{fontSize:10,fontWeight:'900',color:GREEN,marginTop:8},trustRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-around',marginTop:19,marginBottom:8},trustText:{fontSize:9,fontWeight:'800',color:'#52635A'},footer:{textAlign:'center',fontSize:8,fontWeight:'800',letterSpacing:1,color:'#A4B0A9',paddingVertical:18},tabbar:{height:60,backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#E8EEE9',flexDirection:'row',alignItems:'center',justifyContent:'space-around'},tab:{fontSize:10,color:'#8A9890'},tabActive:{fontSize:10,color:GREEN,fontWeight:'900'}
});