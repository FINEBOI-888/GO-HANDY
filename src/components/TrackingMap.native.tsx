import MapView, { Marker } from 'react-native-maps';

type Props = { latitude: number; longitude: number };

export default function TrackingMap({ latitude, longitude }: Props) {
  return (
    <MapView
      style={{ height: 180, width: '100%' }}
      initialRegion={{ latitude, longitude, latitudeDelta: 0.012, longitudeDelta: 0.012 }}
    >
      <Marker
        coordinate={{ latitude, longitude }}
        title="Your assigned artisan"
        description="Latest shared location"
      />
    </MapView>
  );
}
