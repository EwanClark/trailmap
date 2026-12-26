import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from 'expo-router';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Keyboard,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { FoundPlace } from '../lib/google';
import { useGoogleInfo } from '../lib/googleInfo';
import { describeHours, usefulHours } from '../lib/hours';
import { Place, useApp } from '../lib/store';
import { STAR } from '../lib/theme';
import { useWeather } from '../lib/weather';
import { confirmDelete } from './Dialog';
import { TravelSummary, useTravel } from './GettingThere';
import { NameInput } from './NameInput';
import { PlaceDetails } from './PlaceDetails';
import { Tappable } from './Tappable';
import { WeatherSummary } from './WeatherInfo';

type Props = {
  place: Place;
  // Set when it should start fully open. A new value opens it again
  openedFully: string | null;
  // The height of the map, and how much of it to leave showing when the card is open
  mapHeight: number;
  topSpace: number;
  onClose: () => void;
  // How tall the small card is, so the map buttons can sit above it
  onSmallHeight: (height: number) => void;
  // The station you'd get the train to, so the map can show it
  onStation: (station: TrainStation | null) => void;
};

export type TrainStation = FoundPlace & { placeId: string; isHome: boolean };

// One card for a place. It sits small at the bottom of the map and follows your finger up to show everything
export const PlaceSheet = memo(function PlaceSheet({ place, openedFully, mapHeight, topSpace, onClose, onSmallHeight, onStation }: Props) {
  const { types, changePlace, deletePlace, typeColour, colours } = useApp();
  const weather = useWeather(place);
  const travel = useTravel(place);
  useGoogleInfo(place);
  const { stations, closestIsHome } = travel.train;
  const station = travel.modes.includes('train') ? stations?.[0] : undefined;
  useEffect(() => {
    if (station) onStation({ ...station, placeId: place.id, isHome: closestIsHome });
    return () => onStation(null);
  }, [place.id, station?.id, closestIsHome]);

  const height = mapHeight - topSpace;
  // 0 is fully open, 1 is small and 2 is closed. The screen can then change size without the card having to move
  const [position] = useState(() => new Animated.Value(2));
  const [smallHeight, setSmallHeight] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const scrolled = useRef(0);

  // How far down the card is when it's small
  const small = height - smallHeight;
  // Google puts the town last, such as "Station Road, Crowthorne"
  const town = place.address.split(', ').pop();
  const openingHours = usefulHours(place.google?.hours);
  const hours = openingHours.length ? describeHours(openingHours) : null;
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
    moveTo(1, speed);
  }

  function close(speed = 0) {
    moveTo(2, speed, onClose);
  }

  function rename() {
    // An iPhone's keyboard would cover the small card. Android moves it up by itself
    if (Platform.OS === 'ios') open();
    setRenaming(true);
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
    if (!measured) return;
    if (openedFully) open();
    else shrink();
  }, [place.id, openedFully, measured]);

  // Dragging. This is made once, so it reads the latest values from a ref
  const latest = useRef({ isOpen, small, height, smallHeight, open, shrink, close });
  latest.current = { isOpen, small, height, smallHeight, open, shrink, close };
  const startedAt = useRef(0);
  const [drag] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => {
        if (Math.abs(dy) < 5 || Math.abs(dy) < Math.abs(dx)) return false;
        // When it's open, dragging up or being partway down the page is just scrolling
        return !latest.current.isOpen || (dy > 0 && scrolled.current <= 0);
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        startedAt.current = latest.current.isOpen ? 0 : latest.current.small;
        position.stopAnimation((value) => {
          const { small, smallHeight } = latest.current;
          startedAt.current = value < 1 ? value * small : small + (value - 1) * smallHeight;
        });
      },
      onPanResponderMove: (_, { dy }) => {
        const { small, smallHeight } = latest.current;
        const down = Math.max(0, startedAt.current + dy);
        position.setValue(down < small ? down / small : 1 + (down - small) / smallHeight);
      },
      onPanResponderRelease: (_, { dy, vy }) => {
        const { isOpen, small, height, open, shrink, close } = latest.current;
        // Where it would end up if it kept sliding for a moment
        const heading = startedAt.current + dy + vy * 150;
        if (heading < small / 2) open(vy);
        else if (!isOpen && heading > small + (height - small) / 2) close(vy);
        else shrink(vy);
      },
      onPanResponderTerminate: () => (latest.current.isOpen ? latest.current.open() : latest.current.shrink()),
    }),
  );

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

  const translateY = position.interpolate({ inputRange: [0, 1, 2], outputRange: [0, small, height] });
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
          // Holds on to the edge that shouldn't move when the keyboard changes the size of the screen
          isOpen ? { top: topSpace } : { height },
          { backgroundColor: colours.surface, borderColor: colours.line, transform: [{ translateY }] },
        ]}>
        <Pressable
          accessibilityLabel={isOpen ? undefined : `See more about ${place.name}`}
          disabled={isOpen}
          onPress={() => open()}
          onLayout={(event) => {
            setSmallHeight(event.nativeEvent.layout.height);
            onSmallHeight(event.nativeEvent.layout.height);
          }}>
          <View style={[styles.handle, { backgroundColor: colours.muted }]} />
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
                <Text style={[styles.name, styles.nameText, { color: colours.text }]} accessibilityHint="Tap to rename" onPress={rename}>
                  {place.name}
                </Text>
              )}
              {!!(town || hours || place.google?.parking) && (
                <Text numberOfLines={1} style={[styles.town, { color: colours.muted }]}>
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
              <View style={styles.details}>
                <View style={[styles.dot, { backgroundColor: typeColour(place.typeIds) }]} />
                <Text style={[styles.types, { color: colours.muted }]}>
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
            </View>
            <Tappable
              onPress={() => confirmDelete(place, slideAwayAndDelete)}
              hitSlop={8}
              accessibilityLabel={`Delete ${place.name}`}>
              <MaterialCommunityIcons name="trash-can-outline" size={22} color={colours.muted} />
            </Tappable>
            <Tappable onPress={() => close()} hitSlop={8} accessibilityLabel="Close">
              <MaterialCommunityIcons name="close" size={24} color={colours.muted} />
            </Tappable>
          </View>
          <View style={styles.summary}>
            <WeatherSummary {...weather} />
            <TravelSummary {...travel} />
          </View>
        </Pressable>

        <ScrollView
          scrollEnabled={isOpen}
          overScrollMode="never"
          bounces={false}
          keyboardShouldPersistTaps="handled"
          // Only iPhones need this. Android shrinks the whole app to fit the keyboard
          automaticallyAdjustKeyboardInsets
          scrollEventThrottle={16}
          onScroll={(event) => (scrolled.current = event.nativeEvent.contentOffset.y)}>
          <PlaceDetails key={place.id} place={place} weather={weather} travel={travel} />
        </ScrollView>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  area: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderBottomWidth: 0 },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginTop: 10, opacity: 0.5 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 16, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12 },
  grow: { flex: 1 },
  name: { padding: 0, fontSize: 21, fontWeight: '700' },
  // Only as wide as the name, so tapping beside it still opens the card
  nameText: { alignSelf: 'flex-start' },
  town: { marginTop: 2, fontSize: 15 },
  details: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  types: { flexShrink: 1, fontSize: 15 },
  summary: { gap: 6, paddingHorizontal: 18, paddingBottom: 18 },
});
