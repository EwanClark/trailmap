import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { MapMarker, Marker } from 'react-native-maps';

import type { Group } from '../lib/groups';

const AnimatedMarker = Animated.createAnimatedComponent(Marker);

// Android draws a pin once and keeps the picture, so it has to be told when something changes.
// Leaving tracksViewChanges on would redraw it constantly, so that's only on briefly
function useRedraw(...changes: unknown[]) {
  const marker = useRef<MapMarker>(null);
  const [tracksViewChanges, setTracksViewChanges] = useState(true);
  useEffect(() => {
    setTracksViewChanges(true);
    marker.current?.redraw();
    const timer = setTimeout(() => {
      marker.current?.redraw();
      setTracksViewChanges(false);
    }, 500);
    return () => clearTimeout(timer);
  }, changes);
  return { ref: marker, tracksViewChanges };
}

// Fades something in and out, and takes it off the map once it's gone so you can't tap what you can't see
function useFade(visible: boolean) {
  const [opacity] = useState(() => new Animated.Value(visible ? 1 : 0));
  const [onMap, setOnMap] = useState(visible);
  useEffect(() => {
    if (visible) setOnMap(true);
    Animated.timing(opacity, { toValue: visible ? 1 : 0, duration: 200, useNativeDriver: false }).start(({ finished }) => {
      if (finished && !visible) setOnMap(false);
    });
  }, [visible]);
  return { opacity, onMap };
}

export function Dot({ colour, selected }: { colour: string; selected: boolean }) {
  const size = selected ? 28 : 20;
  return (
    <View style={styles.ring}>
      <View style={[styles.dot, { width: size, height: size, borderRadius: size / 2, backgroundColor: colour }]} />
    </View>
  );
}

type PlacePinProps = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  colour: string;
  scale: number;
  // False while it's part of a group
  visible: boolean;
  showName: boolean;
  darkMap: boolean;
  selected: boolean;
  onPress: (id: string) => void;
};

export const PlacePin = memo(function PlacePin(props: PlacePinProps) {
  const { id, name, latitude, longitude, colour, scale, visible, showName, darkMap, selected, onPress } = props;
  const { opacity, onMap } = useFade(visible);
  const redraw = useRedraw(colour, scale, selected, onMap);

  return (
    <>
      {onMap && (
        <AnimatedMarker
          {...redraw}
          coordinate={{ latitude, longitude }}
          anchor={{ x: 0.5, y: 0.5 }}
          zIndex={selected ? 5 : 2}
          opacity={opacity}
          onPress={() => onPress(id)}>
          <View style={[styles.pin, { transform: [{ scale }] }]} collapsable={false}>
            <Dot colour={colour} selected={selected} />
          </View>
        </AnimatedMarker>
      )}
      <PinName
        name={name}
        latitude={latitude}
        longitude={longitude}
        visible={visible && showName && name !== ''}
        darkMap={darkMap}
        onPress={() => onPress(id)}
      />
    </>
  );
});

type PinNameProps = {
  name: string;
  latitude: number;
  longitude: number;
  visible: boolean;
  darkMap: boolean;
  onPress?: () => void;
};

// Separate from the dot, so the dot doesn't move when the name comes and goes
function PinName({ name, latitude, longitude, visible, darkMap, onPress }: PinNameProps) {
  const { opacity, onMap } = useFade(visible);
  const redraw = useRedraw(name, darkMap, onMap);
  const outline = darkMap ? '#2a323a' : '#fff';

  if (!onMap) return null;
  return (
    <AnimatedMarker
      {...redraw}
      coordinate={{ latitude, longitude }}
      anchor={{ x: 0.5, y: 0 }}
      zIndex={1}
      opacity={opacity}
      onPress={onPress}>
      <View style={styles.underDot} collapsable={false}>
        <View>
          {/* Phones can't outline text, so this is the name in the outline colour, nudged each way behind it */}
          {OUTLINE.map(([x, y]) => (
            <Text key={`${x},${y}`} numberOfLines={1} style={[styles.name, styles.outline, { left: x, right: -x, top: y, color: outline }]}>
              {name}
            </Text>
          ))}
          <Text numberOfLines={1} style={[styles.name, { color: darkMap ? '#f1f3f5' : '#1d1f23' }]}>
            {name}
          </Text>
        </View>
      </View>
    </AnimatedMarker>
  );
}

type GroupPinProps = { group: Group; scale: number; visible: boolean; onPress: (group: Group) => void };

// Stands in for places too close together to tell apart
export const GroupPin = memo(function GroupPin({ group, scale, visible, onPress }: GroupPinProps) {
  const { opacity, onMap } = useFade(visible);
  const redraw = useRedraw(group.count, scale, onMap);

  if (!onMap) return null;
  return (
    <AnimatedMarker
      {...redraw}
      coordinate={{ latitude: group.latitude, longitude: group.longitude }}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={2}
      opacity={opacity}
      onPress={() => onPress(group)}>
      <View style={[styles.pin, { transform: [{ scale }] }]} collapsable={false}>
        <View style={styles.ring}>
          <View style={styles.group}>
            <Text style={styles.count}>{group.count}</Text>
          </View>
        </View>
      </View>
    </AnimatedMarker>
  );
});

type HomePinProps = {
  icon: 'home' | 'train';
  name: string;
  latitude: number;
  longitude: number;
  colour: string;
  scale: number;
  visible: boolean;
  // You're here, so your blue dot goes in the corner instead of covering the icon
  meHere: boolean;
  showName: boolean;
  darkMap: boolean;
  // Set when other pins are hidden underneath it
  group?: Group;
  onOpenGroup: (group: Group) => void;
};

export function HomePin(props: HomePinProps) {
  const { icon, name, latitude, longitude, colour, scale, visible, meHere, showName, darkMap, group, onOpenGroup } = props;
  const { opacity, onMap } = useFade(visible);
  const count = group?.count ?? 0;
  const redraw = useRedraw(colour, scale, count, meHere, onMap);

  return (
    <>
      {onMap && (
        <AnimatedMarker
          {...redraw}
          coordinate={{ latitude, longitude }}
          anchor={{ x: 0.5, y: 0.5 }}
          // Home goes over everything, even the place you have open
          zIndex={icon === 'home' ? 6 : 4}
          opacity={opacity}
          onPress={() => group && onOpenGroup(group)}>
          <View style={[styles.homePin, { transform: [{ scale }] }]} collapsable={false}>
            <View style={[styles.home, { backgroundColor: colour }]}>
              <MaterialCommunityIcons name={icon} size={18} color="#fff" />
            </View>
            {count > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeCount}>{count}</Text>
              </View>
            )}
            {meHere && <View style={styles.me} />}
          </View>
        </AnimatedMarker>
      )}
      <PinName
        name={name}
        latitude={latitude}
        longitude={longitude}
        visible={visible && showName && !group}
        darkMap={darkMap}
      />
    </>
  );
}

const OUTLINE = [
  [-1.5, 0],
  [1.5, 0],
  [0, -1.5],
  [0, 1.5],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

const styles = StyleSheet.create({
  // Fits the biggest dot, so the pin stays the same size and only the dot inside it changes
  pin: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  // A thin dark edge, so the white one still shows up on light maps
  ring: { padding: 1.5, borderRadius: 30, backgroundColor: 'rgba(0, 0, 0, 0.55)' },
  dot: { borderWidth: 2, borderColor: '#fff' },
  underDot: { paddingTop: 16, paddingBottom: 2 },
  name: { maxWidth: 160, paddingHorizontal: 4, fontSize: 12, fontWeight: '700' },
  outline: { position: 'absolute' },
  group: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 5,
    borderRadius: 14,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { color: '#1d1f23', fontSize: 14, fontWeight: '700' },
  // Leaves room for the corners, so the pin stays the same size with or without them
  homePin: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.55)',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeCount: { color: '#1d1f23', fontSize: 11, lineHeight: 14, fontWeight: '700' },
  // Looks like Google's own blue dot
  me: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#fff',
    backgroundColor: '#4285f4',
  },
  home: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
