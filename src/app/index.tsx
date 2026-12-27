import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Keyboard,
  PixelRatio,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import MapView, { LatLng, Polyline, PROVIDER_GOOGLE, Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { showDialog } from '../components/Dialog';
import { ArrowTarget, EdgeArrows } from '../components/EdgeArrows';
import { FilterButton, Filters, SwipeAway } from '../components/Filters';
import { NameInput } from '../components/NameInput';
import { appReady } from '../components/Opening';
import { Dot, GroupPin, HomePin, PlacePin } from '../components/Pins';
import { PlaceSearch } from '../components/PlaceSearch';
import { PlaceSheet, TrainStation } from '../components/PlaceSheet';
import { Tappable } from '../components/Tappable';
import { TypePicker } from '../components/TypePicker';
import { FoundPlace, isOnGoogle } from '../lib/google';
import { Group, groupPins, HOME, MAX_ZOOM, pinScale, pixelsApart, STATION, ZOOM_STEP } from '../lib/groups';
import { useFullScreen, useLift } from '../lib/keyboard';
import { followMe, getPosition, isLocationAllowed } from '../lib/location';
import { NORMAL_ZOOM, Place, useApp } from '../lib/store';

// Roughly the whole of the UK, used until a home is set
const UK = { latitude: 54.5, longitude: -3.5, latitudeDelta: 11, longitudeDelta: 11 };
// How close it zooms in on a place, in degrees across the screen. It's a bit under a mile
const CLOSE_UP = 0.02;

function around({ latitude, longitude }: { latitude: number; longitude: number }, size: number): Region {
  return { latitude, longitude, latitudeDelta: size, longitudeDelta: size };
}

export default function MapScreen() {
  const { places, shownPlaces, clearFilter, setPlaces, types, settings, changeSettings, lastRegion, theme, colours, typeColour } = useApp();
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
  const { screen, keyboardCover, onLayout } = useFullScreen();
  const [draft, setDraft] = useState<Place | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Goes up each time you tap a place, so tapping the same one again goes back to it
  const [taps, setTaps] = useState(0);
  // Changes each time a place is opened from the Places tab, so its card opens fully
  const [openedFully, setOpenedFully] = useState<string | null>(null);
  const [mode, setMode] = useState<'normal' | 'settingView' | 'viewSaved' | 'droppingPin'>('normal');
  const [typeNameFirst, setTypeNameFirst] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showMe, setShowMe] = useState(false);
  const [me, setMe] = useState<LatLng | null>(null);
  const [cardHeight, setCardHeight] = useState(0);
  const [foundStation, setFoundStation] = useState<TrainStation | null>(null);
  const [findingMe, setFindingMe] = useState(false);
  // If you've moved the map yourself since opening a place
  const movedMap = useRef(false);
  // For moving the map from another tab. Android remakes the map when you come back to it, which can lose the move,
  // so it's done again once the map is ready
  const goingTo = useRef<Region | null>(null);

  const selected = places.find((place) => place.id === selectedId);
  const open = draft ?? selected;
  // The station for the place you have open. It can still be the last place's for a moment
  const station = foundStation?.placeId === selectedId ? foundStation : null;
  // Places from Google already have a name, a dropped pin needs one
  const naming = draft?.id.startsWith('pin-') ?? false;

  // Google only picks its light or dark map when the map is created, so changing it makes a new map in the same spot
  const mapStart = useMemo(() => region, [theme]);
  const zoom = screen.width ? Math.log2((360 * screen.width) / 256 / region.longitudeDelta) : 0;
  // Names show at one zoom and hide at a slightly lower one, so they can't flicker on and off in between
  const [showNames, setShowNames] = useState(false);
  useEffect(() => setShowNames((showing) => zoom >= (showing ? 12.5 : 13)), [zoom]);

  // Places on top of each other become one pin with a number
  const { groups, single } = useMemo(() => {
    const pins: { id: string; latitude: number; longitude: number }[] = [...shownPlaces];
    if (homeAddress) pins.push({ ...homeAddress, id: HOME });
    if (homeStation) pins.push({ ...homeStation, id: STATION });
    return groupPins(pins);
  }, [shownPlaces, homeAddress, homeStation]);
  // A group is the colour most of its places are
  const groupColours = useMemo(() => {
    const mostCommon = (ids: string[]) => {
      const inside = shownPlaces.filter((place) => ids.includes(place.id)).map((place) => typeColour(place.typeIds));
      const howMany = (colour: string) => inside.filter((other) => other === colour).length;
      return inside.sort((a, b) => howMany(b) - howMany(a))[0];
    };
    return new Map(groups.map((group) => [group.id, mostCommon(group.ids)]));
  }, [groups, types]);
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
    // They only just come apart at splitsAt. Each zoom level after that doubles the gap
    map.current?.animateCamera({ center: group, zoom: group.splitsAt + 2 }, { duration: 500 });
  }, []);

  const close = useCallback(() => {
    setDraft(null);
    setSelectedId(null);
  }, []);

  const select = useCallback((id: string) => {
    setDraft(null);
    setOpenedFully(null);
    setSelectedId(id);
    setTaps((count) => count + 1);
    movedMap.current = false;
  }, []);

  // The part of the map to show so these spots fit between the search bar and the card, no closer than "closest".
  // The card hasn't been measured the first time, so this is about how tall it is
  function viewOf(spots: LatLng[], closest = CLOSE_UP, card = cardHeight || 260): Region {
    const top = (insets.top + 80) / screen.height;
    const bottom = card / screen.height;
    const latitudes = spots.map((spot) => spot.latitude);
    const longitudes = spots.map((spot) => spot.longitude);
    const [south, north] = [Math.min(...latitudes), Math.max(...latitudes)];
    const [west, east] = [Math.min(...longitudes), Math.max(...longitudes)];
    const middle = (south + north) / 2;
    // How many degrees tall the screen is for each degree wide
    const shape = (Math.cos((middle * Math.PI) / 180) * screen.height) / screen.width;
    // They fill 60% of the space, which leaves room for their names
    const longitudeDelta = Math.max((east - west) / 0.6, (north - south) / 0.6 / (1 - top - bottom) / shape, closest);
    const latitudeDelta = longitudeDelta * shape;
    return { latitude: middle - (latitudeDelta * (bottom - top)) / 2, longitude: (west + east) / 2, latitudeDelta, longitudeDelta };
  }

  function showView(newView: Region) {
    if (goingTo.current) goingTo.current = newView;
    map.current?.animateToRegion(newView, 600);
  }

  // Zooms in on a place when you tap it. If you're already closer than that, it stays that close
  useEffect(() => {
    if (selected) showView(viewOf([selected], Math.min(CLOSE_UP, region.longitudeDelta)));
  }, [taps]);

  // If you'd get the train there, it goes to the middle of the line to its station instead, with both fitting.
  // A station that's been looked up before is known straight away, so the map only moves once
  useEffect(() => {
    if (station && selected && !movedMap.current) showView(viewOf([selected, station]));
  }, [station, taps]);

  function goTo(place: { latitude: number; longitude: number }, size = CLOSE_UP) {
    map.current?.animateToRegion(around(place, size), 600);
  }

  function jumpTo(newRegion: Region) {
    goingTo.current = newRegion;
    map.current?.animateToRegion(newRegion, 0);
  }

  function onMapReady() {
    appReady();
    if (goingTo.current) jumpTo(goingTo.current);
    openWhereIAm();
  }

  // Opened from the Places tab. "at" changes each time, so the same place can be opened twice
  const { place: openedId, at, setView, search } = useLocalSearchParams<{ place?: string; at?: string; setView?: string; search?: string }>();
  useEffect(() => {
    const place = places.find((p) => p.id === openedId);
    if (place) {
      select(place.id);
      setOpenedFully(at ?? null);
      jumpTo(viewOf(station && place.id === selectedId ? [place, station] : [place]));
    }
    // Home and the station don't have a card, so they're just shown on the map
    const homePlace = openedId === HOME ? homeAddress : openedId === STATION ? homeStation : null;
    if (homePlace) {
      close();
      jumpTo(around(homePlace, CLOSE_UP));
    }
  }, [at]);

  // Opened from Settings to set the custom view
  useEffect(() => {
    if (!setView) return;
    close();
    setMode('settingView');
    if (customView) jumpTo(customView);
  }, [setView]);

  // Add place in the Places tab opens the search bar. A new key makes a new bar, which starts with the keyboard open
  const [searchKey, setSearchKey] = useState('');
  useEffect(() => {
    if (!search) return;
    close();
    setSearchKey(search);
  }, [search]);
  // The bar goes away while you drop a pin or set the view, and shouldn't open the keyboard when it comes back
  useEffect(() => {
    if (mode !== 'normal') setSearchKey('');
  }, [mode]);

  useFocusEffect(
    useCallback(() => {
      isLocationAllowed().then(setShowMe);
      // Leaving the tab cancels setting the custom view or dropping a pin
      return () => {
        setMode('normal');
        setFiltersOpen(false);
        goingTo.current = null;
      };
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

  function showAll() {
    map.current?.animateToRegion(viewOf(shownPlaces, NORMAL_ZOOM, 0), 600);
  }

  async function goToMe() {
    setFindingMe(true);
    try {
      const position = await getPosition();
      setShowMe(true);
      goTo(position);
    } catch (e) {
      showDialog({ title: 'Location unavailable', message: (e as Error).message });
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
      // It stays where you left it. The current location button says what's wrong
    }
  }

  function cancelPin() {
    close();
    setMode('normal');
  }

  // Android's back swipe cancels what you're doing instead of leaving the app
  const canCancel = draft !== null || mode !== 'normal';
  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!canCancel) return false;
        cancelPin();
        return true;
      });
      return () => listener.remove();
    }, [canCancel]),
  );

  function startPin() {
    close();
    setFiltersOpen(false);
    setMode('droppingPin');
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
    setFiltersOpen(false);
    setSelectedId(null);
    setDraft({ id: `pin-${Date.now()}`, name: '', address: '', latitude, longitude, typeIds: [] });
    setMode('normal');
  }

  // Show the new home view as soon as it's changed in Settings
  const firstRun = useRef(true);
  useEffect(() => {
    if (!firstRun.current && openOn !== 'last' && homeView) jumpTo(homeView);
    firstRun.current = false;
  }, [homeView?.latitude, homeView?.longitude, homeView?.longitudeDelta]);

  function pickResult(found: FoundPlace) {
    if (places.some((place) => place.id === found.id)) {
      select(found.id);
    } else if (!isOnGoogle(found)) {
      // From coordinates, so it needs a name like any dropped pin
      goTo(found);
      setTypeNameFirst(false);
      newPlaceAt(found);
    } else {
      goTo(found);
      setSelectedId(null);
      setDraft({ ...found, typeIds: [] });
    }
  }

  function addDraft() {
    if (!draft) return;
    setPlaces([...places, { ...draft, name: draft.name.trim() }]);
    // Otherwise the new place could be hidden as soon as it's added
    clearFilter();
    Keyboard.dismiss();
    select(draft.id);
  }

  const showCard = mode === 'normal' && !draft && selected !== undefined;
  // The buttons stay where they are while you're searching
  const lift = useLift(open ? keyboardCover : 0);

  let addLabel = 'Add place';
  if (draft?.typeIds.length === 0) addLabel = 'Choose a tag first';
  if (draft?.name.trim() === '') addLabel = 'Add a name first';
  const canAdd = addLabel === 'Add place';

  const arrowTargets: ArrowTarget[] = shownPlaces.map((place) => ({ ...place, colour: typeColour(place.typeIds) }));
  if (homeStation) arrowTargets.push({ ...homeStation, id: STATION, colour: colours.accent });
  if (homeAddress) arrowTargets.push({ ...homeAddress, id: HOME, colour: colours.accent });

  return (
    <View style={styles.clip} onLayout={onLayout} onTouchStart={() => (touched.current = true)}>
      <View style={screen.height > 0 ? { height: screen.height } : styles.screen}>
        <MapView
          key={theme}
          ref={map}
          style={styles.screen}
          provider={PROVIDER_GOOGLE}
          initialRegion={mapStart}
          userInterfaceStyle={theme}
          toolbarEnabled={false}
          // Google would centre the pin first, before it zooms in
          moveOnMarkerPress={false}
          showsUserLocation={showMe && !meAt}
          showsMyLocationButton={false}
          // The arrows are worked out for a flat map with north at the top
          rotateEnabled={false}
          pitchEnabled={false}
          onMapReady={onMapReady}
          onRegionChange={(newRegion, { isGesture }) => {
            setRegion(newRegion);
            if (isGesture) movedMap.current = true;
          }}
          onRegionChangeComplete={(newRegion) => {
            setRegion(newRegion);
            AsyncStorage.setItem('lastRegion', JSON.stringify(newRegion));
          }}
          onLongPress={(event) => holdMap(event.nativeEvent.coordinate)}
          onPress={(event) => {
            if (event.nativeEvent.action === 'marker-press') return;
            // Tapping away from the keyboard shouldn't lose what you're adding
            if (naming || Keyboard.isVisible()) Keyboard.dismiss();
            else if (filtersOpen) setFiltersOpen(false);
            else close();
          }}>
          {station && selected && (
            <Polyline
              coordinates={[station, selected]}
              strokeColor={typeColour(selected.typeIds)}
              strokeWidth={5}
              // With round ends, this makes dots
              lineCap="round"
              lineDashPattern={[1, PixelRatio.getPixelSizeForLayoutSize(6)]}
              zIndex={1}
            />
          )}
          {station && selected && !station.isHome && (
            <HomePin
              key={station.id}
              icon="train"
              visible
              meHere={false}
              onOpenGroup={noop}
              name={station.name}
              showName
              darkMap={theme === 'dark'}
              latitude={station.latitude}
              longitude={station.longitude}
              colour={typeColour(selected.typeIds)}
              scale={scale}
            />
          )}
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
              darkMap={theme === 'dark'}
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
                  colour={groupColours.get(group.id)!}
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
              name={homeStation.name}
              showName={showNames}
              darkMap={theme === 'dark'}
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
              name="Home"
              showName={showNames}
              darkMap={theme === 'dark'}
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
              if (target.id.startsWith('home-')) goTo(target);
              else select(target.id);
            }}
          />
        )}

        {mode === 'droppingPin' && (
          <View style={styles.centre} pointerEvents="none">
            {/* The same dot it turns into once it's dropped */}
            <View style={{ transform: [{ scale }] }}>
              <Dot colour={typeColour([])} selected />
            </View>
          </View>
        )}

        <Animated.View
          style={[styles.bottom, showCard && { bottom: cardHeight + 12 }, { transform: [{ translateY: lift }] }]}
          pointerEvents="box-none">
          {mode === 'normal' && settings.showAllButton && !open && shownPlaces.length > 0 && (
            <Tappable
              style={[styles.roundButton, { backgroundColor: colours.surface, borderColor: colours.line }]}
              accessibilityLabel="Show all places"
              onPress={showAll}>
              <MaterialCommunityIcons name="fit-to-screen-outline" size={24} color={colours.accent} />
            </Tappable>
          )}
          {mode !== 'viewSaved' && settings.showLocationButton && (
            <Tappable
              style={[styles.roundButton, { backgroundColor: colours.surface, borderColor: colours.line }]}
              accessibilityLabel="Current location"
              disabled={findingMe}
              onPress={goToMe}>
              {findingMe ? (
                <ActivityIndicator color={colours.accent} />
              ) : (
                <MaterialCommunityIcons name="crosshairs-gps" size={24} color={colours.accent} />
              )}
            </Tappable>
          )}
          {mode === 'normal' && settings.showHomeButton && homeView && (
            <Tappable
              style={[styles.roundButton, { backgroundColor: colours.surface, borderColor: colours.line }]}
              accessibilityLabel="Go home"
              onPress={goHome}>
              <MaterialCommunityIcons name="home" size={24} color={colours.accent} />
            </Tappable>
          )}

          {mode === 'normal' && settings.showAddButton && !open && (
            <Tappable
              style={[styles.roundButton, { backgroundColor: colours.accent, borderColor: colours.accent }]}
              accessibilityLabel="Drop a pin"
              onPress={startPin}>
              <MaterialCommunityIcons name="map-marker-plus" size={24} color="#fff" />
            </Tappable>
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
                <Tappable onPress={cancelPin} hitSlop={10}>
                  <Text style={{ color: colours.muted, fontSize: 16, fontWeight: '600' }}>Cancel</Text>
                </Tappable>
                <Tappable style={[styles.saveButton, { backgroundColor: colours.accent }]} onPress={dropPin}>
                  <Text style={styles.addText}>Add here</Text>
                </Tappable>
              </View>
            </View>
          )}

          {(mode === 'settingView' || mode === 'viewSaved') && (
            <View style={[styles.viewBar, { backgroundColor: colours.surface, borderColor: colours.line }]}>
              <Text style={[styles.viewText, { color: colours.text }]}>
                {mode === 'viewSaved' ? 'Saved. The map will open here' : 'Move the map to set your view'}
              </Text>
              {mode === 'viewSaved' ? (
                <MaterialCommunityIcons name="check-circle" size={24} color={colours.accent} />
              ) : (
                <>
                  <Tappable onPress={() => setMode('normal')} hitSlop={10}>
                    <Text style={{ color: colours.muted, fontSize: 16, fontWeight: '600' }}>Cancel</Text>
                  </Tappable>
                  <Tappable style={[styles.saveButton, { backgroundColor: colours.accent }]} onPress={saveView}>
                    <Text style={styles.addText}>Save</Text>
                  </Tappable>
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
                    placeholder="Name this place"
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
                <Tappable onPress={close} hitSlop={12} accessibilityLabel="Close">
                  <MaterialCommunityIcons name="close" size={24} color={colours.muted} />
                </Tappable>
              </View>
              {draft.address !== '' && <Text style={{ color: colours.muted }}>{draft.address}</Text>}
              <TypePicker selected={draft.typeIds} onChange={(typeIds) => setDraft({ ...draft, typeIds })} />
              <Tappable
                style={[styles.addButton, { backgroundColor: colours.accent, opacity: canAdd ? 1 : 0.4 }]}
                disabled={!canAdd}
                onPress={addDraft}>
                <Text style={styles.addText}>{addLabel}</Text>
              </Tappable>
            </View>
          )}
        </Animated.View>

        {/* After the map buttons, so its results go over them */}
        {mode === 'normal' && (
          <View style={[styles.top, { top: insets.top + 10, bottom: keyboardCover + 12 }]} pointerEvents="box-none">
            <PlaceSearch
              key={searchKey}
              autoFocus={searchKey !== ''}
              placeholder="Search for a place"
              places={places}
              onPick={pickResult}
              button={
                places.length > 0 && (
                  <FilterButton
                    onPress={() => {
                      Keyboard.dismiss();
                      setFiltersOpen(!filtersOpen);
                    }}
                  />
                )
              }>
              {filtersOpen && (
                <SwipeAway onClose={() => setFiltersOpen(false)}>
                  <Filters onClose={() => setFiltersOpen(false)} />
                </SwipeAway>
              )}
            </PlaceSearch>
          </View>
        )}

        {showCard && screen.height > 0 && (
          <PlaceSheet
            place={selected}
            openedFully={openedFully}
            mapHeight={screen.height}
            topSpace={insets.top + 70}
            keyboardCover={keyboardCover}
            onClose={close}
            onSmallHeight={setCardHeight}
            onStation={setFoundStation}
          />
        )}
      </View>
    </View>
  );
}

function noop() {}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  clip: { flex: 1, overflow: 'hidden' },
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
    borderRadius: 24,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  viewText: { flex: 1, fontSize: 15 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pinButtons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 20 },
  saveButton: { borderRadius: 14, paddingVertical: 10, paddingHorizontal: 18 },
  card: { borderRadius: 24, borderWidth: 1, padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', gap: 12 },
  cardName: { flex: 1, fontSize: 21, fontWeight: '700' },
  nameBox: { padding: 0 },
  addButton: { borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  addText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
