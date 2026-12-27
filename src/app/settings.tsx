import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import { ReactNode, useState } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Choices, Swatches } from '../components/Choices';
import { confirmImport, confirmReset, showDialog } from '../components/Dialog';
import { HomePlace } from '../components/HomePlace';
import { NameInput } from '../components/NameInput';
import { Tappable } from '../components/Tappable';
import { exportBackup, pickBackup, restorePhotos } from '../lib/backup';
import { formatMiles } from '../lib/drive';
import { askForLocation } from '../lib/location';
import { NORMAL_ZOOM, Settings, useApp } from '../lib/store';
import { ACCENTS, DANGER, THEMES } from '../lib/theme';

const ZOOMS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];

export default function SettingsScreen() {
  const { settings, changeSettings, resetApp, colours } = useApp();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      // Starts below the status bar, so nothing scrolls behind it
      style={{ marginTop: insets.top }}
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: colours.text }]}>Settings</Text>

      <Section title="Home station">
        <HomePlace kind="station" />
      </Section>

      <Section title="Home address">
        <HomePlace kind="address" />
      </Section>

      <Section title="Your age">
        <Age />
      </Section>

      <Section title="Leaving time">
        <Choices
          options={[
            { value: 'all', label: 'Same for all places' },
            { value: 'each', label: 'Each place' },
          ]}
          value={settings.leavingFor}
          onChange={(leavingFor) => changeSettings({ leavingFor })}
        />
        <Text style={{ color: colours.muted }}>
          {settings.leavingFor === 'all'
            ? 'Set a time on one place and the rest use it too.'
            : 'Every place starts on Now and keeps its own time.'}{' '}
          Closing the app clears it.
        </Text>
      </Section>

      <MapOpensOn />

      <Section title="On the map">
        <Toggle label="Show all button" value={settings.showAllButton} onChange={(showAllButton) => changeSettings({ showAllButton })} />
        <Toggle
          label="Current location button"
          value={settings.showLocationButton}
          onChange={(showLocationButton) => changeSettings({ showLocationButton })}
        />
        <Toggle label="Home button" value={settings.showHomeButton} onChange={(showHomeButton) => changeSettings({ showHomeButton })} />
        <Toggle label="Add place button" value={settings.showAddButton} onChange={(showAddButton) => changeSettings({ showAddButton })} />
        <Toggle label="Arrows to off-screen places" value={settings.showArrows} onChange={(showArrows) => changeSettings({ showArrows })} />
      </Section>

      <Section title="Appearance">
        <Choices
          options={THEMES}
          value={settings.theme}
          onChange={(theme) => changeSettings({ theme })}
        />
        <Swatches options={ACCENTS} value={settings.accent} onChange={(accent) => changeSettings({ accent })} />
        <Toggle
          label="Opening animation"
          value={settings.openingAnimation ?? false}
          onChange={(openingAnimation) => changeSettings({ openingAnimation })}
        />
      </Section>

      <Section title="Backup">
        <BackupButtons />
      </Section>

      <View style={styles.section}>
        <SetupButton
          icon="restart"
          colour={colours.accent}
          title="Run setup again"
          text="Your places and settings are kept"
          onPress={() => changeSettings({ welcomed: false })}
        />
        <SetupButton
          icon="trash-can-outline"
          colour={DANGER}
          title="Reset app"
          text="Deletes your places, photos and settings"
          onPress={() => confirmReset(resetApp)}
        />
      </View>
    </ScrollView>
  );
}

function Age() {
  const { settings, changeSettings, colours } = useApp();

  function remove() {
    Keyboard.dismiss();
    changeSettings({ age: null });
  }

  return (
    <>
      <View style={styles.row}>
        <NameInput
          name={settings.age ? String(settings.age) : ''}
          placeholder="Add your age"
          accessibilityLabel="Your age"
          keyboardType="number-pad"
          maxLength={2}
          onChange={(text) => changeSettings({ age: parseInt(text) || settings.age })}
          style={[styles.age, { backgroundColor: colours.surface, borderColor: colours.line }]}
        />
        {settings.age && (
          <Tappable onPress={remove} hitSlop={10} accessibilityLabel="Remove your age">
            <MaterialCommunityIcons name="trash-can-outline" size={22} color={colours.muted} />
          </Tappable>
        )}
      </View>
      <Text style={{ color: colours.muted }}>
        Optional. Under 16s pay less on trains, so Trainline needs this to show you the right price. It's only sent when you open Trainline.
      </Text>
    </>
  );
}

function BackupButtons() {
  const { places, types, settings, replaceEverything, colours } = useApp();
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);

  async function run(job: 'export' | 'import', work: () => Promise<void>) {
    if (busy) return;
    setBusy(job);
    try {
      await work();
    } catch (e) {
      showDialog({ title: `Couldn't ${job}`, message: (e as Error).message });
    }
    setBusy(null);
  }

  const exportFile = () =>
    run('export', async () => {
      const name = await exportBackup({ places, types, settings });
      // The iPhone share menu already says when it's saved
      if (Platform.OS === 'android') showDialog({ title: 'Saved to Downloads', message: name });
    });

  const importFile = () =>
    run('import', async () => {
      const backup = await pickBackup();
      if (!backup) return;
      confirmImport(backup.info.places.length, () =>
        run('import', async () => {
          await restorePhotos(backup);
          replaceEverything(backup.info);
          showDialog({ title: 'Import finished', message: 'Everything from the file is now in Trailmap.' });
        }),
      );
    });

  return (
    <>
      <SetupButton
        icon="export-variant"
        colour={colours.accent}
        title={busy === 'export' ? 'Exporting…' : 'Export'}
        text="Saves everything to one file"
        onPress={exportFile}
      />
      <SetupButton
        icon="import"
        colour={colours.accent}
        title={busy === 'import' ? 'Importing…' : 'Import'}
        text="Replaces everything with what's in a file"
        onPress={importFile}
      />
      <Text style={{ color: colours.muted }}>
        The file has your places, photos, tags and settings, including your home address and age. Keep that in mind if you send it to someone.
      </Text>
    </>
  );
}

type SetupButtonProps = { icon: 'restart' | 'trash-can-outline' | 'export-variant' | 'import'; colour: string; title: string; text: string; onPress: () => void };

function SetupButton({ icon, colour, title, text, onPress }: SetupButtonProps) {
  const { colours } = useApp();
  return (
    <Tappable style={[styles.setup, { backgroundColor: colours.surface, borderColor: colours.line }]} onPress={onPress}>
      <View style={[styles.setupIcon, { backgroundColor: colour }]}>
        <MaterialCommunityIcons name={icon} size={22} color="#fff" />
      </View>
      <View style={styles.label}>
        <Text style={{ color: colours.text, fontSize: 16, fontWeight: '600' }}>{title}</Text>
        <Text style={{ color: colours.muted }}>{text}</Text>
      </View>
    </Tappable>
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

const OPEN_ON_LABELS = { home: 'Station', address: 'Address', custom: 'Custom', last: 'Last viewed' };

function MapOpensOn() {
  const { settings, changeSettings, colours } = useApp();
  const { openOnMe, openOn, homeStation, homeAddress, customView } = settings;
  const router = useRouter();

  const options: Settings['openOn'][] = ['last', 'custom'];
  if (homeAddress) options.unshift('address');
  if (homeStation) options.unshift('home');

  // The custom view is set on the map. The time makes it a new request each time
  function setOnMap() {
    router.navigate({ pathname: '/', params: { setView: String(Date.now()) } });
  }

  async function chooseMe() {
    try {
      await askForLocation();
      changeSettings({ openOnMe: true });
    } catch (e) {
      showDialog({ title: 'Location unavailable', message: (e as Error).message });
    }
  }

  return (
    <Section title="Map opens on">
      <Choices
        options={[
          { value: 'me', label: 'Current location' },
          { value: 'set', label: 'Set place' },
        ]}
        value={openOnMe ? 'me' : 'set'}
        onChange={(value) => {
          if (value === 'me') chooseMe();
          else changeSettings({ openOnMe: false });
        }}
      />
      {!openOnMe && (
        <Choices
          options={options.map((value) => ({ value, label: OPEN_ON_LABELS[value] }))}
          value={openOn}
          onChange={(value) => {
            if (value === 'custom' && !customView) setOnMap();
            else changeSettings({ openOn: value });
          }}
        />
      )}
      {!openOnMe && openOn === 'custom' && (
        <View style={styles.row}>
          <Text style={[styles.label, { color: colours.text }]}>Your saved view</Text>
          <Tappable onPress={setOnMap} hitSlop={12}>
            <Text style={{ color: colours.accent, fontSize: 16, fontWeight: '600' }}>Change on map</Text>
          </Tappable>
        </View>
      )}
      {(openOnMe || openOn === 'home' || openOn === 'address') && <Zoom />}
    </Section>
  );
}

function Zoom() {
  const { settings, changeSettings, colours } = useApp();
  const step = ZOOMS.indexOf(settings.zoomFactor);
  // A degree across is about 69 miles, and less the further north you are. 52 is roughly the south of England
  const latitude = (settings.homeStation ?? settings.homeAddress)?.latitude ?? 52;
  const miles = (NORMAL_ZOOM / settings.zoomFactor) * 69 * Math.cos((latitude * Math.PI) / 180);

  return (
    <View style={styles.row}>
      <View style={styles.label}>
        <Text style={{ color: colours.text, fontSize: 16 }}>Zoom</Text>
        <Text style={{ color: colours.muted }}>About {formatMiles(miles)} across</Text>
      </View>
      <ZoomButton icon="minus" label="Zoom out" disabled={step === 0} onPress={() => changeSettings({ zoomFactor: ZOOMS[step - 1] })} />
      <Text style={[styles.factor, { color: colours.text }]}>{settings.zoomFactor}x</Text>
      <ZoomButton icon="plus" label="Zoom in" disabled={step === ZOOMS.length - 1} onPress={() => changeSettings({ zoomFactor: ZOOMS[step + 1] })} />
    </View>
  );
}

type ZoomButtonProps = { icon: 'plus' | 'minus'; label: string; disabled: boolean; onPress: () => void };

function ZoomButton({ icon, label, disabled, onPress }: ZoomButtonProps) {
  const { colours } = useApp();
  return (
    <Tappable
      style={[styles.zoomButton, { backgroundColor: colours.surface, borderColor: colours.line }]}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}>
      <MaterialCommunityIcons name={icon} size={22} color={disabled ? colours.muted : colours.accent} />
    </Tappable>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  const { colours } = useApp();
  return (
    <Pressable style={styles.row} accessible={false} onPress={() => onChange(!value)}>
      <Text style={[styles.label, { color: colours.text }]}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ false: colours.line, true: colours.accent }} thumbColor="#fff" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 40, gap: 26 },
  title: { fontSize: 28, fontWeight: '700' },
  section: { gap: 12 },
  sectionTitle: { fontSize: 14, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { flex: 1, fontSize: 16 },
  age: { flex: 1, height: 48, paddingHorizontal: 16, borderRadius: 24, borderWidth: 1, fontSize: 16 },
  factor: { minWidth: 48, textAlign: 'center', fontSize: 16, fontWeight: '600' },
  setup: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 16, borderWidth: 1 },
  setupIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  zoomButton: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
