import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LayoutAnimation, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choices } from '../components/Choices';
import { ColourPicker } from '../components/ColourPicker';
import { confirmDelete, confirmRemoveHome, showDialog } from '../components/Dialog';
import { FilterButton, Filters } from '../components/Filters';
import { NameInput } from '../components/NameInput';
import { Tappable } from '../components/Tappable';
import type { FoundPlace } from '../lib/google';
import { HOME, STATION } from '../lib/groups';
import { OTHER, PlaceType, useApp } from '../lib/store';
import { STAR } from '../lib/theme';

export default function PlacesScreen() {
  const { places, colours } = useApp();
  const insets = useSafeAreaInsets();
  const [showing, setShowing] = useState<'places' | 'types'>('places');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const canFilter = showing === 'places' && places.length > 0;

  return (
    <ScrollView
      contentContainerStyle={[styles.screen, { paddingTop: insets.top + 16 }]}
      keyboardShouldPersistTaps="handled">
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: colours.text }]}>Places</Text>
        {canFilter && <FilterButton onPress={() => setFiltersOpen(!filtersOpen)} />}
      </View>
      <Choices
        options={[
          { value: 'places', label: 'My places' },
          { value: 'types', label: 'Tags' },
        ]}
        value={showing}
        onChange={setShowing}
      />
      {canFilter && filtersOpen && (
        <View style={[styles.filters, { backgroundColor: colours.surface, borderColor: colours.line }]}>
          <Filters onClose={() => setFiltersOpen(false)} />
        </View>
      )}
      {showing === 'places' ? <PlaceList /> : <TypeList />}
    </ScrollView>
  );
}

function PlaceList() {
  const { places, shownPlaces, filtering, clearFilter, deletePlace, types, typeColour, settings, changeSettings, colours } = useApp();
  const { homeAddress, homeStation } = settings;
  const router = useRouter();

  // The time makes it a new request each time, so the same place can be opened twice
  function openOnMap(id: string) {
    router.navigate({ pathname: '/', params: { place: id, at: String(Date.now()) } });
  }

  // Home and the station aren't rated or ridden, so they're left out while filtering
  return (
    <>
      {homeAddress && !filtering && (
        <HomeRow
          icon="home"
          label="Home"
          place={homeAddress}
          onOpen={() => openOnMap(HOME)}
          onRemove={() => confirmRemoveHome('address', () => changeSettings({ homeAddress: null }))}
        />
      )}
      {homeStation && !filtering && (
        <HomeRow
          icon="train"
          label="Home station"
          place={homeStation}
          onOpen={() => openOnMap(STATION)}
          onRemove={() => confirmRemoveHome('station', () => changeSettings({ homeStation: null }))}
        />
      )}
      {places.length === 0 && (
        <Text style={{ color: colours.muted }}>No places yet. Search on the map, or hold down on it to drop a pin.</Text>
      )}
      {filtering && shownPlaces.length === 0 && (
        <View style={styles.noMatches}>
          <Text style={{ color: colours.muted }}>No places match your filters</Text>
          <Tappable hitSlop={12} onPress={clearFilter}>
            <Text style={{ color: colours.accent, fontWeight: '600' }}>Clear filters</Text>
          </Tappable>
        </View>
      )}
      {shownPlaces.map((place) => (
        <View key={place.id} style={[styles.row, { borderBottomColor: colours.line }]}>
          <Tappable style={styles.place} onPress={() => openOnMap(place.id)}>
            <View style={[styles.dot, { backgroundColor: typeColour(place.typeIds) }]} />
            <View style={styles.grow}>
              <Text style={[styles.name, { color: colours.text }]}>{place.name}</Text>
              <Text style={{ color: colours.muted }}>
                {types.filter((type) => place.typeIds.includes(type.id)).map((type) => type.name).join(', ')}
              </Text>
            </View>
            {!!place.rating && (
              <Text style={{ color: colours.muted }}>
                <Text style={{ color: STAR }}>★</Text> {place.rating}
              </Text>
            )}
          </Tappable>
          <DeleteButton label={`Delete ${place.name}`} onPress={() => confirmDelete(place, () => deletePlace(place))} />
        </View>
      ))}
    </>
  );
}

type HomeRowProps = { icon: 'home' | 'train'; label: string; place: FoundPlace; onOpen: () => void; onRemove: () => void };

function HomeRow({ icon, label, place, onOpen, onRemove }: HomeRowProps) {
  const { colours } = useApp();
  return (
    <View style={[styles.row, { borderBottomColor: colours.line }]}>
      <Tappable style={styles.place} onPress={onOpen}>
        <MaterialCommunityIcons name={icon} size={22} color={colours.accent} style={styles.homeIcon} />
        <View style={styles.grow}>
          <Text style={[styles.name, { color: colours.text }]}>{place.name}</Text>
          <Text style={{ color: colours.muted }}>{label}</Text>
        </View>
      </Tappable>
      <DeleteButton label={`Remove ${label.toLowerCase()}`} onPress={onRemove} />
    </View>
  );
}

function TypeList() {
  const { places, setPlaces, types, setTypes, addType, colours } = useApp();
  // The one whose colours are showing
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const ownTypes = types.filter((type) => type.id !== OTHER.id);

  // Leaving the tab finishes adding a type
  useFocusEffect(useCallback(() => () => setAdding(false), []));

  function toggle(id: string) {
    LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'opacity'));
    setOpenId(openId === id ? null : id);
  }

  function change(id: string, changes: Partial<PlaceType>) {
    setTypes((current) => current.map((type) => (type.id === id ? { ...type, ...changes } : type)));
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

  function confirmDeleteType(type: PlaceType) {
    const used = places.filter((place) => place.typeIds.includes(type.id)).length;
    if (used === 0) return remove(type.id);
    showDialog({
      title: `Delete ${type.name}?`,
      message: `Used by ${used} ${used === 1 ? 'place' : 'places'}. Places with no other tag will change to Other.`,
      action: 'Delete',
      onConfirm: () => remove(type.id),
    });
  }

  return (
    <>
      {ownTypes.map((type) => (
        <View key={type.id} style={styles.type}>
          <View style={[styles.row, { borderBottomColor: colours.line }]}>
            <Tappable hitSlop={10} accessibilityLabel={`Change colour of ${type.name}`} onPress={() => toggle(type.id)}>
              <View style={[styles.typeColour, { backgroundColor: type.colour }]} />
            </Tappable>
            <NameInput name={type.name} onChange={(name) => change(type.id, { name })} style={[styles.grow, styles.name]} />
            <Tappable hitSlop={10} accessibilityLabel={`Colours for ${type.name}`} onPress={() => toggle(type.id)}>
              <MaterialCommunityIcons name={openId === type.id ? 'chevron-up' : 'chevron-down'} size={24} color={colours.muted} />
            </Tappable>
            <DeleteButton label={`Delete ${type.name}`} onPress={() => confirmDeleteType(type)} />
          </View>
          {openId === type.id && <ColourPicker colour={type.colour} onChange={(colour) => change(type.id, { colour })} />}
        </View>
      ))}
      {adding && (
        // Once it has a name, its colours open
        <NewType onAdd={(name) => setOpenId(addType(name))} onDone={() => setAdding(false)} />
      )}
      <View style={[styles.row, { borderBottomColor: colours.line }]}>
        <View style={[styles.typeColour, { backgroundColor: OTHER.colour }]} />
        <Text style={[styles.grow, styles.name, { color: colours.text }]}>{OTHER.name}</Text>
        <MaterialCommunityIcons name="lock-outline" size={22} color={colours.muted} accessibilityLabel="Can't be deleted" />
      </View>
      {!adding && (
        <Tappable
          style={[styles.add, { borderColor: colours.line }]}
          onPress={() => {
            setOpenId(null);
            setAdding(true);
          }}>
          <Text style={{ color: colours.accent, fontWeight: '600' }}>Add tag</Text>
        </Tappable>
      )}
    </>
  );
}

function NewType({ onAdd, onDone }: { onAdd: (name: string) => void; onDone: () => void }) {
  const { newTypeColour, colours } = useApp();
  const name = useRef('');

  // Saved when this row goes away, however that happens. With no name, nothing is added
  useEffect(() => {
    return () => {
      if (name.current.trim()) onAdd(name.current.trim());
    };
  }, []);

  return (
    <View style={[styles.row, { borderBottomColor: colours.line }]}>
      <View style={[styles.typeColour, { backgroundColor: newTypeColour }]} />
      <TextInput
        style={[styles.grow, styles.name, { color: colours.text }]}
        placeholder="New tag"
        placeholderTextColor={colours.muted}
        autoFocus
        onChangeText={(text) => (name.current = text)}
        onBlur={onDone}
      />
    </View>
  );
}

function DeleteButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colours } = useApp();
  return (
    <Tappable onPress={onPress} hitSlop={12} accessibilityLabel={label}>
      <MaterialCommunityIcons name="trash-can-outline" size={22} color={colours.muted} />
    </Tappable>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 40, gap: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 4 },
  filters: { borderRadius: 20, borderWidth: 1 },
  noMatches: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  title: { fontSize: 28, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: 14, borderBottomWidth: 1 },
  place: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  grow: { flex: 1 },
  name: { fontSize: 16 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: '#fff' },
  // Takes up the same width as a dot, so the names line up
  homeIcon: { marginHorizontal: -3 },
  type: { gap: 12 },
  typeColour: { width: 26, height: 26, borderRadius: 13 },
  add: { alignItems: 'center', paddingVertical: 13, borderRadius: 14, borderWidth: 1 },
});
