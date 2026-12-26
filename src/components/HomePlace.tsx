import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { FoundPlace } from '../lib/google';
import { findMyAddress, findMyStations } from '../lib/location';
import { useApp } from '../lib/store';
import { confirmRemoveHome } from './Dialog';
import { PlaceSearch } from './PlaceSearch';
import { Tappable } from './Tappable';

// Your home station or address: shows the one you've set, or a search to set it
export function HomePlace({ kind }: { kind: 'station' | 'address' }) {
  const { settings, changeSettings, colours } = useApp();
  const [changing, setChanging] = useState(false);
  const isStation = kind === 'station';
  const place = isStation ? settings.homeStation : settings.homeAddress;

  // Go back to the current one when leaving the tab
  useFocusEffect(useCallback(() => () => setChanging(false), []));

  function change(newPlace: FoundPlace | null) {
    changeSettings(isStation ? { homeStation: newPlace } : { homeAddress: newPlace });
    setChanging(false);
  }

  // The search takes the place of the current one, so it doesn't look like you're adding a second
  if (!place || changing) {
    return (
      <View style={styles.searchRow}>
        <View style={styles.grow}>
          <PlaceSearch
            placeholder={place?.name ?? `Search for your ${kind}`}
            onlyStations={isStation}
            autoFocus={changing}
            findNearMe={isStation ? findMyStations : findMyAddress}
            onPick={change}
            onLeftEmpty={() => setChanging(false)}
          />
        </View>
        {changing && (
          <Tappable style={styles.cancel} onPress={() => setChanging(false)} hitSlop={10}>
            <Text style={{ color: colours.accent, fontSize: 16, fontWeight: '600' }}>Cancel</Text>
          </Tappable>
        )}
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <Tappable style={[styles.row, styles.grow]} hitSlop={10} onPress={() => setChanging(true)}>
        <MaterialCommunityIcons name={isStation ? 'train' : 'home'} size={22} color={colours.accent} />
        <Text style={[styles.grow, styles.name, { color: colours.text }]}>{place.name}</Text>
        <Text style={{ color: colours.accent, fontSize: 16, fontWeight: '600' }}>Change</Text>
      </Tappable>
      <Tappable onPress={() => confirmRemoveHome(kind, () => change(null))} hitSlop={10} accessibilityLabel={`Remove ${place.name}`}>
        <MaterialCommunityIcons name="trash-can-outline" size={22} color={colours.muted} />
      </Tappable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  searchRow: { flexDirection: 'row', gap: 12 },
  grow: { flex: 1 },
  name: { fontSize: 16 },
  cancel: { height: 48, justifyContent: 'center' },
});
