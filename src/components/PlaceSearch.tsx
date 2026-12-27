import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from 'expo-router';
import { ComponentRef, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Tappable } from './Tappable';
import { FoundPlace, getPlace, getSuggestions, readCoordinates, Suggestion, wakeServer } from '../lib/google';
import { Place, useApp } from '../lib/store';
import { DANGER } from '../lib/theme';

type Props = {
  placeholder: string;
  onlyStations?: boolean;
  // Your own places, to search as well as Google. Coordinates work too when this is set
  places?: Place[];
  autoFocus?: boolean;
  onPick: (place: FoundPlace) => void;
  onLeftEmpty?: () => void;
  // Adds a "Use my location" button that shows what this finds
  findNearMe?: () => Promise<FoundPlace[]>;
  // A button at the end of the bar, and something for the bar to grow and show. Both make way for searching
  button?: ReactNode;
  children?: ReactNode;
};

export function PlaceSearch({ placeholder, onlyStations, places, autoFocus, onPick, onLeftEmpty, findNearMe, button, children }: Props) {
  const { colours, types, typeColour } = useApp();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<(Suggestion | FoundPlace)[]>([]);
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState('');
  const [noResults, setNoResults] = useState(false);

  const text = search.trim().toLowerCase();
  const spot = places ? readCoordinates(search) : null;
  const has = (words: string) => words.toLowerCase().includes(text);
  const tagIds = types.filter((type) => has(type.name)).map((type) => type.id);
  // The ones with it in their name go first
  const mine = !text || !places ? [] : [
    ...places.filter(({ name }) => has(name)),
    ...places.filter(({ name, address, typeIds }) => !has(name) && (has(address) || typeIds.some((id) => tagIds.includes(id)))),
  ];
  const fromGoogle = results.filter((result) => !mine.some((place) => place.id === result.id));

  // Wait for a pause in typing, so it isn't asking Google on every letter
  useEffect(() => {
    setError('');
    setNoResults(false);
    if (search.trim().length < 3 || spot) {
      setResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const found = await getSuggestions(search, onlyStations);
        if (cancelled) return;
        setResults(found);
        setNoResults(found.length === 0);
      } catch {
        if (!cancelled) setError("Couldn't search. Check your connection and try again.");
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, onlyStations]);

  // Android's back swipe clears the search instead of leaving the app
  const searching = search !== '';
  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener('hardwareBackPress', () => {
        if (searching) setSearch('');
        return searching;
      });
      return () => listener.remove();
    }, [searching]),
  );

  async function findMe() {
    setFinding(true);
    setError('');
    try {
      const found = await findNearMe!();
      setResults(found);
      if (found.length === 0) setError('Nothing found nearby. Try searching instead.');
      Keyboard.dismiss();
    } catch (e) {
      setError((e as Error).message);
    }
    setFinding(false);
  }

  async function pick(suggestion: Suggestion | FoundPlace) {
    Keyboard.dismiss();
    try {
      const place = 'latitude' in suggestion ? suggestion : await getPlace(suggestion);
      setSearch('');
      onPick(place);
    } catch {
      setError("Couldn't open that place. Check your connection and try again.");
    }
  }

  return (
    <View style={[styles.box, { backgroundColor: colours.surface, borderColor: colours.line }]}>
      <View style={styles.row}>
        <Tappable onPress={() => input.current?.focus()} hitSlop={14} accessibilityLabel="Search">
          <MaterialCommunityIcons name="magnify" size={22} color={colours.muted} />
        </Tappable>
        <TextInput
          ref={input}
          style={[styles.input, { color: colours.text }]}
          placeholder={placeholder}
          autoFocus={autoFocus}
          placeholderTextColor={colours.muted}
          value={search}
          onChangeText={setSearch}
          onFocus={wakeServer}
          onBlur={() => {
            // Asking to use your location closes the keyboard too, and that isn't leaving
            if (search.trim() === '' && !finding && results.length === 0) onLeftEmpty?.();
          }}
        />
        {search === '' && button}
        {search !== '' && (
          <Tappable onPress={() => setSearch('')} hitSlop={12} accessibilityLabel="Clear search">
            <MaterialCommunityIcons name="close" size={22} color={colours.muted} />
          </Tappable>
        )}
      </View>
      {search === '' && children}
      {findNearMe && search === '' && results.length === 0 && (
        <Tappable style={[styles.nearMe, { borderTopColor: colours.line }]} disabled={finding} onPress={findMe}>
          <MaterialCommunityIcons name="crosshairs-gps" size={22} color={colours.accent} />
          <Text style={{ color: colours.accent, fontWeight: '600' }}>{finding ? 'Finding your location...' : 'Use my location'}</Text>
        </Tappable>
      )}
      {error !== '' && <Text style={styles.error}>{error}</Text>}
      {noResults && mine.length === 0 && <Text style={[styles.noResults, { color: colours.muted }]}>No results</Text>}
      <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
        {spot && <Result place={spot} icon="map-marker-plus" iconColour={colours.accent} onPress={() => pick(spot)} />}
        {mine.map((place) => (
          <Result key={place.id} place={place} icon="map-marker" iconColour={typeColour(place.typeIds)} onPress={() => pick(place)} />
        ))}
        {fromGoogle.map((result) => (
          <Result
            key={result.id}
            place={result}
            icon={places && 'map-marker-outline'}
            iconColour={colours.muted}
            onPress={() => pick(result)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

type ResultProps = {
  place: Suggestion;
  icon?: 'map-marker' | 'map-marker-outline' | 'map-marker-plus';
  iconColour: string;
  onPress: () => void;
};

function Result({ place, icon, iconColour, onPress }: ResultProps) {
  const { colours } = useApp();
  return (
    <Tappable style={[styles.result, { borderTopColor: colours.line }]} onPress={onPress}>
      {icon && <MaterialCommunityIcons name={icon} size={22} color={iconColour} />}
      <View style={styles.resultText}>
        <Text style={[styles.name, { color: colours.text }]}>{place.name}</Text>
        {place.address !== '' && <Text style={{ color: colours.muted }}>{place.address}</Text>}
      </View>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  // Shrinks to fit the screen, so a long list scrolls
  box: { flexShrink: 1, borderRadius: 24, borderWidth: 1, overflow: 'hidden' },
  row: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  input: { flex: 1, fontSize: 16 },
  error: { paddingHorizontal: 16, paddingBottom: 12, color: DANGER },
  noResults: { paddingHorizontal: 16, paddingBottom: 14 },
  nearMe: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, paddingHorizontal: 16, borderTopWidth: 1 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 16, borderTopWidth: 1 },
  resultText: { flex: 1 },
  name: { fontSize: 16 },
});
