import { useCallback, useEffect, useState } from 'react';
import { Link, router } from 'expo-router';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../src/lib/supabase';

const GREEN = '#075B3B';
const DARK = '#12372B';

type Application = {
  id: string;
  user_id: string;
  legal_name: string;
  phone: string;
  provider_type: string;
  business_name: string | null;
  trade_category: string;
  experience_years: number;
  state: string;
  city: string;
  service_areas: string[];
  bio: string;
  status: string;
  review_notes: string | null;
  created_at: string;
};
type ProviderDocument = {
  id: string;
  application_id: string;
  document_type: string;
  object_path: string;
  file_name: string;
  mime_type: string;
  status: string;
  reviewer_notes: string | null;
  created_at: string;
};

const labels: Record<string,string> = {
  government_id: 'Government-issued ID',
  proof_of_address: 'Proof of address',
  cac_certificate: 'CAC certificate',
  trade_certificate: 'Trade / professional certificate',
  nemsa_certificate: 'NEMSA certificate',
  portfolio: 'Portfolio',
  business_logo: 'Business logo',
  other: 'Other supporting document',
};

export default function AdminProviderReviewScreen() {
  const [applications,setApplications] = useState<Application[]>([]);
  const [documents,setDocuments] = useState<ProviderDocument[]>([]);
  const [notes,setNotes] = useState<Record<string,string>>({});
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState<string|null>(null);
  const [filter,setFilter] = useState('pending_review');

  const load = useCallback(async () => {
    if (!supabase) { setLoading(false); return; }
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) { router.replace('/login'); return; }
    const { data: profile, error: profileError } = await supabase
      .from('profiles').select('role').eq('id',auth.user.id).maybeSingle();
    if (profileError || profile?.role !== 'admin') {
      Alert.alert('Administrator access required','This area is restricted to Go Handy administrators.');
      router.replace('/home');
      return;
    }

    const [{ data: apps,error:appsError },{ data: docs,error:docsError }] = await Promise.all([
      supabase.from('provider_applications').select('id,user_id,legal_name,phone,provider_type,business_name,trade_category,experience_years,state,city,service_areas,bio,status,review_notes,created_at')
        .order('created_at',{ascending:false}).limit(100),
      supabase.from('provider_documents').select('id,application_id,document_type,object_path,file_name,mime_type,status,reviewer_notes,created_at')
        .order('created_at',{ascending:false}).limit(500),
    ]);
    if (appsError) Alert.alert('Applications unavailable',appsError.message);
    if (docsError) Alert.alert('Documents unavailable',docsError.message);
    setApplications((apps||[]) as Application[]);
    setDocuments((docs||[]) as ProviderDocument[]);
    setLoading(false);
  },[]);

  useEffect(()=>{ void load(); },[load]);

  async function openDocument(doc: ProviderDocument) {
    if (!supabase) return;
    setBusy(doc.id);
    const { data,error } = await supabase.storage.from('provider-verification').createSignedUrl(doc.object_path,300);
    setBusy(null);
    if (error || !data?.signedUrl) {
      Alert.alert('Document unavailable',error?.message || 'Could not create a secure document link.');
      return;
    }
    try { await Linking.openURL(data.signedUrl); }
    catch { Alert.alert('Cannot open document','Use a browser that can open the selected file type.'); }
  }

  async function reviewDocument(doc: ProviderDocument,status:'under_review'|'accepted'|'rejected') {
    if (!supabase) return;
    setBusy(doc.id);
    const { error } = await supabase.rpc('review_provider_document',{
      p_document_id:doc.id,
      p_status:status,
      p_notes:notes['doc:'+doc.id] || null,
    });
    setBusy(null);
    if (error) Alert.alert('Could not update document',error.message);
    else { Alert.alert('Document updated','The verification document status has been saved.'); await load(); }
  }

  async function decide(application: Application,decision:'approved'|'rejected'|'needs_more_information') {
    if (!supabase) return;
    const note = notes[application.id] || null;
    if (decision !== 'approved' && !note?.trim()) {
      Alert.alert('Review note required','Add a short note explaining why this application is being returned or rejected.');
      return;
    }
    setBusy(application.id);
    const { error } = await supabase.rpc('review_provider_application',{
      p_application_id:application.id,
      p_decision:decision,
      p_notes:note,
    });
    setBusy(null);
    if (error) Alert.alert('Could not complete review',error.message);
    else {
      Alert.alert('Application updated',decision==='approved'?'The artisan is now approved and can access the provider workspace.':decision==='rejected'?'The application was rejected. The applicant can correct it and resubmit.':'The applicant can update the requested information and submit again.');
      await load();
    }
  }

  const filtered = applications.filter(app => filter==='all' || app.status===filter);
  const counts = {
    pending_review:applications.filter(x=>x.status==='pending_review').length,
    needs_more_information:applications.filter(x=>x.status==='needs_more_information').length,
    rejected:applications.filter(x=>x.status==='rejected').length,
  };

  if (loading) return <View style={s.center}><ActivityIndicator color={GREEN}/></View>;

  return <View style={s.page}>
    <ScrollView contentContainerStyle={s.content}>
      <Link href="/home" style={s.back}>‹ Go Handy</Link>
      <Text style={s.kicker}>GO HANDY · ADMINISTRATION</Text>
      <Text style={s.title}>Artisan application review</Text>
      <Text style={s.subtitle}>Review applicant details and private verification documents before approving provider access.</Text>

      <View style={s.stats}>
        <View style={s.stat}><Text style={s.statValue}>{counts.pending_review}</Text><Text style={s.statLabel}>Awaiting review</Text></View>
        <View style={s.stat}><Text style={s.statValue}>{counts.needs_more_information}</Text><Text style={s.statLabel}>Returned</Text></View>
        <View style={s.stat}><Text style={s.statValue}>{counts.rejected}</Text><Text style={s.statLabel}>Rejected</Text></View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
        {['pending_review','needs_more_information','rejected','all'].map(value=>(
          <Pressable key={value} onPress={()=>setFilter(value)} style={[s.filter,filter===value&&s.filterActive]}>
            <Text style={[s.filterText,filter===value&&s.filterTextActive]}>{value==='all'?'All':value.replaceAll('_',' ')}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {filtered.length===0 ? <View style={s.empty}><Feather name="clipboard" size={28} color="#8A9991"/><Text style={s.emptyTitle}>No applications in this view</Text><Text style={s.subtitle}>New provider applications will appear here.</Text></View> : filtered.map(app=>{
        const appDocs = documents.filter(doc=>doc.application_id===app.id);
        return <View key={app.id} style={s.card}>
          <View style={s.cardTop}>
            <View style={{flex:1}}>
              <Text style={s.applicant}>{app.legal_name}</Text>
              <Text style={s.subline}>{app.provider_type==='business'?(app.business_name||'Business applicant'):'Individual artisan'} · {app.trade_category}</Text>
              <Text style={s.subline}>{app.city}, {app.state} · {app.experience_years} years experience</Text>
              <Text style={s.subline}>{app.phone}</Text>
            </View>
            <Text style={s.status}>{app.status.replaceAll('_',' ')}</Text>
          </View>
          <Text style={s.bio}>{app.bio}</Text>
          <Text style={s.areas}>Service areas: {app.service_areas?.join(', ')||'Not supplied'}</Text>
          {app.review_notes ? <Text style={s.reviewNote}>Previous note: {app.review_notes}</Text> : null}

          <Text style={s.section}>Verification documents</Text>
          {appDocs.length===0 ? <Text style={s.muted}>No documents uploaded.</Text> : appDocs.map(doc=>(
            <View key={doc.id} style={s.document}>
              <View style={{flex:1}}>
                <Text style={s.docName}>{labels[doc.document_type]||doc.document_type}</Text>
                <Text style={s.muted}>{doc.file_name} · {doc.status.replaceAll('_',' ')}</Text>
                {doc.reviewer_notes ? <Text style={s.reviewNote}>{doc.reviewer_notes}</Text> : null}
              </View>
              <Pressable disabled={busy===doc.id} style={s.openButton} onPress={()=>void openDocument(doc)}>
                {busy===doc.id ? <ActivityIndicator color={GREEN}/> : <Feather name="external-link" size={15} color={GREEN}/>}
              </Pressable>
              <View style={s.documentActions}>
                <Pressable disabled={busy===doc.id} onPress={()=>void reviewDocument(doc,'accepted')} style={s.smallAction}><Text style={s.smallText}>Accept</Text></Pressable>
                <Pressable disabled={busy===doc.id} onPress={()=>void reviewDocument(doc,'rejected')} style={s.smallReject}><Text style={s.smallRejectText}>Reject</Text></Pressable>
              </View>
            </View>
          ))}

          <Text style={s.label}>Review note</Text>
          <TextInput value={notes[app.id]||''} onChangeText={value=>setNotes(old=>({...old,[app.id]:value}))} multiline style={s.input} placeholder="Explain requested corrections or rejection reason" />
          <View style={s.decisions}>
            <Pressable disabled={busy===app.id} onPress={()=>void decide(app,'approved')} style={s.approve}>
              {busy===app.id ? <ActivityIndicator color="#fff"/> : <Text style={s.approveText}>Approve artisan</Text>}
            </Pressable>
            <Pressable disabled={busy===app.id} onPress={()=>void decide(app,'needs_more_information')} style={s.return}>
              <Text style={s.returnText}>Request changes</Text>
            </Pressable>
            <Pressable disabled={busy===app.id} onPress={()=>void decide(app,'rejected')} style={s.reject}>
              <Text style={s.rejectText}>Reject</Text>
            </Pressable>
          </View>
        </View>;
      })}
    </ScrollView>
    <View style={s.nav}>
      <Text style={s.navActive}>Application review</Text>
      <Link href="/home" style={s.navText}>Public app</Link>
    </View>
  </View>;
}

const s=StyleSheet.create({
  page:{flex:1,backgroundColor:'#F7FAF8'},
  content:{padding:20,paddingTop:48,paddingBottom:32,maxWidth:850,width:'100%',alignSelf:'center'},
  center:{flex:1,alignItems:'center',justifyContent:'center'},
  back:{color:GREEN,fontSize:11,fontWeight:'900',marginBottom:20},
  kicker:{fontSize:9,fontWeight:'900',letterSpacing:1.3,color:'#839188'},
  title:{fontSize:27,fontWeight:'900',color:DARK,marginTop:7},
  subtitle:{fontSize:11,lineHeight:17,color:'#75847D',marginTop:6,marginBottom:14},
  stats:{flexDirection:'row',gap:8,marginTop:7},
  stat:{flex:1,backgroundColor:'#fff',borderWidth:1,borderColor:'#E8EEE9',borderRadius:12,padding:11},
  statValue:{fontSize:19,fontWeight:'900',color:GREEN},
  statLabel:{fontSize:8,color:'#75847D',marginTop:4},
  filters:{gap:7,paddingVertical:14},
  filter:{paddingHorizontal:12,paddingVertical:9,borderRadius:18,backgroundColor:'#fff',borderWidth:1,borderColor:'#E5ECE7'},
  filterActive:{backgroundColor:GREEN,borderColor:GREEN},
  filterText:{fontSize:9,fontWeight:'800',color:'#65756C',textTransform:'capitalize'},
  filterTextActive:{color:'#fff'},
  card:{backgroundColor:'#fff',borderWidth:1,borderColor:'#E8EEE9',borderRadius:15,padding:14,marginBottom:12},
  cardTop:{flexDirection:'row',alignItems:'flex-start',gap:12},
  applicant:{fontSize:14,fontWeight:'900',color:DARK},
  subline:{fontSize:9,color:'#75847D',marginTop:4},
  status:{fontSize:8,fontWeight:'900',color:GREEN,textTransform:'capitalize'},
  bio:{fontSize:10,lineHeight:16,color:DARK,marginTop:12},
  areas:{fontSize:9,color:'#75847D',marginTop:7},
  reviewNote:{fontSize:9,lineHeight:14,color:'#A03A32',marginTop:6},
  section:{fontSize:12,fontWeight:'900',color:DARK,marginTop:15,marginBottom:7},
  document:{borderTopWidth:1,borderTopColor:'#EEF2EF',paddingVertical:10,flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8},
  docName:{fontSize:10,fontWeight:'900',color:DARK},
  muted:{fontSize:8,color:'#75847D',marginTop:3},
  openButton:{padding:9,backgroundColor:'#EAF3ED',borderRadius:9},
  documentActions:{flexDirection:'row',gap:6},
  smallAction:{paddingHorizontal:9,paddingVertical:7,borderRadius:8,backgroundColor:'#EAF3ED'},
  smallText:{fontSize:8,fontWeight:'900',color:GREEN},
  smallReject:{paddingHorizontal:9,paddingVertical:7,borderRadius:8,backgroundColor:'#FCEDEC'},
  smallRejectText:{fontSize:8,fontWeight:'900',color:'#A03A32'},
  label:{fontSize:9,fontWeight:'900',color:DARK,marginTop:13,marginBottom:6},
  input:{minHeight:65,borderWidth:1,borderColor:'#E5ECE7',backgroundColor:'#FAFCFA',borderRadius:10,padding:10,fontSize:10,color:DARK,textAlignVertical:'top'},
  decisions:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:12},
  approve:{backgroundColor:GREEN,padding:11,borderRadius:9,flex:1,minWidth:105,alignItems:'center'},
  approveText:{fontSize:9,fontWeight:'900',color:'#fff'},
  return:{backgroundColor:'#FFF4E8',padding:11,borderRadius:9,flex:1,minWidth:105,alignItems:'center'},
  returnText:{fontSize:9,fontWeight:'900',color:'#9A5A13'},
  reject:{backgroundColor:'#FCEDEC',padding:11,borderRadius:9,flex:1,minWidth:75,alignItems:'center'},
  rejectText:{fontSize:9,fontWeight:'900',color:'#A03A32'},
  empty:{alignItems:'center',padding:35,gap:8},
  emptyTitle:{fontSize:15,fontWeight:'900',color:DARK},
  nav:{height:60,backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#E8EEE9',flexDirection:'row',alignItems:'center',justifyContent:'space-around'},
  navText:{fontSize:10,color:'#809087'},
  navActive:{fontSize:10,color:GREEN,fontWeight:'900'},
});
