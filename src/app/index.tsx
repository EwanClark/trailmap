import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import MapView, { PROVIDER_GOOGLE, Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArrowTarget, EdgeArrows } from '../components/EdgeArrows';
import { dotSize, HomePin, PlacePin } from '../components/Pins';
import { PlaceSearch } from '../components/PlaceSearch';
import { PlaceSheet } from '../components/PlaceSheet';
import { TypePicker } from '../components/TypePicker';
import type { FoundPlace } from '../lib/google';
import { getPosition, isLocationAllowed } from '../lib/location';
import { NORMAL_ZOOM, Place, useApp } from '../lib/store';

// Roughly the whole of the UK, used until a home is set
const UK = { latitude: 54.5, longitude: -3.5, latitudeDelta: 11, longitudeDelta: 11 };

function around({ latitude, longitude }: { latitude: number; longitude: number }, size: number): Region {
  return { latitude, longitude, latitudeDelta: size, longitudeDelta: size };
}

export default function MapScreen() {
  const { places, setPlaces, types, settings, changeSettings, lastRegion, colours, typeColour } = useApp();
  const { homeStation, homeAddress, openOnMe, openOn, customView, zoomFactor } = settings;
  const home = openOn === 'home' ? homeStation : (homeAddress ?? homeStation);
  // Opening where you left it still needs somewhere for the home button to go, so it uses the custom view if there is one
  const wantsCustom = openOn === 'custom' || openOn === 'last';
  const homeView = wantsCustom && customView ? customView : home && around(home, NORMAL_ZOOM / zoomFactor);
  const insets = useSafeAreaInsets();
  const map = useRef<MapView>(null);

  const [startRegion] = useState<Region>(() => {
    // Finding you takes a moment, so it starts where you left it
    if ((openOnMe || openOn === 'last') && lastRegion) return lastRegion;
    return homeView ?? UK;
  });
  const [region, setRegion] = useState(startRegion);
  const [screen, setScreen] = useState({ width: 0, height: 0 });
  const [draft, setDraft] = useState<Place | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<'normal' | 'settingView' | 'viewSaved' | 'droppingPin'>('normal');
  const [showMe, setShowMe] = useState(false);
  const [cardHeight, setCardHeight] = useState(0);
  const [findingMe, setFindingMe] = useState(false);

  const selected = places.find((place) => place.id === selectedId);
  const open = draft ?? selected;
  // Places from Google already have a name, a dropped pin needs one
  const naming = draft?.id.startsWith('pin-') ?? false;

  // Google only picks its light or dark map when the map is created, so changing it makes a new map in the same spot
  const mapStart = useMemo(() => region, [settings.theme]);
  const zoom = screen.width ? Math.log2((360 * screen.width) / 256 / region.longitudeDelta) : 0;

  const close = useCallback(() => {
    setDraft(null);
    setSelectedId(null);
  }, []);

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
    setMode('settingView');
    if (customView) map.current?.animateToRegion(customView, 600);
  }, [setView]);

  useFocusEffect(
    useCallback(() => {
      isLocationAllowed().then(setShowMe);
      // Leaving the tab cancels setting the custom view or dropping a pin
      return () => setMode('normal');
    }, []),
  );

  // A type can be deleted in the Places tab while a new place is still open here
  useEffect(() => {
    setDraft((current) => current && { ...current, typeIds: current.typeIds.filter((id) => types.some((type) => type.id === id)) });
  }, [types]);

  function saveView() {
    changeSettings({ openOn: 'custom', customView: region });
    setMode('viewSaved');
    setTimeout(() => setMode('normal'), 1500);
  }

  function goHome() {
    if (homeView) map.current?.animateToRegion(homeView, 600);
  }

  async function goToMe() {
    setFindingMe(true);
    try {
      const position = await getPosition();
      setShowMe(true);
      goTo(position);
    } catch (e) {
      Alert.alert("Can't show where you are", (e as Error).message);
    }
    setFindingMe(false);
  }

  // Only when the app opens, and not if you've already started using the map
  const opened = useRef(false);
  const touched = useRef(false);
  async function openWhereIAm() {
    if (opened.current) return;
    opened.current = true;
    if (!openOnMe || !(await isLocationAllowed())) return;
    try {
      const position = await getPosition();
      if (!touched.current) goTo(position, NORMAL_ZOOM / zoomFactor);
    } catch {
      // It stays where you left it. The "where am I" button says what's wrong
    }
  }

  function startPin() {
    close();
    setMode('droppingPin');
  }

  function cancelPin() {
    close();
    setMode('normal');
  }

  async function dropPin() {
    const camera = await map.current?.getCamera();
    if (!camera) return;
    const { latitude, longitude } = camera.center;
    setSelectedId(null);
    setDraft({ id: `pin-${Date.now()}`, name: '', address: '', latitude, longitude, typeIds: [] });
    setMode('normal');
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
    setPlaces([...places, { ...draft, name: draft.name.trim() }]);
    Keyboard.dismiss();
    select(draft.id);
  }

  const showCard = mode === 'normal' && !draft && selected !== undefined;

  let addLabel = 'Add place';
  if (draft?.typeIds.length === 0) addLabel = 'Pick a type to add it';
  if (draft?.name.trim() === '') addLabel = 'Give it a name to add it';
  const canAdd = addLabel === 'Add place';

  const arrowTargets: ArrowTarget[] = places.map((place) => ({ ...place, colour: typeColour(place.typeIds) }));
  if (homeStation) arrowTargets.push({ ...homeStation, id: 'home-station', colour: colours.accent });
  if (homeAddress) arrowTargets.push({ ...homeAddress, id: 'home-address', colour: colours.accent });

  return (
    <View
      style={styles.screen}
      onLayout={(event) => setScreen(event.nativeEvent.layout)}
      onTouchStart={() => (touched.current = true)}>
      <MapView
        key={settings.theme}
        ref={map}
        style={styles.screen}
        provider={PROVIDER_GOOGLE}
        initialRegion={mapStart}
        userInterfaceStyle={settings.theme}
        toolbarEnabled={false}
        showsUserLocation={showMe}
        showsMyLocationButton={false}
        // The arrows are worked out for a flat map with north at the top
        rotateEnabled={false}
        pitchEnabled={false}
        onMapReady={openWhereIAm}
        onRegionChange={setRegion}
        onRegionChangeComplete={(newRegion) => {
          setRegion(newRegion);
          AsyncStorage.setItem('lastRegion', JSON.stringify(newRegion));
        }}
        onPress={(event) => {
          if (event.nativeEvent.action === 'marker-press') return;
          // Tapping away from the keyboard shouldn't lose what you're adding
          if (naming || Keyboard.isVisible()) Keyboard.dismiss();
          else close();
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

      {mode === 'normal' && (
        <View style={[styles.top, { top: insets.top + 10 }]}>
          <PlaceSearch placeholder="Find a spot" onPick={pickResult} />
        </View>
      )}

      {mode === 'droppingPin' && (
        <View style={styles.centre} pointerEvents="none">
          <MaterialCommunityIcons name="map-marker" size={48} color={colours.accent} style={styles.centrePin} />
        </View>
      )}

      <KeyboardAvoidingView style={[styles.bottom, showCard && { bottom: cardHeight + 12 }]} behavior="padding" pointerEvents="box-none">
        {mode !== 'viewSaved' && (
          <Pressable
            style={[styles.roundButton, { backgroundColor: colours.surface, borderColor: colours.line }]}
            accessibilityLabel="Go to where I am"
            disabled={findingMe}
            onPress={goToMe}>
            {findingMe ? (
              <ActivityIndicator color={colours.accent} />
            ) : (
              <MaterialCommunityIcons name="crosshairs-gps" size={24} color={colours.accent} />
            )}
          </Pressable>
        )}
        {mode === 'normal' && settings.showHomeButton && homeView && (
          <Pressable
            style={[styles.roundButton, { backgroundColor: colours.surface, borderColor: colours.line }]}
            accessibilityLabel="Go home"
            onPress={goHome}>
            <MaterialCommunityIcons name="home" size={24} color={colours.accent} />
          </Pressable>
        )}

        {mode === 'normal' && !open && (
          <Pressable
            style={[styles.roundButton, { backgroundColor: colours.accent, borderColor: colours.accent }]}
            accessibilityLabel="Drop a pin"
            onPress={startPin}>
            <MaterialCommunityIcons name="map-marker-plus" size={24} color="#fff" />
          </Pressable>
        )}

        {mode === 'droppingPin' && (
          <View style={[styles.viewBar, { backgroundColor: colours.surface, borderColor: colours.line }]}>
            <Text style={[styles.viewText, { color: colours.text }]}>Move the map to put the pin on your spot</Text>
            <Pressable onPress={cancelPin} hitSlop={10}>
              <Text style={{ color: colours.muted, fontWeight: '600' }}>Cancel</Text>
            </Pressable>
            <Pressable style={[styles.saveButton, { backgroundColor: colours.accent }]} onPress={dropPin}>
              <Text style={styles.addText}>Add here</Text>
            </Pressable>
          </View>
        )}

        {(mode === 'settingView' || mode === 'viewSaved') && (
          <View style={[styles.viewBar, { backgroundColor: colours.surface, borderColor: colours.line }]}>
            <Text style={[styles.viewText, { color: colours.text }]}>
              {mode === 'viewSaved' ? 'Saved. The map will open here' : 'Move the map to how you like it'}
            </Text>
            {mode === 'viewSaved' ? (
              <MaterialCommunityIcons name="check-circle" size={24} color={colours.accent} />
            ) : (
              <>
                <Pressable onPress={() => setMode('normal')} hitSlop={10}>
                  <Text style={{ color: colours.muted, fontWeight: '600' }}>Cancel</Text>
                </Pressable>
                <Pressable style={[styles.saveButton, { backgroundColor: colours.accent }]} onPress={saveView}>
                  <Text style={styles.addText}>Save</Text>
                </Pressable>
              </>
            )}
          </View>
        )}

        {mode === 'normal' && draft && (
          <View style={[styles.card, { backgroundColor: colours.surface, borderColor: colours.line }]}>
            <View style={styles.cardTop}>
              {naming ? (
                <TextInput
                  key={draft.id}
                  style={[styles.cardName, styles.nameBox, { color: colours.text }]}
                  placeholder="Name this spot"
                  placeholderTextColor={colours.muted}
                  autoFocus
                  value={draft.name}
                  onChangeText={(name) => setDraft({ ...draft, name })}
                />
              ) : (
                <Text style={[styles.cardName, { color: colours.text }]}>{draft.name}</Text>
              )}
              <Pressable onPress={close} hitSlop={12} accessibilityLabel="Close">
                <MaterialCommunityIcons name="close" size={22} color={colours.muted} />
              </Pressable>
            </View>
            {draft.address !== '' && <Text style={{ color: colours.muted }}>{draft.address}</Text>}
            <TypePicker selected={draft.typeIds} onChange={(typeIds) => setDraft({ ...draft, typeIds })} />
            <Pressable
              style={[styles.addButton, { backgroundColor: colours.accent, opacity: canAdd ? 1 : 0.4 }]}
              disabled={!canAdd}
              onPress={addDraft}>
              <Text style={styles.addText}>{addLabel}</Text>
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>

      {showCard && screen.height > 0 && (
        <PlaceSheet
          place={selected}
          mapHeight={screen.height}
          topSpace={insets.top + 70}
          onClose={close}
          onSmallHeight={setCardHeight}
        />
      )}
    </View>
  );
}

function noop() {}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { position: 'absolute', left: 12, right: 12 },
  bottom: { position: 'absolute', left: 12, right: 12, bottom: 12, gap: 12 },
  centre: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  // Lifted so the tip of the pin is in the middle, not the centre of the icon
  centrePin: { transform: [{ translateY: -20 }] },
  roundButton: {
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
  nameBox: { padding: 0 },
  addButton: { borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  addText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
