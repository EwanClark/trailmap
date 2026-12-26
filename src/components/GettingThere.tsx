import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { formatMiles, formatMinutes, useDrive } from '../lib/drive';
import { Place, useApp } from '../lib/store';
import { SummaryLine } from './SummaryLine';
import { Tappable } from './Tappable';

type Props = ReturnType<typeof useDrive>;

// The short answer, for the small card. Without a home there's nothing to say
export function DriveSummary({ from, drive, failed }: Props) {
  if (!from) return null;
  if (drive) {
    return <SummaryLine icon="car" title={`${formatMinutes(drive.minutes)} drive`} text={` · ${formatMiles(drive.miles)} from ${from}`} />;
  }
  const text = failed ? 'Drive time unavailable' : drive === null ? 'No drive found' : 'Checking the drive...';
  return <SummaryLine icon="car" text={text} />;
}

export function GettingThere({ place, from, drive, failed, retry }: Props & { place: Place }) {
  const { colours } = useApp();
  const router = useRouter();
  const muted = { color: colours.muted, fontSize: 14 };
  const link = { color: colours.accent, fontSize: 14, fontWeight: '600' } as const;

  // Leaves out where from, so Google Maps starts from where you are
  function openDirections() {
    Linking.openURL(
      `https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}&travelmode=driving`,
    );
  }

  return (
    <View style={styles.section}>
      <Text style={[styles.heading, { color: colours.text }]}>Getting there</Text>
      <View style={[styles.box, { borderColor: colours.line }]}>
        <View style={styles.row}>
          <MaterialCommunityIcons name="car" size={24} color={colours.muted} />
          <View style={styles.words}>
            <Text style={[styles.title, { color: colours.text }]}>{drive ? `${formatMinutes(drive.minutes)} drive` : 'Drive'}</Text>
            {drive && <Text style={muted}>{`${formatMiles(drive.miles)} from ${from}, without traffic`}</Text>}
            {drive === null && <Text style={muted}>No drive found</Text>}
            {drive === undefined && from && !failed && <Text style={muted}>Checking the drive...</Text>}
            {failed && (
              <Tappable hitSlop={10} onPress={retry}>
                <Text style={muted}>
                  Couldn't get the time. <Text style={link}>Try again</Text>
                </Text>
              </Tappable>
            )}
            {!from && (
              <Tappable hitSlop={10} onPress={() => router.navigate('/settings')}>
                <Text style={link}>Add your home address</Text>
              </Tappable>
            )}
          </View>
          <Tappable style={[styles.button, { backgroundColor: colours.accent }]} onPress={openDirections}>
            <MaterialCommunityIcons name="directions" size={20} color="#fff" />
            <Text style={styles.buttonText}>Directions</Text>
          </Tappable>
        </View>
        <View style={[styles.row, styles.second, { borderColor: colours.line }]}>
          <MaterialCommunityIcons name="train" size={24} color={colours.muted} />
          <Text style={[styles.words, styles.title, { color: colours.muted }]}>Train</Text>
          <Text style={muted}>Coming soon</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  heading: { fontSize: 16, fontWeight: '600' },
  box: { paddingHorizontal: 14, borderRadius: 16, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  second: { borderTopWidth: 1 },
  words: { flex: 1, gap: 2 },
  title: { fontSize: 15, fontWeight: '600' },
  button: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 14, borderRadius: 20 },
  buttonText: { color: '#fff', fontSize: 14, fontWeight: '600' },
});
