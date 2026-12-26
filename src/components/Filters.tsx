import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from 'expo-router';
import { ReactNode, startTransition, useCallback, useOptimistic, useRef, useState } from 'react';
import { Animated, BackHandler, LayoutAnimation, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { useApp } from '../lib/store';
import { Choices } from './Choices';
import { Stars } from './Stars';
import { Tappable } from './Tappable';
import { TypeChip } from './TypePicker';

// Has a dot on it while anything is being filtered out
export function FilterButton({ onPress }: { onPress: () => void }) {
  const { filtering, colours } = useApp();
  return (
    <Tappable
      onPress={() => {
        // Makes the filters grow and shrink instead of popping in
        LayoutAnimation.configureNext(LayoutAnimation.create(150, 'easeOut', 'opacity'));
        onPress();
      }}
      hitSlop={12}
      accessibilityLabel={filtering ? 'Filters, on' : 'Filters'}>
      <MaterialCommunityIcons name="tune-variant" size={22} color={filtering ? colours.accent : colours.muted} />
      {filtering && <View style={[styles.dot, { backgroundColor: colours.accent, borderColor: colours.surface }]} />}
    </Tappable>
  );
}

// Lets you swipe what's inside up and away
export function SwipeAway({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const height = useRef(0);
  // How far it's been moved. The box shrinks with it, because it's a margin
  const [moved] = useState(() => new Animated.Value(0));

  const slideTo = (toValue: number) => Animated.timing(moved, { toValue, duration: 150, useNativeDriver: false });

  const swipe = usePanGesture({
    // Less than it takes to start scrolling, so in Places this gets your finger before the page does
    activeOffsetY: -6,
    failOffsetY: 8,
    failOffsetX: [-15, 15],
    disableReanimated: true,
    onUpdate: ({ translationY }) => moved.setValue(Math.max(-height.current, Math.min(0, translationY))),
    onDeactivate: ({ translationY, velocityY, canceled }) => {
      // Where it would end up if it kept sliding for a moment
      const heading = translationY + velocityY * 0.15;
      if (!canceled && heading < -height.current / 3) slideTo(-height.current).start(onClose);
      else slideTo(0).start();
    },
  });

  return (
    <GestureDetector gesture={swipe}>
      <View style={styles.swipeAway} collapsable={false}>
        <Animated.View style={{ marginTop: moved }} onLayout={({ nativeEvent }) => (height.current = nativeEvent.layout.height)}>
          {children}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

// The map and the Places tab share the same filters
export function Filters({ onClose }: { onClose: () => void }) {
  const { places, shownPlaces, types, filter, changeFilter, clearFilter, filtering, colours } = useApp();
  // Lights up straight away, then the map catches up
  const [picked, setPicked] = useOptimistic(filter.typeIds);

  // Android's back swipe closes the filters first
  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener('hardwareBackPress', () => {
        onClose();
        return true;
      });
      return () => listener.remove();
    }, [onClose]),
  );

  function toggleType(id: string) {
    const typeIds = picked.includes(id) ? picked.filter((typeId) => typeId !== id) : [...picked, id];
    startTransition(() => {
      setPicked(typeIds);
      changeFilter({ typeIds });
    });
  }

  return (
    <View style={styles.filters}>
      <View style={styles.chips}>
        {types.map((type) => (
          <TypeChip key={type.id} type={type} on={picked.includes(type.id)} onPress={() => toggleType(type.id)} />
        ))}
      </View>
      <Choices
        options={[
          { value: 'any', label: 'All' },
          { value: 'ridden', label: 'Ridden' },
          { value: 'not', label: 'Not ridden' },
        ]}
        value={filter.ridden}
        onChange={(ridden) => changeFilter({ ridden })}
      />
      <View style={styles.row}>
        <Text style={[styles.label, { color: colours.text }]}>Minimum rating</Text>
        <Stars value={filter.rating} onChange={(rating) => changeFilter({ rating })} />
      </View>
      <View style={styles.row}>
        <Text style={{ color: colours.muted }}>
          Showing {shownPlaces.length} of {places.length}
        </Text>
        <Tappable disabled={!filtering} hitSlop={12} onPress={clearFilter}>
          <Text style={{ color: filtering ? colours.accent : colours.muted, fontWeight: '600' }}>Clear</Text>
        </Tappable>
      </View>
      <View style={[styles.handle, { backgroundColor: colours.muted }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { position: 'absolute', top: -3, right: -3, width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
  swipeAway: { overflow: 'hidden' },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginBottom: -6, opacity: 0.5 },
  filters: { gap: 14, padding: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  label: { flexShrink: 1, fontSize: 15 },
});
