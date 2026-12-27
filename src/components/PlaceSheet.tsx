import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from 'expo-router';
import { ComponentRef, memo, useCallback, useDeferredValue, useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Keyboard,
  NativeScrollEvent,
  NativeSyntheticEvent,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import type { FoundPlace } from '../lib/google';
import { useGoogleInfo } from '../lib/googleInfo';
import { describeHours, usefulHours } from '../lib/hours';
import { useLift } from '../lib/keyboard';
import { mainPhotoOf } from '../lib/photos';
import { Place, useApp } from '../lib/store';
import { STAR } from '../lib/theme';
import { useWeather } from '../lib/weather';
import { AddPlace } from './AddPlace';
import { Backdrop } from './Backdrop';
import { confirmDelete } from './Dialog';
import { TravelSummary, useTravel } from './GettingThere';
import { NameInput } from './NameInput';
import { PlaceDetails } from './PlaceDetails';
import { PlaceMenu } from './PlaceMenu';
import { Tappable } from './Tappable';
import { WeatherSummary } from './WeatherInfo';

type Props = {
  place: Place;
  // False when you're only looking at it
  added: boolean;
  // Set when it should start fully open. A new value opens it again
  openedFully: string | null;
  // The height of the map, and how much of it to leave showing when the card is open
  mapHeight: number;
  topSpace: number;
  keyboardCover: number;
  onClose: () => void;
  // How tall the small card is, so the map buttons can sit above it
  onSmallHeight: (height: number) => void;
  // The station you'd get the train to, so the map can show it
  onStation: (station: TrainStation | null) => void;
};

export type TrainStation = FoundPlace & { placeId: string; isHome: boolean };

// One card for a place. It sits small at the bottom of the map and follows your finger up to show everything
export const PlaceSheet = memo(function PlaceSheet({ place, added, openedFully, mapHeight, topSpace, keyboardCover, onClose, onSmallHeight, onStation }: Props) {
  const { types, changePlace, deletePlace, typeColour, colours } = useApp();
  const weather = useWeather(place);
  const travel = useTravel(place);
  useGoogleInfo(place);
  // The small card shows first, then this fills in the rest, so it slides up as soon as you tap a pin
  const detailsId = useDeferredValue(place.id, null);
  const { stations, closestIsHome } = travel.train;
  const station = travel.modes.includes('train') ? stations?.[0] : undefined;
  useEffect(() => {
    if (station) onStation({ ...station, placeId: place.id, isHome: closestIsHome });
    return () => onStation(null);
  }, [place.id, station?.id, closestIsHome]);

  const height = mapHeight - topSpace;
  // 0 is fully open, 1 is small and 2 is closed. The screen can then change size without the card having to move
  const [position] = useState(() => new Animated.Value(2));
  // The small card is also the part that stays at the top when it's open
  const [smallHeight, setSmallHeight] = useState(0);
  const cardShape = useWindowDimensions().width / (smallHeight || 1);
  const [isOpen, setIsOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  const [atTop, setAtTop] = useState(true);
  const [scrolled] = useState(() => new Animated.Value(0));
  const [draggingPhoto, setDraggingPhoto] = useState(false);

  // Only the small card moves up for the keyboard. The open one is already at the top, so its page gets shorter
  const lift = useLift(isOpen ? 0 : keyboardCover);
  // How far down the card is when it's small
  const small = height - smallHeight;
  // Google puts the town last, such as "Station Road, Crowthorne"
  const town = place.address.split(', ').pop();
  const openingHours = usefulHours(place.google?.hours);
  const hours = openingHours.length ? describeHours(openingHours) : null;
  const photo = mainPhotoOf(place);
  // Grey is hard to read on top of a photo
  const quiet = photo ? colours.text : colours.muted;
  const typeNames = types.filter((type) => place.typeIds.includes(type.id)).map((type) => type.name);

  function moveTo(toValue: number, speed = 0, whenDone?: () => void) {
    Animated.spring(position, {
      toValue,
      velocity: (speed * 1000) / small,
      stiffness: 320,
      damping: 34,
      mass: 1,
      overshootClamping: true,
      useNativeDriver: true,
    }).start(({ finished }) => finished && whenDone?.());
  }

  function open(speed = 0) {
    setIsOpen(true);
    moveTo(0, speed);
  }

  function shrink(speed = 0) {
    Keyboard.dismiss();
    setIsOpen(false);
    // So it starts from the top next time
    page.current?.scrollTo({ y: 0 });
    moveTo(1, speed);
  }

  function close(speed = 0) {
    moveTo(2, speed, onClose);
  }

  // Slides away first, and still deletes if the slide gets interrupted
  function slideAwayAndDelete() {
    Animated.timing(position, { toValue: 2, duration: 200, useNativeDriver: true }).start(() => {
      deletePlace(place);
      onClose();
    });
  }

  // Start small unless it's from the Places tab, including when a different place is picked
  const measured = smallHeight > 0;
  useEffect(() => {
    if (measured) onSmallHeight(smallHeight);
  }, [smallHeight]);
  useEffect(() => {
    if (!measured) return;
    page.current?.scrollTo({ y: 0, animated: false });
    if (openedFully) open();
    else shrink();
  }, [place.id, openedFully, measured]);

  // Dragging. This is made once, so it reads the latest values from a ref
  const latest = useRef({ isOpen, small, height, smallHeight, topSpace, open, shrink, close, draggingPhoto });
  latest.current = { isOpen, small, height, smallHeight, topSpace, open, shrink, close, draggingPhoto };
  const startedAt = useRef(0);

  function grab() {
    startedAt.current = latest.current.isOpen ? 0 : latest.current.small;
    position.stopAnimation((value) => {
      const { small, smallHeight } = latest.current;
      startedAt.current = value < 1 ? value * small : small + (value - 1) * smallHeight;
    });
  }

  function follow(dy: number) {
    const { small, smallHeight } = latest.current;
    const down = Math.max(0, startedAt.current + dy);
    position.setValue(down < small ? down / small : 1 + (down - small) / smallHeight);
  }

  function letGo(dy: number, vy: number) {
    const { isOpen, small, height, open, shrink, close } = latest.current;
    // Where it would end up if it kept sliding for a moment. A quarter of the way is enough to change size
    const heading = startedAt.current + dy + vy * 150;
    if (heading < (isOpen ? small / 4 : (small * 3) / 4)) open(vy);
    else if (!isOpen && heading > small + (height - small) / 2) close(vy);
    else shrink(vy);
  }

  const [drag] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: ({ nativeEvent }, { dx, dy }) => {
        const { isOpen, topSpace, smallHeight, draggingPhoto } = latest.current;
        if (draggingPhoto) return false;
        // Fingers move a little when they tap, so that isn't a drag yet
        if (Math.abs(dy) < 10 || Math.abs(dy) < Math.abs(dx)) return false;
        // When it's open, this is only for the part that stays at the top. The rest has its own below
        const startedOnTopPart = nativeEvent.pageY - dy < topSpace + smallHeight;
        return !isOpen || (dy > 0 && startedOnTopPart);
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: grab,
      onPanResponderMove: (_, { dy }) => follow(dy),
      onPanResponderRelease: (_, { dy, vy }) => letGo(dy, vy),
      onPanResponderTerminate: () => (latest.current.isOpen ? latest.current.open() : latest.current.shrink()),
    }),
  );

  // Pulling down on the page itself, once it's scrolled to the top. The phone's own scrolling would take
  // the finger before a PanResponder could
  const pull = usePanGesture({
    enabled: isOpen && atTop && !draggingPhoto,
    activeOffsetY: 5,
    failOffsetY: -5,
    failOffsetX: [-10, 10],
    disableReanimated: true,
    onActivate: grab,
    onUpdate: ({ translationY }) => follow(translationY),
    onDeactivate: ({ translationY, velocityY }) => letGo(translationY, velocityY / 1000),
  });

  // Android's back swipe shrinks the card first, then closes it
  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener('hardwareBackPress', () => {
        if (latest.current.isOpen) latest.current.shrink();
        else latest.current.close();
        return true;
      });
      return () => listener.remove();
    }, []),
  );

  const translateY = Animated.add(position.interpolate({ inputRange: [0, 1, 2], outputRange: [0, small, height] }), lift);
  // Fades in as the page goes under the part that stays, and away again as the card shrinks
  const edge = Animated.multiply(
    scrolled.interpolate({ inputRange: [0, 24], outputRange: [0, 0.4], extrapolate: 'clamp' }),
    position.interpolate({ inputRange: [0, 1], outputRange: [1, 0], extrapolate: 'clamp' }),
  );
  const dim = position.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0], extrapolate: 'clamp' });

  return (
    <View style={styles.area} pointerEvents="box-none">
      <Animated.View style={[styles.dim, { opacity: dim }]} pointerEvents={isOpen ? 'auto' : 'none'}>
        <Pressable style={styles.grow} accessibilityLabel="Back to the map" onPress={() => shrink()} />
      </Animated.View>

      <Animated.View
        {...drag.panHandlers}
        style={[
          styles.sheet,
          { height },
          { backgroundColor: colours.surface, borderColor: colours.line, transform: [{ translateY }] },
        ]}>
        <Pressable
          accessibilityLabel={isOpen ? undefined : `See more about ${place.name}`}
          disabled={isOpen}
          onPress={() => open()}
          style={styles.top}
          onLayout={({ nativeEvent }) => setSmallHeight(nativeEvent.layout.height)}>
          {photo && <Backdrop photo={photo} spot={place.photoSpots?.[photo]} cardShape={cardShape} />}
          <View style={[styles.handle, { backgroundColor: quiet }]} />
          <View style={styles.header}>
            <View style={styles.grow}>
              {renaming ? (
                <NameInput
                  name={place.name}
                  autoFocus
                  onChange={(name) => changePlace(place.id, { name })}
                  onDone={() => setRenaming(false)}
                  style={styles.name}
                />
              ) : (
                <Text style={[styles.name, styles.nameText, { color: colours.text }]} accessibilityHint={added ? 'Tap to rename' : undefined} onPress={added ? () => setRenaming(true) : undefined}>
                  {place.name}
                </Text>
              )}
              {!!(town || hours || place.google?.parking) && (
                <Text numberOfLines={1} style={[styles.town, { color: quiet }]}>
                  {town}
                  {place.google?.parking && (
                    <>
                      {' '}
                      <MaterialCommunityIcons name="parking" size={15} accessibilityLabel="Has parking" />
                    </>
                  )}
                  {hours && ` · ${hours}`}
                </Text>
              )}
              {added && (
                <View style={styles.details}>
                  <View style={[styles.dot, { backgroundColor: typeColour(place.typeIds) }]} />
                  <Text style={[styles.types, { color: quiet }]}>
                    {typeNames.join(', ')}
                    {!!place.rating && (
                      <>
                        {' · '}
                        <Text style={{ color: STAR }}>★</Text> {place.rating}
                      </>
                    )}
                    {place.ridden && ' · Ridden'}
                  </Text>
                </View>
              )}
            </View>
            <View style={styles.buttons}>
              <PlaceMenu
                place={place}
                station={closestIsHome ? undefined : station}
                colour={quiet}
                onDelete={added ? () => confirmDelete(place, slideAwayAndDelete) : undefined}
              />
              <Tappable style={styles.close} onPress={() => close()} accessibilityLabel="Close">
                <MaterialCommunityIcons name="close" size={24} color={quiet} />
              </Tappable>
            </View>
          </View>
          <View style={styles.summary}>
            <WeatherSummary {...weather} />
            <TravelSummary {...travel} />
            {!added && <AddPlace key={place.id} place={place} />}
          </View>
        </Pressable>

        <View style={[styles.grow, Platform.OS === 'android' && isOpen && { paddingBottom: keyboardCover }]}>
          <GestureDetector gesture={pull}>
            <Animated.ScrollView
              ref={page}
              scrollEnabled={isOpen && !draggingPhoto}
              overScrollMode="never"
              bounces={false}
              keyboardShouldPersistTaps="handled"
              // Only works on iPhones. Android has the space added above instead
              automaticallyAdjustKeyboardInsets
              scrollEventThrottle={16}
              onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrolled } } }], {
                useNativeDriver: true,
                listener: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => setAtTop(nativeEvent.contentOffset.y < 1),
              })}>
              {detailsId === place.id && (
                <PlaceDetails
                  key={place.id}
                  place={place}
                  added={added}
                  cardShape={cardShape}
                  weather={weather}
                  travel={travel}
                  onDragging={setDraggingPhoto}
                />
              )}
            </Animated.ScrollView>
          </GestureDetector>
          <Animated.View pointerEvents="none" style={[styles.edge, { backgroundColor: colours.muted, opacity: edge }]} />
        </View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  area: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderBottomWidth: 0 },
  // Keeps the photo inside the card's round corners
  top: { borderTopLeftRadius: 23, borderTopRightRadius: 23, overflow: 'hidden' },
  edge: { position: 'absolute', top: 0, left: 0, right: 0, height: 1, boxShadow: '0 2px 8px rgba(0, 0, 0, 0.35)' },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginTop: 10, opacity: 0.5 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 },
  // Big enough to tap easily. The margins keep the icons in line with the name and the card's edge
  buttons: { flexDirection: 'row', margin: -10, marginLeft: 0 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  name: { padding: 0, fontSize: 21, fontWeight: '700' },
  // Only as wide as the name, so tapping beside it still opens the card
  nameText: { alignSelf: 'flex-start' },
  town: { marginTop: 2, fontSize: 15 },
  details: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  types: { flexShrink: 1, fontSize: 15 },
  summary: { gap: 6, paddingHorizontal: 16, paddingBottom: 18 },
});
