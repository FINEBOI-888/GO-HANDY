import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

type Props = { latitude: number; longitude: number };

export default function TrackingMap({ latitude, longitude }: Props) {
  const openMap = () => {
    const url = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
    void Linking.openURL(url);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Your artisan's latest location</Text>
      <Text style={styles.coordinates}>Latitude: {latitude.toFixed(6)}</Text>
      <Text style={styles.coordinates}>Longitude: {longitude.toFixed(6)}</Text>
      <Pressable accessibilityRole="link" onPress={openMap} style={styles.button}>
        <Text style={styles.buttonText}>Open location in Google Maps</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { height: 180, backgroundColor: '#EAF3ED', padding: 18, justifyContent: 'center', borderRadius: 12 },
  title: { fontSize: 14, fontWeight: '800', color: '#075B3B', marginBottom: 12 },
  coordinates: { fontSize: 12, color: '#52635A', marginBottom: 5 },
  button: { backgroundColor: '#075B3B', padding: 11, borderRadius: 9, alignItems: 'center', marginTop: 10 },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 11 },
});
