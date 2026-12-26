import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { isOnGoogle } from '../lib/google';
import { Place, useApp } from '../lib/store';
import { Tappable } from './Tappable';

export function PlaceLinks({ place }: { place: Place }) {
  const website = place.google?.website;
  // Pins you dropped yourself open as a spot on the map
  const search = isOnGoogle(place)
    ? `query=${encodeURIComponent(place.name)}&query_place_id=${place.id}`
    : `query=${place.latitude},${place.longitude}`;

  return (
    <View style={styles.links}>
      {!!website && <LinkButton icon="web" name="Website" url={website} />}
      <LinkButton icon="google-maps" name="Google Maps" url={`https://www.google.com/maps/search/?api=1&${search}`} />
    </View>
  );
}

function LinkButton({ icon, name, url }: { icon: 'web' | 'google-maps'; name: string; url: string }) {
  const { colours } = useApp();
  return (
    <Tappable style={[styles.button, { borderColor: colours.line }]} accessibilityRole="link" onPress={() => Linking.openURL(url)}>
      <MaterialCommunityIcons name={icon} size={20} color={colours.accent} />
      <Text style={{ color: colours.accent, fontSize: 15, fontWeight: '600' }}>{name}</Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 16, borderWidth: 1 },
});
