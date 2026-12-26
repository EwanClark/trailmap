import { StyleSheet, Text, View } from 'react-native';

import { Bike, Place, useApp } from '../lib/store';
import { Tappable } from './Tappable';

const BIKES: { id: Bike; name: string }[] = [
  { id: 'mountain-bike', name: 'Mountain bike' },
  { id: 'full-suspension', name: 'Full suspension mountain bike' },
  { id: 'dirt-jumper', name: 'Dirt jumper' },
];

// Which bikes suit a place. It can be more than one
export function SuggestedBikes({ place }: { place: Place }) {
  const { changePlace, colours } = useApp();
  const picked = place.bikes ?? [];

  function toggle(bike: Bike) {
    changePlace(place.id, { bikes: picked.includes(bike) ? picked.filter((b) => b !== bike) : [...picked, bike] });
  }

  return (
    <View style={styles.section}>
      <Text style={{ color: colours.text, fontSize: 16, fontWeight: '600' }}>Suggested bike</Text>
      <View style={styles.chips}>
        {BIKES.map(({ id, name }) => {
          const on = picked.includes(id);
          return (
            <Tappable
              key={id}
              style={[styles.chip, { borderColor: on ? colours.accent : colours.line }]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => toggle(id)}>
              <Text style={{ color: on ? colours.text : colours.muted }}>{name}</Text>
            </Tappable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1.5 },
});
