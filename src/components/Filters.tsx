import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from 'expo-router';
import { startTransition, useCallback, useOptimistic } from 'react';
import { BackHandler, LayoutAnimation, StyleSheet, Text, View } from 'react-native';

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
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { position: 'absolute', top: -3, right: -3, width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
  filters: { gap: 14, padding: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  label: { flexShrink: 1, fontSize: 15 },
});
