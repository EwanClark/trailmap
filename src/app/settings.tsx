import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useFocusEffect, useRouter } from 'expo-router';
import { ReactNode, useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choices, Swatches } from '../components/Choices';
import { PlaceSearch } from '../components/PlaceSearch';
import type { FoundPlace } from '../lib/google';
import { NORMAL_ZOOM, Settings, useApp } from '../lib/store';
import { ACCENTS } from '../lib/theme';

const ZOOMS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];

export default function SettingsScreen() {
  const { settings, changeSettings, colours } = useApp();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      contentContainerStyle={[styles.screen, { paddingTop: insets.top + 16 }]}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colours.text }]}>Settings</Text>

      <Section title="Home station (optional)">
        <HomePlace
          icon="train"
          placeholder="Search for your station"
          onlyStations
          place={settings.homeStation}
          onChange={(homeStation) => changeSettings({ homeStation })}
        />
      </Section>

      <Section title="Home address (optional)">
        <HomePlace
          icon="home"
          placeholder="Search for your address"
          place={settings.homeAddress}
          onChange={(homeAddress) => changeSettings({ homeAddress })}
        />
      </Section>

      <MapOpensOn />

      <Section title="On the map">
        <Toggle label="Go home button" value={settings.showHomeButton} onChange={(showHomeButton) => changeSettings({ showHomeButton })} />
        <Toggle label="Arrows to places off screen" value={settings.showArrows} onChange={(showArrows) => changeSettings({ showArrows })} />
      </Section>

      <Section title="Colours">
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

type HomePlaceProps = {
  icon: 'home' | 'train';
  placeholder: string;
  onlyStations?: boolean;
  place: FoundPlace | null;
  onChange: (place: FoundPlace | null) => void;
};

function HomePlace({ icon, placeholder, onlyStations, place, onChange }: HomePlaceProps) {
  const { colours } = useApp();
  const [changing, setChanging] = useState(false);

  // Go back to the current one when leaving the tab
  useFocusEffect(useCallback(() => () => setChanging(false), []));

  function pick(newPlace: FoundPlace) {
    onChange(newPlace);
    setChanging(false);
  }

  if (!place) return <PlaceSearch placeholder={placeholder} onlyStations={onlyStations} onPick={pick} />;

  // The search takes the place of the current one, so it doesn't look like you're adding a second
  if (changing) {
    return (
      <View style={styles.changing}>
        <View style={styles.search}>
          <PlaceSearch
            placeholder={place.name}
            onlyStations={onlyStations}
            autoFocus
            onPick={pick}
            onLeftEmpty={() => setChanging(false)}
          />
        </View>
        <Pressable style={styles.cancel} onPress={() => setChanging(false)} hitSlop={10}>
          <Text style={{ color: colours.accent, fontWeight: '600' }}>Cancel</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <MaterialCommunityIcons name={icon} size={22} color={colours.accent} />
      <Text style={[styles.label, { color: colours.text }]}>{place.name}</Text>
      <Pressable onPress={() => setChanging(true)} hitSlop={10}>
        <Text style={{ color: colours.accent, fontWeight: '600' }}>Change</Text>
      </Pressable>
      <Pressable onPress={() => onChange(null)} hitSlop={10} accessibilityLabel={`Remove ${place.name}`}>
        <MaterialCommunityIcons name="trash-can-outline" size={22} color={colours.muted} />
      </Pressable>
    </View>
  );
}

const OPEN_ON_LABELS = { home: 'Station', address: 'Address', custom: 'Custom', last: 'Where I left it' };

function MapOpensOn() {
  const { settings, changeSettings, colours } = useApp();
  const { openOn, homeStation, homeAddress, customView } = settings;
  const router = useRouter();

  const options: Settings['openOn'][] = ['last', 'custom'];
  if (homeAddress) options.unshift('address');
  if (homeStation) options.unshift('home');

  // The custom view is set on the map. The time makes it a new request each time
  function setOnMap() {
    router.navigate({ pathname: '/', params: { setView: String(Date.now()) } });
  }

  return (
    <Section title="Map opens on">
      <Choices
        options={options.map((value) => ({ value, label: OPEN_ON_LABELS[value] }))}
        value={openOn}
        onChange={(value) => {
          if (value === 'custom' && !customView) setOnMap();
          else changeSettings({ openOn: value });
        }}
      />
      {openOn === 'custom' && (
        <View style={styles.row}>
          <Text style={[styles.label, { color: colours.text }]}>Your saved view</Text>
          <Pressable onPress={setOnMap} hitSlop={12}>
            <Text style={{ color: colours.accent, fontWeight: '600' }}>Change on map</Text>
          </Pressable>
        </View>
      )}
      {(openOn === 'home' || openOn === 'address') && <Zoom />}
    </Section>
  );
}

function Zoom() {
  const { settings, changeSettings, colours } = useApp();
  const step = ZOOMS.indexOf(settings.zoomFactor);
  // A degree across is shorter the further north you are. 52 is roughly the south of England
  const latitude = (settings.homeStation ?? settings.homeAddress)?.latitude ?? 52;
  const km = (NORMAL_ZOOM / settings.zoomFactor) * 111 * Math.cos((latitude * Math.PI) / 180);

  return (
    <View style={styles.row}>
      <View style={styles.label}>
        <Text style={{ color: colours.text, fontSize: 16 }}>Zoom</Text>
        <Text style={{ color: colours.muted }}>About {km < 3 ? km.toFixed(1) : Math.round(km)} km across</Text>
      </View>
      <ZoomButton icon="minus" label="Zoom out" disabled={step === 0} onPress={() => changeSettings({ zoomFactor: ZOOMS[step - 1] })} />
      <Text style={[styles.factor, { color: colours.text }]}>x{settings.zoomFactor}</Text>
      <ZoomButton icon="plus" label="Zoom in" disabled={step === ZOOMS.length - 1} onPress={() => changeSettings({ zoomFactor: ZOOMS[step + 1] })} />
    </View>
  );
}

type ZoomButtonProps = { icon: 'plus' | 'minus'; label: string; disabled: boolean; onPress: () => void };

function ZoomButton({ icon, label, disabled, onPress }: ZoomButtonProps) {
  const { colours } = useApp();
  return (
    <Pressable
      style={[styles.zoomButton, { backgroundColor: colours.surface, borderColor: colours.line }]}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}>
      <MaterialCommunityIcons name={icon} size={22} color={disabled ? colours.muted : colours.accent} />
    </Pressable>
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
  changing: { flexDirection: 'row', gap: 12 },
  search: { flex: 1 },
  cancel: { height: 48, justifyContent: 'center' },
  factor: { minWidth: 48, textAlign: 'center', fontSize: 16, fontWeight: '600' },
  zoomButton: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
