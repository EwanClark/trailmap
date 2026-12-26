import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useApp } from '../lib/store';

type Props = { icon: 'water-outline' | 'weather-windy' | 'train' | 'car' | 'bike'; title?: string; text: ReactNode };

// One line on the small card. It's always the same height, so the card doesn't change size when the answer arrives
export function SummaryLine({ icon, title, text }: Props) {
  const { colours } = useApp();
  return (
    <View style={styles.line}>
      <MaterialCommunityIcons name={icon} size={18} color={colours.muted} />
      <Text numberOfLines={1} style={[styles.text, { color: colours.muted }]}>
        <Text style={{ color: colours.text, fontWeight: '600' }}>{title}</Text>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { height: 20, flexDirection: 'row', alignItems: 'center', gap: 8 },
  text: { flex: 1, fontSize: 15 },
});
