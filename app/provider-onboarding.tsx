import { useEffect, useState } from 'react';
import { Link, router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from '../src/lib/supabase';

const GREEN='#075B3B',DARK='#12372B',ORANGE='#F58A24';
const trades=['Plumbing','Electrical','Cleaning','Carpentry','AC Repair','Painting','Welding','Tiling','Appliance Repair','Moving','Solar Installation','Other'];
const states=['Abia','Adamawa','Akwa Ibom','Anambra','Bauchi','Bayelsa','Benue','Borno','Cross River','Delta','Ebonyi','Edo','Ekiti','Enugu','FCT','Gombe','Imo','Jigawa','Kaduna','Kano','Katsina','Kebbi','Kogi','Kwara','Lagos','Nasarawa','Niger','Ogun','Ondo','Osun','Oyo','Plateau','Rivers','Sokoto','Taraba','Yobe','Zamfara'];
const documentTypes=[
  {key:'government_id',label:'Government-issued ID',required:true},
  {key:'proof_of_address',label:'Proof of address',required:true},
  {key:'cac_certificate',label:'CAC registration (business providers)',required:false},
  {key:'trade_certificate',label:'Trade / professional qualification',required:false},
  {key:'nemsa_certificate',label:'NEMSA certificate (electrical work, where applicable)',required:false},
  {key:'portfolio',label:'Portfolio or work samples',required:false}
];

export default function ProviderOnboardingScreen(){
  const [userId,setUserId]=useState('');
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [application,setApplication]=useState<any>(null);
  const [docs,setDocs]=useState<any[]>([]);
  const [legalName,setLegalName]=useState('');
  const [phone,setPhone]=useState('');
  const [providerType,setProviderType]=useState<'individual'|'business'>('individual');
  const [businessName,setBusinessName]=useState('');
  const [trade,setTrade]=useState('Plumbing');
  const [experience,setExperience]=useState('1');
  const [state,setState]=useState('Rivers');
  const [city,setCity]=useState('Port Harcourt');
  const [areas,setAreas]=useState('Port Harcourt');
  const [bio,setBio]=useState('');
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');

  async function load(){
    if(!supabase){setError('The application service is not configured.');setLoading(false);return;}
    const {data:auth}=await supabase.auth.getUser();
    if(!auth.user){router.replace('/login');return;}
    setUserId(auth.user.id);
    const [profile,app]=await Promise.all([
      supabase.from('profiles').select('full_name,phone,provider_status').eq('id',auth.user.id).maybeSingle(),
      supabase.from('provider_applications').select('*').eq('user_id',auth.user.id).maybeSingle()
    ]);
    if(profile.data){setLegalName(profile.data.full_name||'');setPhone(profile.data.phone||'');}
    if(app.data){
      setApplication(app.data);setLegalName(app.data.legal_name||profile.data?.full_name||'');setPhone(app.data.phone||'');
      setProviderType(app.data.provider_type||'individual');setBusinessName(app.data.business_name||'');setTrade(app.data.trade_category||'Plumbing');
      setExperience(String(app.data.experience_years??1));setState(app.data.state||'Rivers');setCity(app.data.city||'Port Harcourt');
      setAreas((app.data.service_areas||[]).join(', '));setBio(app.data.bio||'');
      const {data:documents}=await supabase.from('provider_documents').select('id,document_type,file_name,status,created_at').eq('application_id',app.data.id).order('created_at',{ascending:false});
      setDocs(documents||[]);
    }
    setLoading(false);
  }
  useEffect(()=>{void load();},[]);

  async function saveApplication(){
    if(!supabase||!userId)return;
    setError('');setNotice('');
    if(!legalName.trim()||!phone.trim()||!city.trim()||!state.trim()||!bio.trim()){setError('Please complete the required fields before submitting.');return;}
    if(providerType==='business'&&!businessName.trim()){setError('Enter the registered or trading business name.');return;}
    const areasList=areas.split(',').map(x=>x.trim()).filter(Boolean);
    if(!areasList.length){setError('Add at least one service area.');return;}
    setSaving(true);
    const payload={user_id:userId,legal_name:legalName.trim(),phone:phone.trim(),provider_type:providerType,business_name:providerType==='business'?businessName.trim():null,trade_category:trade,experience_years:Math.max(0,Math.min(60,Number(experience)||0)),state,city:city.trim(),service_areas:areasList,bio:bio.trim(),status:'pending_review'};
    const result=application
      ? await supabase.from('provider_applications').update({...payload,updated_at:new Date().toISOString()}).eq('id',application.id).select('*').single()
      : await supabase.from('provider_applications').insert(payload).select('*').single();
    setSaving(false);
    if(result.error){setError(result.error.message);return;}
    setApplication(result.data);setNotice('Application saved. Upload your supporting documents below, then submit for review.');
  }

  async function uploadDocument(type:string){
    if(!supabase||!userId||!application){setError('Save your provider application before uploading documents.');return;}
    setError('');setNotice('');
    const picked=await DocumentPicker.getDocumentAsync({type:['application/pdf','image/jpeg','image/png','image/webp'],copyToCacheDirectory:true,multiple:false});
    if(picked.canceled||!picked.assets?.[0])return;
    const asset=picked.assets[0];
    if(asset.size && asset.size>10*1024*1024){setError('Please choose a file smaller than 10 MB.');return;}
    const mime=asset.mimeType||'application/octet-stream';
    const safeName=(asset.name||'document').replace(/[^a-zA-Z0-9._-]/g,'_');
    const path=userId+'/'+application.id+'/'+type+'-'+Date.now()+'-'+safeName;
    setSaving(true);
    try{
      const response=await fetch(asset.uri);
      if(!response.ok)throw new Error('The selected document could not be read.');
      const blob=await response.blob();
      const {error:uploadError}=await supabase.storage.from('provider-verification').upload(path,blob,{contentType:mime,upsert:false});
      if(uploadError)throw uploadError;
      const {error:recordError}=await supabase.from('provider_documents').insert({
        application_id:application.id,user_id:userId,document_type:type,object_path:path,
        file_name:safeName,mime_type:mime,status:'submitted'
      });
      if(recordError)throw recordError;
      const {data:documents}=await supabase.from('provider_documents').select('id,document_type,file_name,status,created_at').eq('application_id',application.id).order('created_at',{ascending:false});
      setDocs(documents||[]);setNotice(safeName+' uploaded securely.');
    }catch(e:any){setError(e?.message||'Document upload failed.');}
    finally{setSaving(false);}
  }

  async function submitForReview(){
    if(!application||!supabase)return;
    const required=['government_id','proof_of_address'];
    const have=required.every(t=>docs.some(d=>d.document_type===t));
    if(!have){setError('Upload your government ID and proof of address before requesting review.');return;}
    const {error}=await supabase.from('provider_applications').update({status:'pending_review',updated_at:new Date().toISOString()}).eq('id',application.id);
    if(error)setError(error.message);
    else{setApplication((x:any)=>({...x,status:'pending_review'}));setNotice('Your application is now in the verification queue. Go Handy will review your documents before activating your provider account.');}
  }

  const alreadyPending=application?.status==='pending_review';
  const approved=application?.status==='approved';
  return <View style={s.page}>
    <View style={s.topbar}><Link href="/home" style={s.back}><Feather name="arrow-left" size={16} color={GREEN}/> Back</Link><Text style={s.topTitle}>PROVIDER CENTRE</Text><View style={{width:50}}/></View>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <View style={s.hero}><Text style={s.kicker}>BUILD YOUR BUSINESS WITH GO HANDY</Text><Text style={s.heroTitle}>Your skill is valuable. Let's make it official.</Text><Text style={s.heroCopy}>Create your provider profile, share the right documents and get reviewed before customers can book you.</Text></View>
      {loading?<View style={s.center}><ActivityIndicator color={GREEN}/></View>:<>
        <View style={s.panel}>
          <View style={s.panelTitleRow}><Text style={s.panelTitle}>1. Provider profile</Text><Text style={s.required}>* Required</Text></View>
          <Text style={s.label}>Applicant's legal name</Text><TextInput value={legalName} onChangeText={setLegalName} style={s.input} placeholder="Name as shown on your ID"/>
          <Text style={s.label}>Phone number</Text><TextInput value={phone} onChangeText={setPhone} style={s.input} placeholder="+234…" keyboardType="phone-pad"/>
          <Text style={s.label}>Provider type</Text><View style={s.row}>
            {(['individual','business'] as const).map(x=><Pressable key={x} onPress={()=>setProviderType(x)} style={[s.option,providerType===x&&s.optionActive]}><Text style={[s.optionText,providerType===x&&s.optionTextActive]}>{x==='individual'?'Individual artisan':'Registered business'}</Text></Pressable>)}
          </View>
          {providerType==='business'?<><Text style={s.label}>Business name</Text><TextInput value={businessName} onChangeText={setBusinessName} style={s.input} placeholder="Business name on CAC records"/></>:null}
          <Text style={s.label}>Trade / service category</Text><View style={s.chips}>{trades.map(x=><Pressable key={x} onPress={()=>setTrade(x)} style={[s.chip,trade===x&&s.chipActive]}><Text style={[s.chipText,trade===x&&s.chipTextActive]}>{x}</Text></Pressable>)}</View>
          <Text style={s.label}>Years of experience</Text><TextInput value={experience} onChangeText={setExperience} style={s.input} keyboardType="numeric" placeholder="e.g. 5"/>
          <View style={s.row}><View style={{flex:1}}><Text style={s.label}>State</Text><TextInput value={state} onChangeText={setState} style={s.input}/></View><View style={{flex:1}}><Text style={s.label}>City / LGA</Text><TextInput value={city} onChangeText={setCity} style={s.input}/></View></View>
          <Text style={s.label}>Areas you cover (comma separated)</Text><TextInput value={areas} onChangeText={setAreas} style={s.input} placeholder="GRA, Woji, Rumuola, Trans Amadi"/>
          <Text style={s.label}>Tell customers about your skills and work</Text><TextInput value={bio} onChangeText={setBio} style={[s.input,{height:95,textAlignVertical:'top'}]} placeholder="Describe your services, experience, tools and availability…" multiline/>
          <Pressable style={s.primary} disabled={saving} onPress={()=>void saveApplication()}>{saving?<ActivityIndicator color="#fff"/>:<Text style={s.primaryText}>{application?'Save profile':'Save and continue'}</Text>}</Pressable>
        </View>
        {application?<View style={s.panel}>
          <Text style={s.panelTitle}>2. Verification documents</Text>
          <Text style={s.panelCopy}>Files are stored privately and can only be accessed by you and authorised reviewers. PDF, JPG or PNG · maximum 10 MB each.</Text>
          {documentTypes.filter(d=>d.key!=='cac_certificate'||providerType==='business').filter(d=>d.key!=='nemsa_certificate'||trade==='Electrical').map(d=><View key={d.key} style={s.docRow}>
            <View style={{flex:1}}><Text style={s.docName}>{d.label}{d.required?' *':''}</Text><Text style={s.docHint}>{docs.filter(x=>x.document_type===d.key).length?docs.filter(x=>x.document_type===d.key).map(x=>x.file_name).join(', '):'No document uploaded yet'}</Text></View>
            <Pressable style={s.uploadButton} disabled={saving||alreadyPending} onPress={()=>void uploadDocument(d.key)}><Feather name="upload-cloud" size={14} color={GREEN}/><Text style={s.uploadText}>Upload</Text></Pressable>
          </View>)}
          <View style={s.legalNote}><Feather name="shield" color={GREEN} size={16}/><Text style={s.legalText}>Documents are used for provider identity, address and trade verification only. Please do not upload bank passwords, BVN, card details or unrelated personal records. You can request access or correction through Go Handy support.</Text></View>
          <Pressable style={[s.primary,alreadyPending&&{backgroundColor:'#819188'}]} disabled={saving||alreadyPending||approved} onPress={()=>void submitForReview()}><Text style={s.primaryText}>{approved?'Provider approved':alreadyPending?'Under review':'Submit for verification'}</Text></Pressable>
          <Text style={s.status}>Application status: {application.status.replaceAll('_',' ')}</Text>
          {application.review_notes?<Text style={s.reviewNotes}>Reviewer note: {application.review_notes}</Text>:null}
        </View>:null}
        <View style={s.guidance}>
          <Text style={s.panelTitle}>3. What providers should prepare in Nigeria</Text>
          <Text style={s.guideText}>• Individual artisans: valid ID, reachable phone, proof of operating address, service-area details, work history and any trade certificate relevant to the work advertised.</Text>
          <Text style={s.guideText}>• Business providers: CAC certificate or status evidence, legal business name and authorised contact. CAC offers a business-name registration route for individual proprietors.</Text>
          <Text style={s.guideText}>• Electrical installation work: Go Handy may request relevant NEMSA competency / contractor certification where the scope requires it. Certification is not the same as a generic trade badge.</Text>
          <Text style={s.guideFoot}>Go Handy checks documents and references; it does not issue government licences or replace statutory approvals. Requirements vary by trade and job scope.</Text>
        </View>
      </>}
      {!!error?<Text style={s.error}>{error}</Text>:null}
      {!!notice?<Text style={s.success}>{notice}</Text>:null}
    </ScrollView>
  </View>;
}
const s=StyleSheet.create({
 page:{flex:1,backgroundColor:'#F4F7F5'},topbar:{height:60,backgroundColor:'#fff',paddingHorizontal:15,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderColor:'#E6ECE8'},back:{fontSize:10,fontWeight:'900',color:GREEN,flexDirection:'row',alignItems:'center',gap:5},topTitle:{fontSize:10,fontWeight:'900',color:DARK,letterSpacing:1.2},content:{padding:17,paddingBottom:40,maxWidth:760,width:'100%',alignSelf:'center'},hero:{backgroundColor:'#103D2E',borderRadius:20,padding:19,marginBottom:14},kicker:{fontSize:8,fontWeight:'900',letterSpacing:1.7,color:'#A9D8BA'},heroTitle:{fontSize:24,lineHeight:29,fontWeight:'900',color:'#fff',marginTop:9},heroCopy:{fontSize:10,lineHeight:16,color:'#DDEDE3',marginTop:7},panel:{backgroundColor:'#fff',borderRadius:16,padding:15,borderWidth:1,borderColor:'#E5ECE7',marginBottom:12},panelTitleRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},panelTitle:{fontSize:14,fontWeight:'900',color:DARK},required:{fontSize:8,color:'#8A9690'},label:{fontSize:10,fontWeight:'800',color:DARK,marginTop:13,marginBottom:5},input:{height:43,borderWidth:1,borderColor:'#E2EAE4',borderRadius:10,paddingHorizontal:11,fontSize:11,color:DARK,backgroundColor:'#FBFCFB'},row:{flexDirection:'row',gap:9},option:{flex:1,borderWidth:1,borderColor:'#E2EAE4',borderRadius:10,padding:11,alignItems:'center'},optionActive:{borderColor:GREEN,backgroundColor:'#EDF5F0'},optionText:{fontSize:9,fontWeight:'800',color:'#68766F'},optionTextActive:{color:GREEN},chips:{flexDirection:'row',flexWrap:'wrap',gap:7},chip:{paddingHorizontal:9,paddingVertical:8,borderRadius:17,backgroundColor:'#F3F6F4',borderWidth:1,borderColor:'#E6ECE8'},chipActive:{backgroundColor:GREEN,borderColor:GREEN},chipText:{fontSize:8,fontWeight:'800',color:'#647169'},chipTextActive:{color:'#fff'},primary:{height:45,backgroundColor:GREEN,borderRadius:11,marginTop:15,alignItems:'center',justifyContent:'center'},primaryText:{fontSize:10,fontWeight:'900',color:'#fff'},panelCopy:{fontSize:9,lineHeight:14,color:'#75847D',marginTop:7},docRow:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:11,borderBottomWidth:1,borderColor:'#EEF2EF'},docName:{fontSize:9,fontWeight:'900',color:DARK},docHint:{fontSize:8,color:'#829188',marginTop:4},uploadButton:{borderWidth:1,borderColor:'#D8E5DC',borderRadius:9,paddingHorizontal:9,paddingVertical:8,flexDirection:'row',alignItems:'center',gap:5},uploadText:{fontSize:8,fontWeight:'900',color:GREEN},legalNote:{flexDirection:'row',gap:8,backgroundColor:'#EDF5F0',padding:11,borderRadius:10,marginTop:12},legalText:{flex:1,fontSize:8,lineHeight:13,color:'#53645B'},status:{fontSize:9,fontWeight:'800',color:GREEN,marginTop:10,textTransform:'capitalize'},reviewNotes:{fontSize:9,color:'#855A20',marginTop:7},guidance:{backgroundColor:'#E9F1EC',borderRadius:15,padding:15,marginBottom:10},guideText:{fontSize:9,lineHeight:15,color:'#40564A',marginTop:9},guideFoot:{fontSize:8,lineHeight:13,color:'#708077',marginTop:10},error:{fontSize:9,color:'#9B2C24',backgroundColor:'#FDECEB',padding:11,borderRadius:10,marginTop:8},success:{fontSize:9,color:GREEN,backgroundColor:'#E6F4EA',padding:11,borderRadius:10,marginTop:8},center:{padding:30,alignItems:'center'}
});
