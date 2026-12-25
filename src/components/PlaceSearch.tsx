import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { FoundPlace, getPlace, getSuggestions, Suggestion } from '../lib/google';
import { useApp } from '../lib/store';

type Props = {
  placeholder: string;
  onlyStations?: boolean;
  autoFocus?: boolean;
  onPick: (place: FoundPlace) => void;
  onLeftEmpty?: () => void;
  // Adds a "Use my location" button that shows what this finds
  findNearMe?: () => Promise<FoundPlace[]>;
};

export function PlaceSearch({ placeholder, onlyStations, autoFocus, onPick, onLeftEmpty, findNearMe }: Props) {
  const { colours } = useApp();
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<(Suggestion | FoundPlace)[]>([]);
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState('');

  // Wait for a pause in typing, so it isn't asking Google on every letter
  useEffect(() => {
    setError('');
    if (search.trim().length < 3) {
      setResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const found = await getSuggestions(search, onlyStations);
        if (!cancelled) setResults(found);
      } catch (e) {
        if (!cancelled) setError(String(e));
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, onlyStations]);

  async function findMe() {
    setFinding(true);
    setError('');
    try {
      const found = await findNearMe!();
      setResults(found);
      if (found.length === 0) setError("Couldn't find anything near you. Try searching instead.");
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
    } catch (e) {
      setError(String(e));
    }
  }

  return (
    <View style={[styles.box, { backgroundColor: colours.surface, borderColor: colours.line }]}>
      <View style={styles.row}>
        <MaterialCommunityIcons name="magnify" size={22} color={colours.muted} />
        <TextInput
          style={[styles.input, { color: colours.text }]}
          placeholder={placeholder}
          autoFocus={autoFocus}
          placeholderTextColor={colours.muted}
          value={search}
          onChangeText={setSearch}
          onBlur={() => {
            // Asking to use your location closes the keyboard too, and that isn't leaving
            if (search.trim() === '' && !finding && results.length === 0) onLeftEmpty?.();
          }}
        />
        {search !== '' && (
          <Pressable onPress={() => setSearch('')} hitSlop={12} accessibilityLabel="Clear search">
            <MaterialCommunityIcons name="close" size={20} color={colours.muted} />
          </Pressable>
        )}
      </View>
      {findNearMe && search === '' && results.length === 0 && (
        <Pressable style={[styles.nearMe, { borderTopColor: colours.line }]} disabled={finding} onPress={findMe}>
          <MaterialCommunityIcons name="crosshairs-gps" size={20} color={colours.accent} />
          <Text style={{ color: colours.accent, fontWeight: '600' }}>{finding ? 'Finding you...' : 'Use my location'}</Text>
        </Pressable>
      )}
      {error !== '' && <Text style={styles.error}>{error}</Text>}
      {results.map((result) => (
        <Pressable key={result.id} style={[styles.result, { borderTopColor: colours.line }]} onPress={() => pick(result)}>
          <Text style={[styles.name, { color: colours.text }]}>{result.name}</Text>
          {result.address !== '' && <Text style={{ color: colours.muted }}>{result.address}</Text>}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 24, borderWidth: 1, overflow: 'hidden' },
  row: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  input: { flex: 1, fontSize: 16 },
  error: { paddingHorizontal: 16, paddingBottom: 12, color: '#ff6b6b' },
  nearMe: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, paddingHorizontal: 16, borderTopWidth: 1 },
  result: { paddingVertical: 11, paddingHorizontal: 16, borderTopWidth: 1 },
  name: { fontSize: 16 },
});
