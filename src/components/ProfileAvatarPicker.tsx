import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';

type Props = {
  userId: string;
  imageUrl?: string | null;
  onUploaded: (url: string) => void;
  size?: number;
};

export default function ProfileAvatarPicker({ userId, imageUrl, onUploaded, size = 88 }: Props) {
  const [busy, setBusy] = useState(false);

  async function choosePhoto() {
    if (!supabase || busy) return;
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Photo access needed', 'Allow Go Handy to access your photo library to select a profile picture.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.82,
      });
      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];
      const mimeType = asset.mimeType || 'image/jpeg';
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
        throw new Error('Choose a JPG, PNG or WEBP image.');
      }
      if (asset.fileSize && asset.fileSize > 3 * 1024 * 1024) {
        throw new Error('The profile picture must be 3 MB or smaller.');
      }

      setBusy(true);
      const response = await fetch(asset.uri);
      if (!response.ok) throw new Error('Could not read the selected photo.');
      const file = await response.arrayBuffer();
      if (file.byteLength > 3 * 1024 * 1024) throw new Error('The profile picture must be 3 MB or smaller.');

      const extension = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
      const objectPath = `${userId}/avatar.${extension}`;
      const { error: uploadError } = await supabase.storage.from('profile-avatars').upload(objectPath, file, {
        contentType: mimeType,
        cacheControl: '3600',
        upsert: true,
      });
      if (uploadError) throw uploadError;

      const publicUrl = supabase.storage.from('profile-avatars').getPublicUrl(objectPath).data.publicUrl;
      const versionedUrl = `${publicUrl}?v=${Date.now()}`;
      const { error: profileError } = await supabase.from('profiles').update({
        avatar_url: versionedUrl,
        updated_at: new Date().toISOString(),
      }).eq('id', userId);
      if (profileError) throw profileError;

      onUploaded(versionedUrl);
      Alert.alert('Photo updated', 'Your Go Handy profile picture has been saved.');
    } catch (error) {
      Alert.alert('Could not update photo', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pressable onPress={choosePhoto} disabled={busy} accessibilityRole="button" accessibilityLabel="Change profile photo" style={styles.wrap}>
      <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 3 }]}>
        {imageUrl
          ? <Image source={{ uri: imageUrl }} style={{ width: size, height: size, borderRadius: size / 3 }} />
          : <Feather name="user" size={size * 0.42} color="#075B3B" />}
        <View style={styles.edit}><Feather name="camera" size={13} color="#fff" /></View>
        {busy ? <View style={styles.loading}><ActivityIndicator color="#fff" /></View> : null}
      </View>
      <Text style={styles.caption}>{busy ? 'Uploading…' : 'Change photo'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  avatar: { backgroundColor: '#EAF3ED', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  edit: { position: 'absolute', right: 0, bottom: 0, width: 27, height: 27, borderRadius: 14, backgroundColor: '#F58A24', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  loading: { ...StyleSheet.absoluteFillObject, backgroundColor: '#12372B99', alignItems: 'center', justifyContent: 'center' },
  caption: { color: '#fff', fontSize: 9, fontWeight: '800', marginTop: 6 },
});
