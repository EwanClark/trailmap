import { ComponentRef, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useApp } from '../lib/store';

const ROW = 44;

type Props = { label: string; options: string[]; selected: number; onChange: (index: number) => void; wide?: boolean };

// A list you flick through, and the one in the middle is chosen
export function Wheel({ label, options, selected, onChange, wide }: Props) {
  const { colours } = useApp();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const [start] = useState({ x: 0, y: selected * ROW });

  return (
    <ScrollView
      ref={list}
      style={[styles.wheel, { flex: wide ? 2 : 1 }]}
      contentContainerStyle={styles.rows}
      accessibilityLabel={label}
      showsVerticalScrollIndicator={false}
      snapToInterval={ROW}
      decelerationRate="fast"
      scrollEventThrottle={16}
      // Starts on the chosen one. The second is in case the rows weren't ready for the first
      contentOffset={start}
      onContentSizeChange={() => list.current?.scrollTo({ ...start, animated: false })}
      onScroll={({ nativeEvent }) => {
        const index = Math.round(nativeEvent.contentOffset.y / ROW);
        onChange(Math.max(0, Math.min(index, options.length - 1)));
      }}>
      {options.map((option, index) => (
        <Pressable
          key={option}
          style={styles.row}
          accessibilityState={{ selected: index === selected }}
          onPress={() => list.current?.scrollTo({ y: index * ROW })}>
          <Text numberOfLines={1} style={[styles.text, { color: index === selected ? colours.text : colours.muted }]}>
            {option}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

// Goes behind a row of wheels, to show which line is chosen
export function WheelBand() {
  const { colours } = useApp();
  return <View style={[styles.band, { backgroundColor: colours.background }]} />;
}

const styles = StyleSheet.create({
  // Shows 5 at a time, with space to get the first and last ones to the middle
  wheel: { height: ROW * 5 },
  rows: { paddingVertical: ROW * 2 },
  row: { height: ROW, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 18, fontWeight: '600' },
  band: { position: 'absolute', left: 0, right: 0, top: ROW * 2, height: ROW, borderRadius: 12 },
});
