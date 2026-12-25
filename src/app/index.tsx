import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import MapView, { LatLng, PROVIDER_GOOGLE, Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArrowTarget, EdgeArrows } from '../components/EdgeArrows';
import { NameInput } from '../components/NameInput';
import { Dot, GroupPin, HomePin, PlacePin } from '../components/Pins';
import { PlaceSearch } from '../components/PlaceSearch';
import { PlaceSheet } from '../components/PlaceSheet';
import { TypePicker } from '../components/TypePicker';
import type { FoundPlace } from '../lib/google';
import { Group, groupPins, HOME, MAX_ZOOM, pinScale, pixelsApart, STATION, ZOOM_STEP } from '../lib/groups';
import { followMe, getPosition, isLocationAllowed } from '../lib/location';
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
  const [typeNameFirst, setTypeNameFirst] = useState(true);
  const [showMe, setShowMe] = useState(false);
  const [me, setMe] = useState<LatLng | null>(null);
  const [cardHeight, setCardHeight] = useState(0);
  const [findingMe, setFindingMe] = useState(false);

  const selected = places.find((place) => place.id === selectedId);
  const open = draft ?? selected;
  // Places from Google already have a name, a dropped pin needs one
  const naming = draft?.id.startsWith('pin-') ?? false;

  // Google only picks its light or dark map when the map is created, so changing it makes a new map in the same spot
  const mapStart = useMemo(() => region, [settings.theme]);
  const zoom = screen.width ? Math.log2((360 * screen.width) / 256 / region.longitudeDelta) : 0;
  // Names show at one zoom and hide at a slightly lower one, so they can't flicker on and off in between
  const [showNames, setShowNames] = useState(false);
  useEffect(() => setShowNames((showing) => zoom >= (showing ? 12.5 : 13)), [zoom]);

  // Places on top of each other become one pin with a number
  const { groups, single } = useMemo(() => {
    const pins: { id: string; latitude: number; longitude: number }[] = [...places];
    if (homeAddress) pins.push({ ...homeAddress, id: HOME });
    if (homeStation) pins.push({ ...homeStation, id: STATION });
    return groupPins(pins);
  }, [places, homeAddress, homeStation]);
  // The zoom the pins are drawn for, in small steps. Like the names, it waits a bit before switching
  const [pinZoom, setPinZoom] = useState(0);
  useEffect(() => {
    const nearest = Math.min(MAX_ZOOM, Math.max(0, Math.round(zoom / ZOOM_STEP) * ZOOM_STEP));
    setPinZoom((current) => (Math.abs(zoom - current) < 0.17 ? current : nearest));
  }, [zoom]);

  const scale = pinScale(pinZoom);

  const homeGroup = groups.find((group) => group.shownOn === HOME && group.zooms.has(pinZoom));
  const stationGroup = groups.find((group) => group.shownOn === STATION && group.zooms.has(pinZoom));

  const stationHidden = homeGroup?.ids.includes(STATION) ?? false;

  // Google always draws your blue dot on top, so when it would cover home or the station it goes on their pin instead
  useFocusEffect(useCallback(() => (showMe ? followMe(setMe) : undefined), [showMe]));
  const [meAt, setMeAt] = useState<string | null>(null);
  useEffect(() => {
    setMeAt((current) => {
      const covers = (id: string, pin: LatLng | null) =>
        me !== null && pin !== null && pixelsApart(me, pin, zoom) < (current === id ? 30 : 24);
      if (covers(HOME, homeAddress)) return HOME;
      if (!stationHidden && covers(STATION, homeStation)) return STATION;
      return null;
    });
  }, [me, zoom, homeAddress, homeStation, stationHidden]);

  const openGroup = useCallback((group: Group) => {
    map.current?.animateCamera({ center: group, zoom: group.splitsAt }, { duration: 500 });
  }, []);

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
    setTypeNameFirst(true);
    newPlaceAt(camera.center);
  }

  // Holding the map drops a pin there, like Google Maps. Holding somewhere else moves it
  function holdMap(spot: LatLng) {
    if (mode === 'settingView' || mode === 'viewSaved') return;
    if (draft && naming) {
      setDraft({ ...draft, latitude: spot.latitude, longitude: spot.longitude });
    } else {
      // The keyboard would cover the map while you're still getting the pin in the right place
      setTypeNameFirst(false);
      newPlaceAt(spot);
    }
    // The bottom half is where the card goes, so bring the pin out from behind it
    if (spot.latitude < region.latitude) map.current?.animateCamera({ center: spot }, { duration: 300 });
  }

  function newPlaceAt({ latitude, longitude }: LatLng) {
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
  if (homeStation) arrowTargets.push({ ...homeStation, id: STATION, colour: colours.accent });
  if (homeAddress) arrowTargets.push({ ...homeAddress, id: HOME, colour: colours.accent });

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
        showsUserLocation={showMe && !meAt}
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
        onLongPress={(event) => holdMap(event.nativeEvent.coordinate)}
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
            scale={scale}
            visible={place === draft || place.id === open?.id || single.get(pinZoom)?.has(place.id) === true}
            showName={showNames}
            darkMap={settings.theme === 'dark'}
            selected={place.id === open?.id}
            onPress={place === draft ? noop : select}
          />
        ))}
        {groups.map(
          (group) =>
            !group.shownOn && (
              <GroupPin
                key={`group-${group.id}`}
                group={group}
                scale={scale}
                visible={group.zooms.has(pinZoom)}
                onPress={openGroup}
              />
            ),
        )}
        {homeStation && (
          <HomePin
            key={STATION}
            icon="train"
            visible={!stationHidden}
            meHere={meAt === STATION}
            group={stationGroup}
            onOpenGroup={openGroup}
            title={homeStation.name}
            latitude={homeStation.latitude}
            longitude={homeStation.longitude}
            colour={colours.accent}
            scale={scale}
          />
        )}
        {homeAddress && (
          <HomePin
            key={HOME}
            icon="home"
            visible
            meHere={meAt === HOME}
            group={homeGroup}
            onOpenGroup={openGroup}
            title="Home"
            latitude={homeAddress.latitude}
            longitude={homeAddress.longitude}
            colour={colours.accent}
            scale={scale}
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
          {/* The same dot it turns into once it's dropped */}
          <View style={{ transform: [{ scale }] }}>
            <Dot colour={typeColour([])} selected />
          </View>
        </View>
      )}

      <KeyboardAvoidingView
        style={[styles.bottom, showCard && { bottom: cardHeight + 12 }]}
        // Android already shrinks the app to fit the keyboard, so doing it here too would push the card up twice
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        pointerEvents="box-none">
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
          <View style={[styles.card, { backgroundColor: colours.surface, borderColor: colours.line }]}>
            <View style={styles.hint}>
              <MaterialCommunityIcons name="gesture-tap-hold" size={24} color={colours.accent} />
              <Text style={[styles.viewText, { color: colours.text, fontWeight: '600' }]}>Hold down on the map to drop a pin</Text>
            </View>
            <View style={styles.hint}>
              <MaterialCommunityIcons name="cursor-move" size={24} color={colours.muted} />
              <Text style={[styles.viewText, { color: colours.muted }]}>Or move and zoom the map, then tap Add here</Text>
            </View>
            <View style={styles.pinButtons}>
              <Pressable onPress={cancelPin} hitSlop={10}>
                <Text style={{ color: colours.muted, fontWeight: '600' }}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.saveButton, { backgroundColor: colours.accent }]} onPress={dropPin}>
                <Text style={styles.addText}>Add here</Text>
              </Pressable>
            </View>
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
                  autoFocus={typeNameFirst}
                  value={draft.name}
                  onChangeText={(name) => setDraft({ ...draft, name })}
                />
              ) : (
                <NameInput
                  key={draft.id}
                  name={draft.name}
                  onChange={(name) => setDraft({ ...draft, name })}
                  style={[styles.cardName, styles.nameBox]}
                />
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
  hint: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pinButtons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 20 },
  saveButton: { borderRadius: 14, paddingVertical: 10, paddingHorizontal: 18 },
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', gap: 12 },
  cardName: { flex: 1, fontSize: 19, fontWeight: '700' },
  nameBox: { padding: 0 },
  addButton: { borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  addText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
