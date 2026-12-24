import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choices, Swatches } from '../components/Choices';
import { PlaceSearch } from '../components/PlaceSearch';
import type { FoundPlace } from '../lib/google';
import { MAP_STYLES, MapStyleName } from '../lib/mapStyles';
import { useApp } from '../lib/store';
import { ACCENTS } from '../lib/theme';

const MAP_OPTIONS = (Object.keys(MAP_STYLES) as MapStyleName[]).map((value) => ({ value, label: MAP_STYLES[value].label }));

export default function SettingsScreen() {
  const { settings, changeSettings, colours } = useApp();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      contentContainerStyle={[styles.screen, { paddingTop: insets.top + 16 }]}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colours.text }]}>Settings</Text>

      <Section title="Home station">
        {settings.homeStation ? (
          <HomeStation station={settings.homeStation} onRemove={() => changeSettings({ homeStation: null })} />
        ) : (
          <PlaceSearch
            placeholder="Search for your station"
            onlyStations
            onPick={(homeStation) => changeSettings({ homeStation })}
          />
        )}
      </Section>

      <Section title="Open the map on">
        <Choices
          options={[
            { value: 'home', label: 'Home' },
            { value: 'last', label: 'Where I left it' },
          ]}
          value={settings.openOn}
          onChange={(openOn) => changeSettings({ openOn })}
        />
      </Section>

      <Section title="On the map">
        <Toggle label="Go home button" value={settings.showHomeButton} onChange={(showHomeButton) => changeSettings({ showHomeButton })} />
        <Toggle label="Arrows to places off screen" value={settings.showArrows} onChange={(showArrows) => changeSettings({ showArrows })} />
      </Section>

      <Section title="Map colours">
        <Choices options={MAP_OPTIONS} value={settings.mapStyle} onChange={(mapStyle) => changeSettings({ mapStyle })} />
      </Section>

      <Section title="App colours">
        <Choices
          options={[
            { value: 'dark', label: 'Dark' },
            { value: 'light', label: 'Light' },
          ]}
          value={settings.theme}
          onChange={(theme) => changeSettings({ theme })}
        />
        <Swatches options={ACCENTS} value={settings.accent} onChange={(accent) => changeSettings({ accent })} />
      </Section>
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const { colours } = useApp();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colours.muted }]}>{title}</Text>
      {children}
    </View>
  );
}

function HomeStation({ station, onRemove }: { station: FoundPlace; onRemove: () => void }) {
  const { colours } = useApp();
  return (
    <View style={styles.row}>
      <MaterialCommunityIcons name="train" size={22} color={colours.accent} />
      <Text style={[styles.label, { color: colours.text }]}>{station.name}</Text>
      <Pressable onPress={onRemove} hitSlop={12}>
        <Text style={{ color: colours.accent, fontWeight: '600' }}>Change</Text>
      </Pressable>
    </View>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  const { colours } = useApp();
  return (
    <View style={styles.row}>
      <Text style={[styles.label, { color: colours.text }]}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ false: colours.line, true: colours.accent }} thumbColor="#fff" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 40, gap: 26 },
  title: { fontSize: 28, fontWeight: '700' },
  section: { gap: 12 },
  sectionTitle: { fontSize: 14, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { flex: 1, fontSize: 16 },
});
