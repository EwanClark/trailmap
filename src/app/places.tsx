import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect, useRouter } from 'expo-router';
import { RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { LayoutAnimation, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choices } from '../components/Choices';
import { ColourPicker } from '../components/ColourPicker';
import { confirmDelete, confirmRemoveHome, showDialog } from '../components/Dialog';
import { DragList, Page } from '../components/DragList';
import { FilterButton, Filters, SwipeAway } from '../components/Filters';
import { NameInput } from '../components/NameInput';
import { Tappable } from '../components/Tappable';
import { milesBetween } from '../lib/drive';
import type { FoundPlace } from '../lib/google';
import { HOME, STATION } from '../lib/groups';
import { OTHER, Place, PlaceType, useApp } from '../lib/store';
import { STAR } from '../lib/theme';

export default function PlacesScreen() {
  const { places, colours } = useApp();
  const insets = useSafeAreaInsets();
  const [showing, setShowing] = useState<'places' | 'types'>('places');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [addingType, setAddingType] = useState(false);
  const page = useRef<Page>({ view: null, scrolled: 0, height: 0, contentHeight: 0 });
  const canFilter = showing === 'places' && places.length > 0;
  const router = useRouter();

  // The time makes it a new request each time, so it works more than once
  function searchOnMap() {
    router.navigate({ pathname: '/', params: { search: String(Date.now()) } });
  }

  return (
    <ScrollView
      ref={(view) => {
        page.current.view = view;
      }}
      scrollEventThrottle={16}
      onScroll={({ nativeEvent }) => (page.current.scrolled = nativeEvent.contentOffset.y)}
      onLayout={({ nativeEvent }) => (page.current.height = nativeEvent.layout.height)}
      onContentSizeChange={(_, height) => (page.current.contentHeight = height)}
      // Starts below the status bar, so nothing scrolls behind it
      style={{ marginTop: insets.top }}
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled">
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: colours.text }]}>Places</Text>
        <View style={styles.titleButtons}>
          {showing === 'places' && <AddButton label="Add place" onPress={searchOnMap} />}
          {showing === 'types' && !addingType && <AddButton label="Add tag" onPress={() => setAddingType(true)} />}
          {canFilter && <FilterButton onPress={() => setFiltersOpen(!filtersOpen)} />}
        </View>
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
        <View style={styles.filtersArea}>
          <SwipeAway onClose={() => setFiltersOpen(false)}>
            <View style={[styles.filters, { backgroundColor: colours.surface, borderColor: colours.line }]}>
              <SortPicker />
              <Filters onClose={() => setFiltersOpen(false)} />
            </View>
          </SwipeAway>
        </View>
      )}
      {showing === 'places' ? <PlaceList page={page} /> : <TypeList adding={addingType} onAdded={() => setAddingType(false)} />}
    </ScrollView>
  );
}

function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colours } = useApp();
  return (
    <Tappable style={styles.add} hitSlop={12} onPress={onPress}>
      <MaterialCommunityIcons name="plus" size={20} color={colours.accent} />
      <Text style={{ color: colours.accent, fontSize: 16, fontWeight: '600' }}>{label}</Text>
    </Tappable>
  );
}

function SortPicker() {
  const { settings, changeSettings, colours } = useApp();
  const hasHome = !!(settings.homeAddress ?? settings.homeStation);
  return (
    <View style={styles.sort}>
      <Text style={[styles.sortLabel, { color: colours.text }]}>Sort by</Text>
      <Choices
        options={[
          { value: 'mine', label: 'My order' },
          ...(hasHome ? [{ value: 'home', label: 'Nearest home' } as const] : []),
          { value: 'rating', label: 'Rating' },
          { value: 'name', label: 'Name' },
        ]}
        value={settings.sortBy}
        onChange={(sortBy) => changeSettings({ sortBy })}
      />
    </View>
  );
}

function PlaceList({ page }: { page: RefObject<Page> }) {
  const { places, setPlaces, shownPlaces, filtering, clearFilter, deletePlace, types, typeColour, settings, changeSettings, colours } = useApp();
  const { homeAddress, homeStation } = settings;
  const router = useRouter();
  const home = homeAddress ?? homeStation;
  // Without a home there's nothing to be near
  const sortBy = settings.sortBy === 'home' && !home ? 'mine' : settings.sortBy;

  const sorted = [...shownPlaces];
  if (sortBy === 'home' && home) sorted.sort((a, b) => milesBetween(home, a) - milesBetween(home, b));
  if (sortBy === 'rating') sorted.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  if (sortBy === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));

  // The time makes it a new request each time, so the same place can be opened twice
  function openOnMap(id: string) {
    router.navigate({ pathname: '/', params: { place: id, at: String(Date.now()) } });
  }

  function renderPlace(place: Place) {
    return (
      <>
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
      </>
    );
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
        <Text style={{ color: colours.muted }}>No places yet. Tap Add place to search for one, or hold down on the map to drop a pin.</Text>
      )}
      {filtering && shownPlaces.length === 0 && (
        <View style={styles.noMatches}>
          <Text style={{ color: colours.muted }}>No places match your filters</Text>
          <Tappable hitSlop={12} onPress={clearFilter}>
            <Text style={{ color: colours.accent, fontWeight: '600' }}>Clear filters</Text>
          </Tappable>
        </View>
      )}
      {/* Dragging while some are hidden would put them somewhere you can't see */}
      {sortBy === 'mine' && !filtering ? (
        <View style={styles.dragList}>
          <DragList items={places} page={page} renderItem={renderPlace} onReorder={setPlaces} />
        </View>
      ) : (
        sorted.map((place) => (
          <View key={place.id} style={[styles.row, { borderBottomColor: colours.line }]}>
            {renderPlace(place)}
          </View>
        ))
      )}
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

function TypeList({ adding, onAdded }: { adding: boolean; onAdded: () => void }) {
  const { places, setPlaces, types, setTypes, addType, colours } = useApp();
  // The one whose colours are showing
  const [openId, setOpenId] = useState<string | null>(null);
  const ownTypes = types.filter((type) => type.id !== OTHER.id);

  // Leaving the tab finishes adding a type
  useFocusEffect(useCallback(() => onAdded, []));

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
      {/* Once it has a name, its colours open */}
      {adding && <NewType onAdd={(name) => setOpenId(addType(name))} onDone={onAdded} />}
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
      <View style={[styles.row, { borderBottomColor: colours.line }]}>
        <View style={[styles.typeColour, { backgroundColor: OTHER.colour }]} />
        <Text style={[styles.grow, styles.name, { color: colours.text }]}>{OTHER.name}</Text>
        <MaterialCommunityIcons name="lock-outline" size={22} color={colours.muted} accessibilityLabel="Can't be deleted" />
      </View>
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
  // The space above the filters slides away with them, so nothing jumps at the end
  filtersArea: { marginTop: -14 },
  filters: { marginTop: 14, borderRadius: 24, borderWidth: 1 },
  noMatches: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  sort: { gap: 10, padding: 16, paddingBottom: 0 },
  sortLabel: { fontSize: 15 },
  // Each row has its own space above it here, so they can slide past each other
  dragList: { marginTop: -14 },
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
  titleButtons: { flexDirection: 'row', alignItems: 'center', gap: 22 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
