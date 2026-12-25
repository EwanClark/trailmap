import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { PROVIDER_GOOGLE, Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArrowTarget, EdgeArrows } from '../components/EdgeArrows';
import { dotSize, HomePin, PlacePin } from '../components/Pins';
import { PlaceSearch } from '../components/PlaceSearch';
import { TypePicker } from '../components/TypePicker';
import type { FoundPlace } from '../lib/google';
import { NORMAL_ZOOM, OTHER, Place, useApp } from '../lib/store';

// Roughly the whole of the UK, used until a home is set
const UK = { latitude: 54.5, longitude: -3.5, latitudeDelta: 11, longitudeDelta: 11 };

function around({ latitude, longitude }: { latitude: number; longitude: number }, size: number): Region {
  return { latitude, longitude, latitudeDelta: size, longitudeDelta: size };
}

export default function MapScreen() {
  const { places, setPlaces, types, settings, changeSettings, lastRegion, colours, typeColour } = useApp();
  const { homeStation, homeAddress, openOn, customView, zoomFactor } = settings;
  const home = openOn === 'home' ? homeStation : (homeAddress ?? homeStation);
  // Opening where you left it still needs somewhere for the home button to go, so it uses the custom view if there is one
  const wantsCustom = openOn === 'custom' || openOn === 'last';
  const homeView = wantsCustom && customView ? customView : home && around(home, NORMAL_ZOOM / zoomFactor);
  const insets = useSafeAreaInsets();
  const map = useRef<MapView>(null);

  const [startRegion] = useState<Region>(() => {
    if (openOn === 'last' && lastRegion) return lastRegion;
    return homeView ?? UK;
  });
  const [region, setRegion] = useState(startRegion);
  const [screen, setScreen] = useState({ width: 0, height: 0 });
  const [draft, setDraft] = useState<Place | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewStep, setViewStep] = useState<'off' | 'moving' | 'saved'>('off');

  const selected = places.find((place) => place.id === selectedId);
  const open = draft ?? selected;

  // Google only picks its light or dark map when the map is created, so changing it makes a new map in the same spot
  const mapStart = useMemo(() => region, [settings.theme]);
  const zoom = screen.width ? Math.log2((360 * screen.width) / 256 / region.longitudeDelta) : 0;

  const select = useCallback((id: string) => {
    setDraft(null);
    setSelectedId(id);
  }, []);

  function goTo(place: { latitude: number; longitude: number }, size = 0.02) {
    map.current?.animateToRegion(around(place, size), 600);
  }

  // Opened from the Places tab. "at" changes each time, so the same place can be opened twice
  const { place: openedId, at, setView } = useLocalSearchParams<{ place?: string; at?: string; setView?: string }>();
  useEffect(() => {
    const place = places.find((p) => p.id === openedId);
    if (!place) return;
    select(place.id);
    goTo(place);
  }, [at]);

  // Opened from Settings to set the custom view
  useEffect(() => {
    if (!setView) return;
    close();
    setViewStep('moving');
    if (customView) map.current?.animateToRegion(customView, 600);
  }, [setView]);

  // Leaving the tab cancels setting the custom view
  useFocusEffect(useCallback(() => () => setViewStep('off'), []));

  // A type can be deleted in the Places tab while a new place is still open here
  useEffect(() => {
    setDraft((current) => current && { ...current, typeIds: current.typeIds.filter((id) => types.some((type) => type.id === id)) });
  }, [types]);

  function saveView() {
    changeSettings({ openOn: 'custom', customView: region });
    setViewStep('saved');
    setTimeout(() => setViewStep('off'), 1500);
  }

  function goHome() {
    if (homeView) map.current?.animateToRegion(homeView, 600);
  }

  // Show the new home view as soon as it's changed in Settings
  const firstRun = useRef(true);
  useEffect(() => {
    if (!firstRun.current && openOn !== 'last') goHome();
    firstRun.current = false;
  }, [homeView?.latitude, homeView?.longitude, homeView?.longitudeDelta]);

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
    if (draft) {
      setDraft({ ...draft, typeIds });
      return;
    }
    const newTypeIds = typeIds.length ? typeIds : [OTHER.id];
    setPlaces(places.map((place) => (place.id === selectedId ? { ...place, typeIds: newTypeIds } : place)));
  }

  function close() {
    setDraft(null);
    setSelectedId(null);
  }

  const arrowTargets: ArrowTarget[] = places.map((place) => ({ ...place, colour: typeColour(place.typeIds) }));
  if (homeStation) arrowTargets.push({ ...homeStation, id: 'home-station', colour: colours.accent });
  if (homeAddress) arrowTargets.push({ ...homeAddress, id: 'home-address', colour: colours.accent });

  return (
    <View style={styles.screen} onLayout={(event) => setScreen(event.nativeEvent.layout)}>
      <MapView
        key={settings.theme}
        ref={map}
        style={styles.screen}
        provider={PROVIDER_GOOGLE}
        initialRegion={mapStart}
        userInterfaceStyle={settings.theme}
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
            darkMap={settings.theme === 'dark'}
            selected={place.id === open?.id}
            onPress={place === draft ? noop : select}
          />
        ))}
        {homeStation && (
          <HomePin
            key="home-station"
            icon="train"
            title={homeStation.name}
            latitude={homeStation.latitude}
            longitude={homeStation.longitude}
            colour={colours.accent}
          />
        )}
        {homeAddress && (
          <HomePin
            key="home-address"
            icon="home"
            title="Home"
            latitude={homeAddress.latitude}
            longitude={homeAddress.longitude}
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
            if (!target.id.startsWith('home-')) select(target.id);
          }}
        />
      )}

      {viewStep === 'off' && (
        <View style={[styles.top, { top: insets.top + 10 }]}>
          <PlaceSearch placeholder="Find a spot" onPick={pickResult} />
        </View>
      )}

      <View style={styles.bottom} pointerEvents="box-none">
        {viewStep === 'off' && settings.showHomeButton && homeView && (
          <Pressable
            style={[styles.homeButton, { backgroundColor: colours.surface, borderColor: colours.line }]}
            accessibilityLabel="Go home"
            onPress={goHome}>
            <MaterialCommunityIcons name="home" size={24} color={colours.accent} />
          </Pressable>
        )}

        {viewStep !== 'off' && (
          <View style={[styles.viewBar, { backgroundColor: colours.surface, borderColor: colours.line }]}>
            <Text style={[styles.viewText, { color: colours.text }]}>
              {viewStep === 'saved' ? 'Saved. The map will open here' : 'Move the map to how you like it'}
            </Text>
            {viewStep === 'saved' ? (
              <MaterialCommunityIcons name="check-circle" size={24} color={colours.accent} />
            ) : (
              <>
                <Pressable onPress={() => setViewStep('off')} hitSlop={10}>
                  <Text style={{ color: colours.muted, fontWeight: '600' }}>Cancel</Text>
                </Pressable>
                <Pressable style={[styles.saveButton, { backgroundColor: colours.accent }]} onPress={saveView}>
                  <Text style={styles.addText}>Save</Text>
                </Pressable>
              </>
            )}
          </View>
        )}

        {viewStep === 'off' && open && (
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
  viewBar: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  viewText: { flex: 1, fontSize: 15 },
  saveButton: { borderRadius: 14, paddingVertical: 10, paddingHorizontal: 18 },
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', gap: 12 },
  cardName: { flex: 1, fontSize: 19, fontWeight: '700' },
  addButton: { borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  addText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
