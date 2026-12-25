import { Pressable, StyleSheet, Text, View } from 'react-native';

import { OTHER, useApp } from '../lib/store';

type Props = { selected: string[]; onChange: (typeIds: string[]) => void };

// The first type picked sets the colour of the pin
export function TypePicker({ selected, onChange }: Props) {
  const { types, colours } = useApp();

  // Other is only for when nothing else fits, so it's never picked alongside another type
  function toggle(id: string) {
    if (selected.includes(id)) onChange(selected.filter((typeId) => typeId !== id));
    else if (id === OTHER.id) onChange([OTHER.id]);
    else onChange([...selected.filter((typeId) => typeId !== OTHER.id), id]);
  }

  return (
    <View style={styles.chips}>
      {types.map((type) => {
        const on = selected.includes(type.id);
        return (
          <Pressable
            key={type.id}
            style={[styles.chip, { borderColor: on ? type.colour : colours.line }]}
            onPress={() => toggle(type.id)}>
            <View style={[styles.dot, { backgroundColor: type.colour }]} />
            <Text style={{ color: on ? colours.text : colours.muted }}>{type.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1.5 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
