import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { PROVIDER_GOOGLE, Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArrowTarget, EdgeArrows } from '../components/EdgeArrows';
import { dotSize, PlacePin, StationPin } from '../components/Pins';
import { PlaceSearch } from '../components/PlaceSearch';
import { TypePicker } from '../components/TypePicker';
import type { FoundPlace } from '../lib/google';
import { MAP_STYLES } from '../lib/mapStyles';
import { Place, useApp } from '../lib/store';

// Roughly the whole of the UK, used until a home station is set
const UK = { latitude: 54.5, longitude: -3.5, latitudeDelta: 11, longitudeDelta: 11 };

// How much of the area around the home station to show, about 13 km top to bottom
const HOME_SIZE = 0.12;

function around({ latitude, longitude }: { latitude: number; longitude: number }, size: number): Region {
  return { latitude, longitude, latitudeDelta: size, longitudeDelta: size };
}

export default function MapScreen() {
  const { places, setPlaces, settings, lastRegion, colours, typeColour } = useApp();
  const { homeStation } = settings;
  const insets = useSafeAreaInsets();
  const map = useRef<MapView>(null);

  const [startRegion] = useState<Region>(() => {
    if (settings.openOn === 'last' && lastRegion) return lastRegion;
    return homeStation ? around(homeStation, HOME_SIZE) : UK;
  });
  const [region, setRegion] = useState(startRegion);
  const [screen, setScreen] = useState({ width: 0, height: 0 });
  const [draft, setDraft] = useState<Place | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = places.find((place) => place.id === selectedId);
  const open = draft ?? selected;
  const darkMap = MAP_STYLES[settings.mapStyle].dark;
  const zoom = screen.width ? Math.log2((360 * screen.width) / 256 / region.longitudeDelta) : 0;

  const select = useCallback((id: string) => {
    setDraft(null);
    setSelectedId(id);
  }, []);

  function goTo(place: { latitude: number; longitude: number }, size = 0.02) {
    map.current?.animateToRegion(around(place, size), 600);
  }

  // Opened from the Places tab. "at" changes each time, so the same place can be opened twice
  const { place: openedId, at } = useLocalSearchParams<{ place?: string; at?: string }>();
  useEffect(() => {
    const place = places.find((p) => p.id === openedId);
    if (!place) return;
    select(place.id);
    goTo(place);
  }, [at]);

  // Show the new home as soon as it's changed in Settings
  const shownHome = useRef(homeStation?.id);
  useEffect(() => {
    if (homeStation && homeStation.id !== shownHome.current) goTo(homeStation, HOME_SIZE);
    shownHome.current = homeStation?.id;
  }, [homeStation]);

  function pickResult(found: FoundPlace) {
    goTo(found);
    if (places.some((place) => place.id === found.id)) {
      select(found.id);
    } else {
      setSelectedId(null);
      setDraft({ ...found, typeIds: [] });
    }
  }

  function addDraft() {
    if (!draft) return;
    setPlaces([...places, draft]);
    select(draft.id);
  }

  function changeTypes(typeIds: string[]) {
    if (draft) setDraft({ ...draft, typeIds });
    else setPlaces(places.map((place) => (place.id === selectedId ? { ...place, typeIds } : place)));
  }

  function close() {
    setDraft(null);
    setSelectedId(null);
  }

  const arrowTargets: ArrowTarget[] = places.map((place) => ({ ...place, colour: typeColour(place.typeIds) }));
  if (homeStation) arrowTargets.push({ ...homeStation, id: 'home-station', colour: colours.accent });

  return (
    <View style={styles.screen} onLayout={(event) => setScreen(event.nativeEvent.layout)}>
      <MapView
        ref={map}
        style={styles.screen}
        provider={PROVIDER_GOOGLE}
        initialRegion={startRegion}
        customMapStyle={MAP_STYLES[settings.mapStyle].style}
        toolbarEnabled={false}
        // The arrows are worked out for a flat map with north at the top
        rotateEnabled={false}
        pitchEnabled={false}
        onRegionChange={setRegion}
        onRegionChangeComplete={(newRegion) => {
          setRegion(newRegion);
          AsyncStorage.setItem('lastRegion', JSON.stringify(newRegion));
        }}
        onPress={(event) => {
          if (event.nativeEvent.action !== 'marker-press') close();
        }}>
        {(draft ? [...places, draft] : places).map((place) => (
          <PlacePin
            key={place.id}
            id={place.id}
            name={place.name}
            latitude={place.latitude}
            longitude={place.longitude}
            colour={typeColour(place.typeIds)}
            size={dotSize(zoom)}
            showName={zoom >= 13}
            darkMap={darkMap}
            selected={place.id === open?.id}
            onPress={place === draft ? noop : select}
          />
        ))}
        {homeStation && (
          <StationPin
            key="home-station"
            name={homeStation.name}
            latitude={homeStation.latitude}
            longitude={homeStation.longitude}
            colour={colours.accent}
          />
        )}
      </MapView>

      {settings.showArrows && screen.width > 0 && (
        <EdgeArrows
          targets={arrowTargets}
          region={region}
          width={screen.width}
          height={screen.height}
          topSpace={insets.top + 80}
          onPress={(target) => {
            goTo(target);
            if (target.id !== 'home-station') select(target.id);
          }}
        />
      )}

      <View style={[styles.top, { top: insets.top + 10 }]}>
        <PlaceSearch placeholder="Find a spot" onPick={pickResult} />
      </View>

      <View style={styles.bottom} pointerEvents="box-none">
        {settings.showHomeButton && homeStation && (
          <Pressable
            style={[styles.homeButton, { backgroundColor: colours.surface, borderColor: colours.line }]}
            accessibilityLabel="Go home"
            onPress={() => goTo(homeStation, HOME_SIZE)}>
            <MaterialCommunityIcons name="home" size={24} color={colours.accent} />
          </Pressable>
        )}

        {open && (
          <View style={[styles.card, { backgroundColor: colours.surface, borderColor: colours.line }]}>
            <View style={styles.cardTop}>
              <Text style={[styles.cardName, { color: colours.text }]}>{open.name}</Text>
              <Pressable onPress={close} hitSlop={12} accessibilityLabel="Close">
                <MaterialCommunityIcons name="close" size={22} color={colours.muted} />
              </Pressable>
            </View>
            {open.address !== '' && <Text style={{ color: colours.muted }}>{open.address}</Text>}
            <TypePicker selected={open.typeIds} onChange={changeTypes} />
            {draft && (
              <Pressable
                style={[styles.addButton, { backgroundColor: colours.accent, opacity: draft.typeIds.length ? 1 : 0.4 }]}
                disabled={draft.typeIds.length === 0}
                onPress={addDraft}>
                <Text style={styles.addText}>{draft.typeIds.length ? 'Add place' : 'Pick a type to add it'}</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

function noop() {}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { position: 'absolute', left: 12, right: 12 },
  bottom: { position: 'absolute', left: 12, right: 12, bottom: 12, gap: 12 },
  homeButton: {
    alignSelf: 'flex-end',
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', gap: 12 },
  cardName: { flex: 1, fontSize: 19, fontWeight: '700' },
  addButton: { borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  addText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
