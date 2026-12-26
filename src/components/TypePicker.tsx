import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { startTransition, useOptimistic, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Tappable } from './Tappable';
import { OTHER, PlaceType, useApp } from '../lib/store';

type Props = { selected: string[]; onChange: (typeIds: string[]) => void };

// The tags on a place
export function TypePicker({ selected, onChange }: Props) {
  const { types, addType, newTypeColour, colours } = useApp();
  const [newName, setNewName] = useState<string | null>(null);
  // Lights up straight away, then the rest of the app catches up
  const [picked, setPicked] = useOptimistic(selected);

  function pick(typeIds: string[]) {
    startTransition(() => {
      setPicked(typeIds);
      onChange(typeIds);
    });
  }

  // Other is only for when nothing else fits, so it's never picked alongside another type
  function toggle(id: string) {
    if (picked.includes(id)) pick(picked.filter((typeId) => typeId !== id));
    else if (id === OTHER.id) pick([OTHER.id]);
    else pick([...picked.filter((typeId) => typeId !== OTHER.id), id]);
  }

  // A new type is picked straight away. With no name, nothing is added
  function finishNewType() {
    const name = newName?.trim();
    if (name) toggle(addType(name));
    setNewName(null);
  }

  return (
    <View style={styles.chips}>
      {types.map((type) => (
        <TypeChip key={type.id} type={type} on={picked.includes(type.id)} onPress={() => toggle(type.id)} />
      ))}
      {newName === null ? (
        <Tappable style={[styles.chip, { borderColor: colours.line }]} onPress={() => setNewName('')}>
          <MaterialCommunityIcons name="plus" size={16} color={colours.accent} />
          <Text style={{ color: colours.accent }}>New tag</Text>
        </Tappable>
      ) : (
        <View style={[styles.chip, { borderColor: newTypeColour }]}>
          <View style={[styles.dot, { backgroundColor: newTypeColour }]} />
          <TextInput
            style={[styles.input, { color: colours.text }]}
            placeholder="New tag"
            placeholderTextColor={colours.muted}
            autoFocus
            value={newName}
            onChangeText={setNewName}
            onBlur={finishNewType}
          />
        </View>
      )}
    </View>
  );
}

export function TypeChip({ type, on, onPress }: { type: PlaceType; on: boolean; onPress: () => void }) {
  const { colours } = useApp();
  return (
    <Tappable style={[styles.chip, { borderColor: on ? type.colour : colours.line }]} onPress={onPress}>
      <View style={[styles.dot, { backgroundColor: type.colour }]} />
      <Text style={{ color: on ? colours.text : colours.muted }}>{type.name}</Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1.5 },
  input: { minWidth: 90, padding: 0, fontSize: 14 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
