import { useCallback, useEffect, useState } from 'react';
import { router, Link } from 'expo-router';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { supabase } from '../src/lib/supabase';

const GREEN = '#075B3B';
const DARK = '#12372B';
const TRADES = ['Plumbing', 'Electrical', 'Cleaning', 'Carpentry', 'AC Repair', 'Painting', 'Moving', 'Other'];
const REQUIRED_DOCS = [
  { key: 'government_id', label: 'Government-issued ID', hint: 'Passport, national ID or driver licence' },
  { key: 'proof_of_address', label: 'Proof of address', hint: 'Recent utility bill or other accepted proof' },
] as const;

type Application = {
  id: string;
  status: string;
  legal_name: string;
  phone: string;
  provider_type: 'individual' | 'business';
  business_name: string | null;
  trade_category: string;
  experience_years: number;
  state: string;
  city: string;
  service_areas: string[];
  bio: string;
  review_notes: string | null;
};
type ProviderDocument = { id: string; document_type: string; file_name: string; status: string; created_at: string };

const statusText: Record<string, string> = {
  draft: 'Draft — not submitted',
  needs_more_information: 'More information requested',
  pending_review: 'Submitted — awaiting review',
  approved: 'Approved',
  rejected: 'Not approved',
  suspended: 'Account suspended',
};

export default function ProviderOnboardingScreen() {
  const [userId, setUserId] = useState('');
  const [application, setApplication] = useState<Application | null>(null);
  const [documents, setDocuments] = useState<ProviderDocument[]>([]);
  const [legalName, setLegalName] = useState('');
  const [phone, setPhone] = useState('');
  const [providerType, setProviderType] = useState<'individual' | 'business'>('individual');
  const [businessName, setBusinessName] = useState('');
  const [tradeCategory, setTradeCategory] = useState('Plumbing');
  const [experienceYears, setExperienceYears] = useState('0');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [serviceAreas, setServiceAreas] = useState('');
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) { setLoading(false); return; }
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) { router.replace('/login'); return; }
    const uid = auth.user.id;
    setUserId(uid);
    const [{ data: profile, error: profileError }, { data: app, error: appError }] = await Promise.all([
      supabase.from('profiles').select('role,provider_status,full_name,phone').eq('id', uid).maybeSingle(),
      supabase.from('provider_applications').select('*').eq('user_id', uid).maybeSingle(),
    ]);
    if (profileError) Alert.alert('Profile unavailable', profileError.message);
    if (appError) Alert.alert('Application unavailable', appError.message);

    if (profile?.role === 'provider' && profile.provider_status === 'approved') {
      router.replace('/provider');
      return;
    }

    const row = (app || null) as Application | null;
    setApplication(row);
    setLegalName(row?.legal_name || profile?.full_name || auth.user.user_metadata?.full_name || '');
    setPhone(row?.phone || profile?.phone || '');
    setProviderType(row?.provider_type || 'individual');
    setBusinessName(row?.business_name || '');
    setTradeCategory(row?.trade_category || 'Plumbing');
    setExperienceYears(String(row?.experience_years ?? 0));
    setCity(row?.city || '');
    setStateName(row?.state || '');
    setServiceAreas((row?.service_areas || []).join(', '));
    setBio(row?.bio || '');

    if (row?.id) {
      const { data: docs, error: docsError } = await supabase.from('provider_documents')
        .select('id,document_type,file_name,status,created_at')
        .eq('application_id', row.id)
        .order('created_at', { ascending: false });
      if (docsError) Alert.alert('Documents unavailable', docsError.message);
      setDocuments((docs || []) as ProviderDocument[]);
    } else {
      setDocuments([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const isEditable = !application || ['draft', 'needs_more_information', 'rejected'].includes(application.status);
  const latestDocumentByType = new Map<string, ProviderDocument>();
  documents.forEach(document => {
    if (!latestDocumentByType.has(document.document_type)) latestDocumentByType.set(document.document_type, document);
  });
  const completedDocuments = new Set(
    [...latestDocumentByType.entries()]
      .filter(([, document]) => ['submitted', 'under_review', 'accepted'].includes(document.status))
      .map(([documentType]) => documentType)
  );
  const missingRequired = REQUIRED_DOCS.filter(document => !completedDocuments.has(document.key));

  function validateForm() {
    const years = Number(experienceYears);
    if (!legalName.trim() || !phone.trim() || !city.trim() || !stateName.trim() || !bio.trim()) {
      Alert.alert('Complete your details', 'Legal name, phone, city, state and a short professional biography are required.');
      return false;
    }
    if (providerType === 'business' && !businessName.trim()) {
      Alert.alert('Business name required', 'Enter the registered or trading name of your business.');
      return false;
    }
    if (!Number.isInteger(years) || years < 0 || years > 60) {
      Alert.alert('Experience is invalid', 'Enter a whole number from 0 to 60.');
      return false;
    }
    return true;
  }

  async function saveDraft(): Promise<string | null> {
    if (!supabase || !userId || !validateForm()) return null;
    setSaving(true);
    const payload = {
      user_id: userId,
      legal_name: legalName.trim(),
      phone: phone.trim(),
      provider_type: providerType,
      business_name: providerType === 'business' ? businessName.trim() : null,
      trade_category: tradeCategory,
      experience_years: Number(experienceYears),
      state: stateName.trim(),
      city: city.trim(),
      service_areas: serviceAreas.split(',').map(x => x.trim()).filter(Boolean),
      bio: bio.trim(),
    };
    let result: { id: string; status: string } | null = null;
    let error: { message: string } | null = null;
    if (application) {
      const updated = await supabase.from('provider_applications').update({
        ...payload,
        updated_at: new Date().toISOString(),
      }).eq('id', application.id).select('id,status').single();
      result = updated.data;
      error = updated.error;
    } else {
      const inserted = await supabase.from('provider_applications').insert({
        ...payload,
        status: 'draft',
      }).select('id,status').single();
      result = inserted.data;
      error = inserted.error;
    }
    setSaving(false);
    if (error || !result) {
      Alert.alert('Could not save application', error?.message || 'Please try again.');
      return null;
    }
    setApplication(previous => ({
      ...(previous || {} as Application),
      ...payload,
      id: result!.id,
      status: result!.status,
      review_notes: previous?.review_notes || null,
    }));
    return result.id;
  }

  async function uploadDocument(documentType: string) {
    if (!supabase || !userId || uploading) return;
    if (!isEditable) return Alert.alert('Application locked', 'Documents cannot be changed while the application is being reviewed or after a decision.');
    const applicationId = application?.id || await saveDraft();
    if (!applicationId) return;
    try {
      setUploading(documentType);
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || !picked.assets[0]) return;
      const asset = picked.assets[0];
      if (asset.size && asset.size > 10 * 1024 * 1024) throw new Error('Each verification document must be 10 MB or smaller.');
      const mimeType = asset.mimeType || 'application/octet-stream';
      if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
        throw new Error('Choose a PDF, JPG, PNG or WEBP file.');
      }
      const response = await fetch(asset.uri);
      if (!response.ok) throw new Error('Could not read the selected document.');
      const file = await response.arrayBuffer();
      if (file.byteLength > 10 * 1024 * 1024) throw new Error('Each verification document must be 10 MB or smaller.');
      const extension = asset.name.includes('.') ? asset.name.split('.').pop()!.toLowerCase() : (mimeType === 'application/pdf' ? 'pdf' : 'jpg');
      const safeName = asset.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
      const objectPath = `${userId}/${applicationId}/${documentType}-${Date.now()}.${extension}`;
      const { error: storageError } = await supabase.storage.from('provider-verification').upload(objectPath, file, {
        contentType: mimeType,
        upsert: false,
      });
      if (storageError) throw storageError;
      const { error: recordError } = await supabase.from('provider_documents').insert({
        application_id: applicationId,
        user_id: userId,
        document_type: documentType,
        object_path: objectPath,
        file_name: safeName,
        mime_type: mimeType,
        status: 'submitted',
      });
      if (recordError) {
        await supabase.storage.from('provider-verification').remove([objectPath]);
        throw recordError;
      }
      await load();
      Alert.alert('Document uploaded', 'Your verification document has been securely received.');
    } catch (error) {
      Alert.alert('Upload failed', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setUploading(null);
    }
  }

  async function submitForReview() {
    if (!supabase) return;
    const id = application?.id || await saveDraft();
    if (!id) return;
    if (missingRequired.length) {
      Alert.alert('Documents missing', 'Upload your government-issued ID and proof of address before submitting.');
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.rpc('submit_provider_application_for_review', { p_application_id: id });
    setSubmitting(false);
    if (error) {
      Alert.alert('Could not submit application', error.message);
      return;
    }
    Alert.alert('Application submitted', 'Your details and verification documents have been sent for review. You can continue using Go Handy as a customer while you wait.');
    await load();
  }

  if (loading) return <View style={s.center}><ActivityIndicator color={GREEN} /></View>;

  return (
    <View style={s.page}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Link href="/home" style={s.back}>‹ Go Handy</Link>
        <Text style={s.kicker}>GO HANDY PRO · ARTISAN REGISTRATION</Text>
        <Text style={s.title}>Build your professional profile</Text>
        <Text style={s.subtitle}>Tell us about your work and provide the documents needed to verify your artisan account.</Text>

        <View style={s.statusCard}>
          <Text style={s.statusLabel}>APPLICATION STATUS</Text>
          <Text style={s.statusValue}>{statusText[application?.status || 'draft'] || 'Draft'}</Text>
          {application?.review_notes ? <Text style={s.reviewNotes}>Review note: {application.review_notes}</Text> : null}
          {application?.status === 'rejected' ? <Text style={s.reviewNotes}>You can update your details and replace documents, then submit the application again.</Text> : null}
          <Text style={s.statusHint}>Your account remains a customer account until Go Handy approves your application.</Text>
        </View>

        <View style={s.panel}>
          <Text style={s.section}>Professional details</Text>
          <Text style={s.label}>I am registering as</Text>
          <View style={s.choiceRow}>
            <Pressable disabled={!isEditable} onPress={() => setProviderType('individual')} style={[s.choice, providerType === 'individual' && s.choiceActive]}><Text style={[s.choiceText, providerType === 'individual' && s.choiceTextActive]}>Individual artisan</Text></Pressable>
            <Pressable disabled={!isEditable} onPress={() => setProviderType('business')} style={[s.choice, providerType === 'business' && s.choiceActive]}><Text style={[s.choiceText, providerType === 'business' && s.choiceTextActive]}>Business</Text></Pressable>
          </View>
          <Text style={s.label}>Legal / full name</Text>
          <TextInput editable={isEditable} value={legalName} onChangeText={setLegalName} style={s.input} placeholder="Your legal name" />
          {providerType === 'business' ? <><Text style={s.label}>Business name</Text><TextInput editable={isEditable} value={businessName} onChangeText={setBusinessName} style={s.input} placeholder="Registered or trading name" /></> : null}
          <Text style={s.label}>Phone number</Text>
          <TextInput editable={isEditable} value={phone} onChangeText={setPhone} style={s.input} keyboardType="phone-pad" placeholder="Your contact number" />
          <Text style={s.label}>Primary trade</Text>
          <View style={s.choiceRow}>{TRADES.map(trade => <Pressable disabled={!isEditable} key={trade} onPress={() => setTradeCategory(trade)} style={[s.tradeChip, tradeCategory === trade && s.choiceActive]}><Text style={[s.choiceText, tradeCategory === trade && s.choiceTextActive]}>{trade}</Text></Pressable>)}</View>
          <Text style={s.label}>Years of experience (0–60)</Text>
          <TextInput editable={isEditable} value={experienceYears} onChangeText={setExperienceYears} style={s.input} keyboardType="number-pad" />
          <Text style={s.label}>City</Text>
          <TextInput editable={isEditable} value={city} onChangeText={setCity} style={s.input} placeholder="City" />
          <Text style={s.label}>State</Text>
          <TextInput editable={isEditable} value={stateName} onChangeText={setStateName} style={s.input} placeholder="State" />
          <Text style={s.label}>Areas you serve</Text>
          <TextInput editable={isEditable} value={serviceAreas} onChangeText={setServiceAreas} style={s.input} placeholder="Neighbourhoods separated by commas" />
          <Text style={s.label}>Professional biography</Text>
          <TextInput editable={isEditable} value={bio} onChangeText={setBio} style={[s.input, s.multiline]} multiline placeholder="Describe your skills, experience, qualifications and the work you do." />
          {isEditable ? <Pressable disabled={saving} style={s.primary} onPress={() => void saveDraft()}>{saving ? <ActivityIndicator color="#fff" /> : <Text style={s.primaryText}>Save application draft</Text>}</Pressable> : null}
        </View>

        <View style={s.panel}>
          <Text style={s.section}>Verification documents</Text>
          <Text style={s.documentIntro}>Files are private. Only you and authorised Go Handy reviewers can access them. PDF, JPG, PNG and WEBP are accepted, up to 10 MB each.</Text>
          {REQUIRED_DOCS.map(doc => {
            const latest = latestDocumentByType.get(doc.key);
            return <View key={doc.key} style={s.documentRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.documentTitle}>{doc.label}</Text>
                <Text style={s.documentHint}>{latest ? `${latest.file_name} · ${latest.status.replace('_', ' ')}` : doc.hint}</Text>
              </View>
              {isEditable ? <Pressable disabled={uploading === doc.key} onPress={() => void uploadDocument(doc.key)} style={s.uploadButton}>
                {uploading === doc.key ? <ActivityIndicator color={GREEN} /> : <><Feather name="upload" size={14} color={GREEN} /><Text style={s.uploadText}>{latest ? 'Replace' : 'Upload'}</Text></>}
              </Pressable> : <Text style={s.documentState}>{latest?.status || 'Missing'}</Text>}
            </View>;
          })}
          <Text style={s.label}>Optional supporting document</Text>
          <Pressable disabled={!isEditable || !!uploading} onPress={() => void uploadDocument('trade_certificate')} style={s.optionalUpload}><Feather name="file-plus" color={GREEN} size={16} /><Text style={s.uploadText}>Upload trade or professional certificate</Text></Pressable>
          {isEditable ? <Pressable disabled={submitting || saving} style={[s.primary, (submitting || saving) && s.disabled]} onPress={() => void submitForReview()}>
            {submitting ? <ActivityIndicator color="#fff" /> : <Text style={s.primaryText}>Submit application for review</Text>}
          </Pressable> : null}
          {application?.status === 'pending_review' ? <Text style={s.pendingNote}>Your application is in the review queue. You will be able to use the artisan workspace after approval.</Text> : null}
          {application?.status === 'approved' ? <Pressable style={s.primary} onPress={() => router.replace('/provider')}><Text style={s.primaryText}>Open artisan workspace</Text></Pressable> : null}
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FAF8' },
  content: { padding: 20, paddingTop: 45, paddingBottom: 36, maxWidth: 760, width: '100%', alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  back: { color: GREEN, fontWeight: '900', fontSize: 11, marginBottom: 21 },
  kicker: { fontSize: 9, fontWeight: '900', letterSpacing: 1.3, color: '#839188' },
  title: { color: DARK, fontSize: 27, fontWeight: '900', marginTop: 7 },
  subtitle: { color: '#75847D', fontSize: 11, lineHeight: 18, marginTop: 7, marginBottom: 15 },
  statusCard: { backgroundColor: '#EAF3ED', padding: 15, borderRadius: 14, marginBottom: 12 },
  statusLabel: { fontSize: 8, fontWeight: '900', letterSpacing: 1.1, color: GREEN },
  statusValue: { fontSize: 15, color: DARK, fontWeight: '900', marginTop: 5 },
  reviewNotes: { fontSize: 10, color: '#A03A32', lineHeight: 15, marginTop: 7 },
  statusHint: { fontSize: 9, color: '#52635A', lineHeight: 14, marginTop: 7 },
  panel: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E8EEE9', borderRadius: 14, padding: 14, marginTop: 12 },
  section: { fontSize: 14, color: DARK, fontWeight: '900', marginBottom: 7 },
  label: { fontSize: 10, color: DARK, fontWeight: '800', marginTop: 12, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: '#E5ECE7', backgroundColor: '#FAFCFA', borderRadius: 10, padding: 11, fontSize: 11, color: DARK },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  choice: { borderWidth: 1, borderColor: '#E5ECE7', borderRadius: 10, padding: 10, flex: 1, alignItems: 'center' },
  choiceActive: { backgroundColor: '#EAF3ED', borderColor: GREEN },
  choiceText: { color: '#68776F', fontSize: 9, fontWeight: '800' },
  choiceTextActive: { color: GREEN },
  tradeChip: { borderWidth: 1, borderColor: '#E5ECE7', borderRadius: 18, paddingHorizontal: 11, paddingVertical: 8 },
  primary: { backgroundColor: GREEN, borderRadius: 11, padding: 14, alignItems: 'center', marginTop: 15 },
  primaryText: { fontSize: 10, color: '#fff', fontWeight: '900' },
  disabled: { opacity: 0.55 },
  documentIntro: { color: '#75847D', fontSize: 9, lineHeight: 15, marginBottom: 5 },
  documentRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#EEF2EF' },
  documentTitle: { color: DARK, fontSize: 10, fontWeight: '900' },
  documentHint: { color: '#75847D', fontSize: 8, marginTop: 4 },
  uploadButton: { borderWidth: 1, borderColor: GREEN, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 9, flexDirection: 'row', alignItems: 'center', gap: 6 },
  uploadText: { color: GREEN, fontSize: 9, fontWeight: '900' },
  documentState: { fontSize: 9, color: GREEN, fontWeight: '800' },
  optionalUpload: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: '#B9CBBF', borderRadius: 10 },
  pendingNote: { color: '#52635A', fontSize: 9, lineHeight: 15, marginTop: 12 },
});
