import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useLeaving } from '../lib/leaving';
import { useApp } from '../lib/store';
import { Tappable } from './Tappable';
import { Wheel, WheelBand } from './Wheel';

// Trainline only sells tickets about this far ahead
const DAYS = 84;
const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

const describeDay = (day: Date) => day.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const describeTime = (time: Date) => time.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

// When you're planning to go. Trainline and Google Maps both open on it
export function Leaving({ placeId }: { placeId: string }) {
  const { leaving, savedTime, changeLeaving } = useLeaving(placeId);
  const [choosing, setChoosing] = useState(false);

  // The first tap switches back to your time, and another changes it
  function pressTime() {
    if (savedTime && !leaving) changeLeaving(savedTime, false);
    else setChoosing(true);
  }

  return (
    <View style={styles.chips}>
      <Chip label="Now" selected={!leaving} onPress={() => changeLeaving(savedTime, true)} />
      <Chip
        icon="clock-outline"
        label={savedTime ? `${describeDay(savedTime)}, ${describeTime(savedTime)}` : 'Set time'}
        selected={!!leaving}
        onPress={pressTime}
      />
      {choosing && <TimePicker saved={savedTime} onChoose={(time) => changeLeaving(time, false)} onClose={() => setChoosing(false)} />}
    </View>
  );
}

type ChipProps = { icon?: 'clock-outline'; label: string; selected: boolean; onPress: () => void };

function Chip({ icon, label, selected, onPress }: ChipProps) {
  const { colours } = useApp();
  const colour = selected ? colours.accent : colours.muted;
  return (
    <Tappable
      style={[styles.chip, { borderColor: selected ? colours.accent : colours.line }]}
      hitSlop={{ top: 10, bottom: 10, left: 4, right: 4 }}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}>
      {icon && <MaterialCommunityIcons name={icon} size={16} color={colour} />}
      <Text style={{ color: colour, fontSize: 14, fontWeight: '600' }}>{label}</Text>
    </Tappable>
  );
}

type TimePickerProps = { saved: Date | null; onChoose: (time: Date) => void; onClose: () => void };

function TimePicker({ saved, onChoose, onClose }: TimePickerProps) {
  const { colours } = useApp();
  // The soonest you can choose, a few minutes from now. Nothing before it is shown
  const [first] = useState(() => {
    const soon = new Date(Date.now() + 5 * 60 * 1000);
    soon.setMinutes(Math.ceil(soon.getMinutes() / 5) * 5, 0, 0);
    return soon;
  });
  const dayAt = (day: number, hour = 0, minute = 0) =>
    new Date(first.getFullYear(), first.getMonth(), first.getDate() + day, hour, minute);
  // Just before midnight, the first day is already tomorrow
  const tomorrow = first.getDate() === new Date().getDate() ? 1 : 0;

  // 9 tomorrow morning, until you've chosen
  const [day, setDay] = useState(() => {
    const index = Array.from({ length: DAYS }, (_, i) => dayAt(i).toDateString()).indexOf(saved?.toDateString() ?? '');
    return index === -1 ? tomorrow : index;
  });
  const [chosenHour, setHour] = useState(saved?.getHours() ?? 9);
  const [chosenMinute, setMinute] = useState(saved?.getMinutes() ?? 0);

  // Today starts from now, and so does this hour
  const firstHour = day === 0 ? first.getHours() : 0;
  const hour = Math.max(chosenHour, firstHour);
  const firstMinute = day === 0 && hour === firstHour ? first.getMinutes() : 0;
  const minute = Math.max(chosenMinute, firstMinute);

  const days = Array.from({ length: DAYS }, (_, i) => {
    if (i === tomorrow) return 'Tomorrow';
    return i < tomorrow ? 'Today' : describeDay(dayAt(i));
  });

  function save() {
    onChoose(dayAt(day, hour, minute));
    onClose();
  }

  return (
    <Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.screen}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close" onPress={onClose} />
        <View style={[styles.box, { backgroundColor: colours.surface, borderColor: colours.line }]}>
          <Text style={[styles.title, { color: colours.text }]}>Leaving</Text>
          <View style={styles.wheels}>
            <WheelBand />
            <Wheel label="Day" options={days} selected={day} onChange={setDay} wide />
            {/* A new key makes a new wheel, as it has different times on it */}
            <Wheel
              key={`hour-${firstHour}`}
              label="Hour"
              options={HOURS.slice(firstHour)}
              selected={hour - firstHour}
              onChange={(index) => setHour(firstHour + index)}
            />
            <Text style={[styles.colon, { color: colours.text }]}>:</Text>
            <Wheel
              key={`minute-${firstMinute}`}
              label="Minutes"
              options={MINUTES.slice(firstMinute / 5)}
              selected={(minute - firstMinute) / 5}
              onChange={(index) => setMinute(firstMinute + index * 5)}
            />
          </View>
          <View style={styles.buttons}>
            <Tappable style={[styles.button, { backgroundColor: colours.line }]} onPress={onClose}>
              <Text style={[styles.buttonText, { color: colours.text }]}>Cancel</Text>
            </Tappable>
            <Tappable style={[styles.button, { backgroundColor: colours.accent }]} onPress={save}>
              <Text style={[styles.buttonText, { color: '#fff' }]}>Set time</Text>
            </Tappable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingHorizontal: 11, borderRadius: 16, borderWidth: 1 },
  screen: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
  box: { width: '100%', maxWidth: 400, padding: 22, gap: 14, borderRadius: 24, borderWidth: 1 },
  title: { fontSize: 20, fontWeight: '700' },
  wheels: { flexDirection: 'row', alignItems: 'center' },
  colon: { fontSize: 18, fontWeight: '600' },
  buttons: { flexDirection: 'row', gap: 12 },
  button: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 14 },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
