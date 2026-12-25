import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choices, Swatches } from '../components/Choices';
import { OTHER, Place, PlaceType, useApp } from '../lib/store';
import { TYPE_COLOURS } from '../lib/theme';

export default function PlacesScreen() {
  const { colours } = useApp();
  const insets = useSafeAreaInsets();
  const [showing, setShowing] = useState<'places' | 'types'>('places');

  return (
    <ScrollView
      contentContainerStyle={[styles.screen, { paddingTop: insets.top + 16 }]}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colours.text }]}>Places</Text>
      <Choices
        options={[
          { value: 'places', label: 'My places' },
          { value: 'types', label: 'Types' },
        ]}
        value={showing}
        onChange={setShowing}
      />
      {showing === 'places' ? <PlaceList /> : <TypeList />}
    </ScrollView>
  );
}

function PlaceList() {
  const { places, setPlaces, types, typeColour, colours } = useApp();
  const router = useRouter();

  if (places.length === 0) {
    return <Text style={{ color: colours.muted }}>Nothing saved yet. Search for a spot on the map to add one.</Text>;
  }

  function confirmDelete(place: Place) {
    Alert.alert(`Delete ${place.name}?`, 'This removes it from your map.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => setPlaces(places.filter((p) => p.id !== place.id)) },
    ]);
  }

  return places.map((place) => (
    <View key={place.id} style={[styles.row, { borderBottomColor: colours.line }]}>
      <Pressable
        style={styles.place}
        onPress={() => router.navigate({ pathname: '/', params: { place: place.id, at: String(Date.now()) } })}>
        <View style={[styles.dot, { backgroundColor: typeColour(place.typeIds) }]} />
        <View style={styles.grow}>
          <Text style={[styles.name, { color: colours.text }]}>{place.name}</Text>
          <Text style={{ color: colours.muted }}>
            {types.filter((type) => place.typeIds.includes(type.id)).map((type) => type.name).join(', ')}
          </Text>
        </View>
      </Pressable>
      <DeleteButton label={`Delete ${place.name}`} onPress={() => confirmDelete(place)} />
    </View>
  ));
}

function TypeList() {
  const { places, setPlaces, types, setTypes, colours } = useApp();
  const [colouringId, setColouringId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const ownTypes = types.filter((type) => type.id !== OTHER.id);
  const newColour = TYPE_COLOURS[types.length % TYPE_COLOURS.length];

  // Leaving the tab finishes adding a type
  useFocusEffect(useCallback(() => () => setAdding(false), []));

  function change(id: string, changes: Partial<PlaceType>) {
    setTypes(types.map((type) => (type.id === id ? { ...type, ...changes } : type)));
  }

  function remove(id: string) {
    setTypes(types.filter((type) => type.id !== id));
    setPlaces(
      places.map((place) => {
        const typeIds = place.typeIds.filter((typeId) => typeId !== id);
        return { ...place, typeIds: typeIds.length ? typeIds : [OTHER.id] };
      }),
    );
  }

  function confirmDelete(type: PlaceType) {
    const used = places.filter((place) => place.typeIds.includes(type.id)).length;
    if (used === 0) return remove(type.id);
    Alert.alert(`Delete ${type.name}?`, `${used} of your places use it. Any with no other type will become Other.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove(type.id) },
    ]);
  }

  function add(name: string) {
    const newType = { id: String(Date.now()), name, colour: newColour };
    setTypes((current) => [...current.filter((type) => type.id !== OTHER.id), newType, OTHER]);
  }

  return (
    <>
      {ownTypes.map((type) => (
        <View key={type.id} style={styles.type}>
          <View style={[styles.row, { borderBottomColor: colours.line }]}>
            <Pressable
              hitSlop={10}
              accessibilityLabel={`Change colour of ${type.name}`}
              style={[styles.typeColour, { backgroundColor: type.colour }]}
              onPress={() => setColouringId(colouringId === type.id ? null : type.id)}
            />
            <TypeName name={type.name} onChange={(name) => change(type.id, { name })} />
            <DeleteButton label={`Delete ${type.name}`} onPress={() => confirmDelete(type)} />
          </View>
          {colouringId === type.id && (
            <Swatches options={TYPE_COLOURS} value={type.colour} onChange={(colour) => change(type.id, { colour })} />
          )}
        </View>
      ))}
      {adding && <NewType colour={newColour} onAdd={add} onDone={() => setAdding(false)} />}
      <View style={[styles.row, { borderBottomColor: colours.line }]}>
        <View style={[styles.typeColour, { backgroundColor: OTHER.colour }]} />
        <Text style={[styles.grow, styles.name, { color: colours.text }]}>{OTHER.name}</Text>
        <MaterialCommunityIcons name="lock-outline" size={22} color={colours.muted} accessibilityLabel="Can't be deleted" />
      </View>
      {!adding && (
        <Pressable style={[styles.add, { borderColor: colours.line }]} onPress={() => setAdding(true)}>
          <Text style={{ color: colours.accent, fontWeight: '600' }}>Add a type</Text>
        </Pressable>
      )}
    </>
  );
}

function NewType({ colour, onAdd, onDone }: { colour: string; onAdd: (name: string) => void; onDone: () => void }) {
  const { colours } = useApp();
  const name = useRef('');

  // Saved when this row goes away, however that happens. With no name, nothing is added
  useEffect(() => {
    return () => {
      if (name.current.trim()) onAdd(name.current.trim());
    };
  }, []);

  return (
    <View style={[styles.row, { borderBottomColor: colours.line }]}>
      <View style={[styles.typeColour, { backgroundColor: colour }]} />
      <TextInput
        style={[styles.grow, styles.name, { color: colours.text }]}
        placeholder="New type"
        placeholderTextColor={colours.muted}
        autoFocus
        onChangeText={(text) => (name.current = text)}
        onBlur={onDone}
      />
    </View>
  );
}

// The box can be empty while typing, but the type keeps its old name until there's a new one
function TypeName({ name, onChange }: { name: string; onChange: (name: string) => void }) {
  const { colours } = useApp();
  const [text, setText] = useState(name);
  const [oldName, setOldName] = useState(name);

  return (
    <TextInput
      style={[styles.grow, styles.name, { color: colours.text }]}
      value={text}
      placeholder={oldName}
      placeholderTextColor={colours.muted}
      onFocus={() => setOldName(name)}
      onChangeText={(newText) => {
        setText(newText);
        onChange(newText.trim() || oldName);
      }}
      onBlur={() => setText(name)}
    />
  );
}

function DeleteButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colours } = useApp();
  return (
    <Pressable onPress={onPress} hitSlop={12} accessibilityLabel={label}>
      <MaterialCommunityIcons name="trash-can-outline" size={22} color={colours.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 40, gap: 14 },
  title: { fontSize: 28, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: 14, borderBottomWidth: 1 },
  place: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  grow: { flex: 1 },
  name: { fontSize: 16 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#fff' },
  type: { gap: 12 },
  typeColour: { width: 26, height: 26, borderRadius: 13 },
  add: { alignItems: 'center', paddingVertical: 13, borderRadius: 14, borderWidth: 1 },
});
