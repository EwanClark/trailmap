import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { LayoutAnimation, StyleSheet, Text, View } from 'react-native';

import { hoursByDay, hoursToday, OpenPeriod } from '../lib/hours';
import { useApp } from '../lib/store';
import { Tappable } from './Tappable';

// Today's hours, and the whole week when you tap it
export function OpeningHours({ hours }: { hours: OpenPeriod[] }) {
  const { colours } = useApp();
  const [showWeek, setShowWeek] = useState(false);
  const today = hoursToday(hours);

  return (
    <Tappable
      style={[styles.box, { borderColor: colours.line }]}
      accessibilityLabel={`Opening hours. Today, ${today}`}
      accessibilityState={{ expanded: showWeek }}
      onPress={() => {
        LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'opacity'));
        setShowWeek(!showWeek);
      }}>
      <View style={styles.row}>
        <Text style={[styles.title, { color: colours.text }]}>Opening hours</Text>
        <Text style={[styles.hours, { color: colours.text }]}>{today}</Text>
        <MaterialCommunityIcons name={showWeek ? 'chevron-up' : 'chevron-down'} size={22} color={colours.muted} />
      </View>
      {showWeek &&
        hoursByDay(hours).map((day) => (
          <View key={day.name} style={[styles.row, styles.day]}>
            <Text style={{ color: colours.muted, fontSize: 15 }}>{day.name}</Text>
            <Text style={[styles.hours, { color: colours.muted }]}>{day.hours}</Text>
          </View>
        ))}
    </Tappable>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10, padding: 14, borderRadius: 16, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // Lines up with today's hours, which have the arrow after them
  day: { paddingRight: 30 },
  title: { fontSize: 15, fontWeight: '600' },
  hours: { flex: 1, textAlign: 'right', fontSize: 15 },
});
