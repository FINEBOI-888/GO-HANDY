import { useState } from 'react';
import { Link, router } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

const GREEN = '#075B3B', DARK = '#12372B', ORANGE = '#F58A24';
export default function LoginScreen() {
  const [mode, setMode] = useState<'login'|'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  return <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <View style={s.brandRow}><View style={s.brandMark}><MaterialCommunityIcons name="home-variant" size={24} color="#fff"/></View><Text style={s.brand}>Go <Text style={{color:ORANGE}}>Handy</Text></Text></View>
      <View style={s.hero}><Text style={s.eyebrow}>YOUR EVERYDAY HELP, ALL IN ONE PLACE</Text><Text style={s.heroTitle}>Get things done. The handy way.</Text><Text style={s.heroCopy}>Discover trusted local services and shop for the things you need to fix, improve and care for your home.</Text><View style={s.heroIcons}><View style={s.heroIcon}><Feather name="tool" size={19} color="#fff"/></View><View style={s.heroIcon}><Feather name="shopping-bag" size={19} color="#fff"/></View><View style={s.heroIcon}><Feather name="shield-check" size={19} color="#fff"/></View></View></View>
      <View style={s.formCard}>
        <Text style={s.title}>{mode === 'login' ? 'Welcome back' : 'Create your account'}</Text><Text style={s.subtitle}>{mode === 'login' ? 'Sign in to continue to Go Handy.' : 'Join Go Handy and make everyday tasks easier.'}</Text>
        <View style={s.switcher}><Pressable onPress={()=>setMode('login')} style={[s.switchTab,mode==='login'&&s.switchActive]}><Text style={[s.switchText,mode==='login'&&s.switchTextActive]}>Log in</Text></Pressable><Pressable onPress={()=>setMode('register')} style={[s.switchTab,mode==='register'&&s.switchActive]}><Text style={[s.switchText,mode==='register'&&s.switchTextActive]}>Create account</Text></Pressable></View>
        {mode==='register' && <><Text style={s.label}>Full name</Text><View style={s.field}><Feather name="user" size={17} color="#8A9991"/><TextInput value={name} onChangeText={setName} placeholder="Enter your full name" placeholderTextColor="#9AA69F" style={s.input}/></View></>}
        <Text style={s.label}>Email address</Text><View style={s.field}><Feather name="mail" size={17} color="#8A9991"/><TextInput value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor="#9AA69F" autoCapitalize="none" keyboardType="email-address" style={s.input}/></View>
        <Text style={s.label}>Password</Text><View style={s.field}><Feather name="lock" size={17} color="#8A9991"/><TextInput value={password} onChangeText={setPassword} placeholder="Enter your password" placeholderTextColor="#9AA69F" secureTextEntry={!showPassword} style={s.input}/><Pressable onPress={()=>setShowPassword(!showPassword)}><Feather name={showPassword?'eye-off':'eye'} size={17} color="#8A9991"/></Pressable></View>
        {mode==='login' && <Pressable style={s.forgot}><Text style={s.forgotText}>Forgot password?</Text></Pressable>}
        <Pressable style={s.primary} onPress={()=>router.replace('/')}><Text style={s.primaryText}>{mode==='login'?'Log in':'Create account'}</Text><Feather name="arrow-right" size={17} color={DARK}/></Pressable>
        <Text style={s.disclaimer}>Preview only: account creation, password reset and secure sign-in will be connected to the authentication service before launch. Do not enter a real password here yet.</Text>
        <Text style={s.terms}>By continuing, you agree to Go Handy’s Terms of Service and Privacy Policy.</Text>
      </View>
      <Text style={s.footer}>GO HANDY  ·  FIND  ·  SHOP  ·  GET IT DONE</Text>
    </ScrollView>
  </KeyboardAvoidingView>;
}
const s=StyleSheet.create({
 page:{flex:1,backgroundColor:'#F7FAF8'},content:{padding:22,paddingTop:30,paddingBottom:35,maxWidth:620,width:'100%',alignSelf:'center'},
 brandRow:{flexDirection:'row',alignItems:'center',gap:9,marginBottom:23},brandMark:{width:39,height:39,borderRadius:13,backgroundColor:GREEN,alignItems:'center',justifyContent:'center'},brand:{fontSize:23,fontWeight:'900',color:DARK},
 hero:{backgroundColor:GREEN,borderRadius:22,padding:21,marginBottom:20},eyebrow:{fontSize:9,fontWeight:'900',letterSpacing:1.1,color:'#CDE8D7'},heroTitle:{fontSize:27,lineHeight:32,fontWeight:'900',color:'#fff',marginTop:10,maxWidth:390},heroCopy:{fontSize:12,lineHeight:19,color:'#DCEDE3',marginTop:8,maxWidth:420},heroIcons:{flexDirection:'row',gap:10,marginTop:17},heroIcon:{width:38,height:38,borderRadius:12,backgroundColor:'#FFFFFF22',alignItems:'center',justifyContent:'center'},
 formCard:{backgroundColor:'#fff',borderRadius:21,padding:20,borderWidth:1,borderColor:'#E8EEE9'},title:{fontSize:23,fontWeight:'900',color:DARK},subtitle:{fontSize:12,color:'#75847D',marginTop:5,marginBottom:17},switcher:{flexDirection:'row',backgroundColor:'#F1F5F2',borderRadius:12,padding:4,marginBottom:17},switchTab:{flex:1,padding:11,borderRadius:9,alignItems:'center'},switchActive:{backgroundColor:'#fff',elevation:1},switchText:{fontSize:11,fontWeight:'800',color:'#7D8A83'},switchTextActive:{color:GREEN},
 label:{fontSize:11,fontWeight:'800',color:DARK,marginBottom:7,marginTop:9},field:{height:49,borderWidth:1,borderColor:'#E3EAE5',borderRadius:12,paddingHorizontal:13,flexDirection:'row',alignItems:'center',gap:10},input:{flex:1,fontSize:12,color:DARK,outlineStyle:'none' as any},forgot:{alignSelf:'flex-end',marginTop:11},forgotText:{fontSize:10,fontWeight:'800',color:GREEN},primary:{height:51,backgroundColor:ORANGE,borderRadius:13,marginTop:19,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9},primaryText:{fontSize:12,fontWeight:'900',color:DARK},disclaimer:{fontSize:10,lineHeight:15,color:'#80612F',backgroundColor:'#FFF6E8',padding:11,borderRadius:10,marginTop:13},terms:{fontSize:9,lineHeight:15,color:'#89958E',textAlign:'center',marginTop:14},footer:{fontSize:8,fontWeight:'800',letterSpacing:1,color:'#A4B0A9',textAlign:'center',marginTop:20}
});