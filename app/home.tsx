import { Link, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { Animated, ImageBackground, ScrollView, StyleSheet, Text, TextInput, View, Pressable, StatusBar } from 'react-native';

const GREEN='#075B3B', DARK='#12372B', ORANGE='#F58A24';
const services=[
 {name:'Electrical',photo:'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=640&q=85',tone:'#D98213'},
 {name:'Plumbing',photo:'https://images.unsplash.com/photo-1607472586893-edb57bdc0e39?w=640&q=85',tone:'#2685C7'},
 {name:'Cleaning',photo:'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=640&q=85',tone:'#32945A'},
 {name:'Carpentry',photo:'https://images.unsplash.com/photo-1504148455328-c376907d081c?w=640&q=85',tone:'#A86B32'},
 {name:'AC Repair',photo:'https://images.unsplash.com/photo-1631545806609-6e5a5c2e6b4b?w=640&q=85',tone:'#258B91'},
 {name:'Painting',photo:'https://images.unsplash.com/photo-1562259949-e8e7689d7828?w=640&q=85',tone:'#8951B8'},
 {name:'Moving',photo:'https://images.unsplash.com/photo-1600518464441-34d5a6f8b5c4?w=640&q=85',tone:'#C65C5C'},
 {name:'More',photo:'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=640&q=85',tone:'#52635A'}
];
function Brand(){return <View style={s.brandRow}><View style={s.brandMark}><MaterialCommunityIcons name="home-variant" size={22} color="#fff"/></View><Text style={s.brand}>Go <Text style={{color:ORANGE}}>Handy</Text></Text></View>}
const heroScenes = [
 {image:'https://thumbs.wbm.im/pw/medium/51e6378878a3178b660f5569ae582999.jpg',eyebrow:'YOUR HOME, YOUR TIME',title:'Book trusted help from your sofa.',copy:'Find the right local professional in just a few taps.',position:'center'},
 {image:'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=1800&q=90',eyebrow:'SKILLED PEOPLE. REAL RESULTS.',title:'Meet the people who get it done.',copy:'Discover skilled local professionals ready to help.',position:'center'},
 {image:'https://images.unsplash.com/photo-1607472586893-edb57bdc0e39?w=1800&q=90',eyebrow:'FROM REQUEST TO DONE',title:'Your home is in good hands.',copy:'Book a service, follow the progress and get back to your day.',position:'center'}
];
function HeroCarousel(){
 const [active,setActive]=useState(0);
 const imageOpacity=useRef(heroScenes.map((_,i)=>new Animated.Value(i===0?1:0))).current;
 const copyOpacity=useRef(new Animated.Value(1)).current;
 const copyY=useRef(new Animated.Value(0)).current;
 useEffect(()=>{
  const timer=setInterval(()=>{
   const next=(active+1)%heroScenes.length;
   Animated.parallel([
    ...imageOpacity.map((value,i)=>Animated.timing(value,{toValue:i===next?1:0,duration:1250,useNativeDriver:true})),
    Animated.sequence([
     Animated.parallel([Animated.timing(copyOpacity,{toValue:0,duration:260,useNativeDriver:true}),Animated.timing(copyY,{toValue:8,duration:260,useNativeDriver:true})]),
     Animated.timing(copyY,{toValue:0,duration:0,useNativeDriver:true}),
     Animated.timing(copyOpacity,{toValue:1,duration:520,useNativeDriver:true})
    ])
   ]).start();
   setActive(next);
  },6500);
  return ()=>clearInterval(timer);
 },[active,imageOpacity,copyOpacity,copyY]);
 return <View style={s.heroPhotoStage}>
  {heroScenes.map((scene,i)=><Animated.Image key={scene.image} source={{uri:scene.image}} style={[s.heroPhoto,{opacity:imageOpacity[i]}]} resizeMode="cover"/>)}
  <View style={s.heroPhotoShade}/>
  <Animated.View style={[s.heroPhotoCopy,{opacity:copyOpacity,transform:[{translateY:copyY}]}]}>
   <Text style={s.heroPill}>{heroScenes[active].eyebrow}</Text>
   <Text style={s.heroTitle}>{heroScenes[active].title}</Text>
   <Text style={s.heroCopy}>{heroScenes[active].copy}</Text>
   <Link href="/explore" asChild><Pressable style={s.heroButton}><Text style={s.heroButtonText}>Explore professionals  ↗</Text></Pressable></Link>
  </Animated.View>
  <View style={s.heroDots}>{heroScenes.map((scene,i)=><View key={scene.eyebrow} style={[s.heroDot,active===i&&s.heroDotActive]}/>)}</View>
 </View>
}
export default function HomeScreen(){const [search,setSearch]=useState('');const openExplore=(category?:string)=>router.push({pathname:'/explore',params:{...(category?{category}:{}),...(search.trim()?{query:search.trim()}:{})}});return <View style={s.screen}><StatusBar barStyle="dark-content" backgroundColor="#F7FAF8"/><ScrollView contentContainerStyle={s.content}>
<View style={s.topbar}><Brand/><View style={s.topActions}><Text style={s.location}>⌖ Your local area</Text><Link href="/marketplace" style={s.marketLink}><Feather name="shopping-bag" size={13} color="#fff"/> Shop</Link></View></View>
<Text style={s.eyebrow}>YOUR LOCAL SERVICES MARKETPLACE</Text><Text style={s.greeting}>Hello there 👋</Text><Text style={s.subGreeting}>What do you need help with today?</Text>
<Pressable style={s.searchBox} onPress={()=>openExplore()}><Feather name="search" size={19} color="#819088"/><TextInput value={search} onChangeText={setSearch} onSubmitEditing={()=>openExplore()} returnKeyType="search" placeholder="Search services or professionals" placeholderTextColor="#9AA69F" style={s.searchInput}/><Pressable accessibilityRole="button" accessibilityLabel="Search" onPress={()=>openExplore()} hitSlop={10}><Feather name="arrow-right-circle" size={21} color={GREEN}/></Pressable></Pressable>
<View style={s.hero}><HeroCarousel/></View>
<View style={s.sectionHead}><Text style={s.sectionTitle}>Popular services</Text><Link href="/explore" style={s.seeAll}>View all →</Link></View>
<View style={s.categoryGrid}>{services.map(item=><Pressable key={item.name} onPress={()=>openExplore(item.name==='More'?undefined:item.name)} android_ripple={{color:'#DCEBE1'}} style={s.category}><ImageBackground source={{uri:item.photo}} imageStyle={s.categoryPhoto} style={s.categoryImage}><View style={s.categoryShade}/><Text style={s.categoryName}>{item.name}</Text></ImageBackground></Pressable>)}</View>
<View style={s.sectionHead}><Text style={s.sectionTitle}>Recommended for you</Text><Text style={s.seeAll}>Nearby</Text></View>
<View style={s.providerCard}><View style={{flex:1}}><Text style={s.providerName}>Discover approved local artisans</Text><Text style={s.providerTrade}>Browse real services, profiles and starting prices.</Text></View><Link href="/explore" style={s.seeAll}>Explore →</Link></View>
<View style={s.providerCta}><View style={{flex:1}}><Text style={s.ctaTitle}>Are you a skilled professional?</Text><Text style={s.ctaCopy}>Join Go Handy and grow your business.</Text><Link href="/login" style={s.ctaLink}>Sign in to apply →</Link></View><MaterialCommunityIcons name="toolbox-outline" size={42} color={ORANGE}/></View>
<View style={s.trustRow}><Feather name="shield" size={18} color={GREEN}/><Text style={s.trustText}>Trusted professionals</Text><Feather name="credit-card" size={18} color={GREEN}/><Text style={s.trustText}>Secure payments</Text></View>
<Text style={s.footer}>GO HANDY · FIND · BOOK · GET IT DONE</Text>
</ScrollView><View style={s.tabbar}><Text style={s.tabActive}>⌂  Home</Text><Link href="/explore" style={s.tab}>Explore</Link><Link href="/login" style={s.tab}>Sign in</Link></View></View>}
const s=StyleSheet.create({
screen:{flex:1,backgroundColor:'#F7FAF8'},content:{paddingHorizontal:20,paddingTop:18,paddingBottom:22},topbar:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:25},topActions:{flexDirection:'row',alignItems:'center',gap:10},marketLink:{backgroundColor:GREEN,paddingHorizontal:12,paddingVertical:9,borderRadius:11,overflow:'hidden',color:'#fff',fontSize:10,fontWeight:'900'},brandRow:{flexDirection:'row',alignItems:'center',gap:8},brandMark:{height:36,width:36,borderRadius:12,backgroundColor:GREEN,alignItems:'center',justifyContent:'center'},brand:{fontSize:22,fontWeight:'900',color:DARK},location:{fontSize:11,fontWeight:'800',color:GREEN},eyebrow:{fontSize:9,fontWeight:'900',letterSpacing:1.25,color:'#8A9991'},greeting:{fontSize:26,fontWeight:'900',color:DARK,marginTop:7},subGreeting:{fontSize:13,color:'#75847D',marginTop:4,marginBottom:17},searchBox:{height:52,backgroundColor:'#fff',borderRadius:15,borderWidth:1,borderColor:'#E7EEE9',flexDirection:'row',alignItems:'center',paddingHorizontal:14,gap:10,marginBottom:18},searchInput:{flex:1,fontSize:12,color:DARK},hero:{borderRadius:23,marginBottom:25,overflow:'hidden',backgroundColor:DARK},heroPhotoStage:{height:350,position:'relative',justifyContent:'flex-end'},heroPhoto:{position:'absolute',top:0,left:0,right:0,bottom:0,width:'100%',height:'100%'},heroPhotoShade:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(5,28,19,0.43)'},heroPhotoCopy:{paddingHorizontal:22,paddingBottom:31,paddingTop:42,zIndex:2},heroPill:{fontSize:8,fontWeight:'900',letterSpacing:1.2,color:'#D4F1DD'},heroTitle:{fontSize:29,fontWeight:'900',lineHeight:34,color:'#fff',marginTop:12,maxWidth:320},heroCopy:{fontSize:13,color:'#F0F6F2',lineHeight:19,marginTop:8,maxWidth:310},heroButton:{marginTop:17,backgroundColor:ORANGE,borderRadius:12,paddingVertical:13,paddingHorizontal:17,alignSelf:'flex-start'},heroButtonText:{fontSize:11,fontWeight:'900',color:DARK},heroDots:{position:'absolute',right:18,bottom:19,flexDirection:'row',gap:7,zIndex:3},heroDot:{width:7,height:7,borderRadius:4,backgroundColor:'rgba(255,255,255,0.55)'},heroDotActive:{width:21,backgroundColor:'#fff'},sectionHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:13},sectionTitle:{fontSize:17,fontWeight:'900',color:DARK},seeAll:{fontSize:10,fontWeight:'800',color:GREEN},categoryGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',marginBottom:18},category:{width:'48.5%',height:112,marginBottom:11,borderRadius:17,overflow:'hidden'},categoryImage:{flex:1,justifyContent:'flex-end',padding:12},categoryPhoto:{borderRadius:17},categoryShade:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(7,34,24,0.30)'},categoryName:{fontSize:13,fontWeight:'900',color:'#fff',textShadowColor:'rgba(0,0,0,0.5)',textShadowRadius:5},providerCard:{backgroundColor:'#fff',borderRadius:17,padding:13,flexDirection:'row',alignItems:'center',gap:10,marginBottom:9,borderWidth:1,borderColor:'#EAF0EC'},providerName:{fontSize:11,fontWeight:'900',color:DARK},providerTrade:{fontSize:9,color:'#75847D',marginTop:3},providerCta:{marginTop:10,backgroundColor:'#EAF3ED',borderRadius:16,padding:15,flexDirection:'row',alignItems:'center'},ctaTitle:{fontSize:12,fontWeight:'900',color:DARK},ctaCopy:{fontSize:10,color:'#75847D',marginTop:4},ctaLink:{fontSize:10,fontWeight:'900',color:GREEN,marginTop:8},trustRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-around',marginTop:19,marginBottom:8},trustText:{fontSize:9,fontWeight:'800',color:'#52635A'},footer:{textAlign:'center',fontSize:8,fontWeight:'800',letterSpacing:1,color:'#A4B0A9',paddingVertical:18},tabbar:{height:60,backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#E8EEE9',flexDirection:'row',alignItems:'center',justifyContent:'space-around'},tab:{fontSize:10,color:'#8A9890'},tabActive:{fontSize:10,color:GREEN,fontWeight:'900'}
});
