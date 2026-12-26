import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useApp } from '../lib/store';

// One line on the small card. It's always the same height, so the card doesn't change size when the answers arrive
export function SummaryLine({ children }: { children: ReactNode }) {
  return <View style={styles.line}>{children}</View>;
}

type Props = { icon: 'water-outline' | 'weather-windy' | 'train' | 'car' | 'bike'; text: string };

export function SummaryItem({ icon, text }: Props) {
  const { colours } = useApp();
  return (
    <View style={styles.item}>
      <MaterialCommunityIcons name={icon} size={18} color={colours.muted} />
      <Text numberOfLines={1} style={[styles.text, { color: colours.text }]}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { height: 20, flexDirection: 'row', gap: 16 },
  item: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  text: { flexShrink: 1, fontSize: 15, fontWeight: '600' },
});
