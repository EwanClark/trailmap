import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { useApp } from '../lib/store';
import { STAR } from '../lib/theme';
import { Tappable } from './Tappable';

const WIDTH = 36;

// Tap a star or slide across them. Tapping the star it's already on clears it, and so does sliding off the left
export function Stars({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const { colours } = useApp();
  // These light up under your finger, and it's only saved when you let go
  const [pressed, setPressed] = useState<number | null>(null);
  const [slidTo, setSlidTo] = useState<number | null>(null);
  const shown = slidTo ?? pressed ?? value;

  const starAt = (x: number) => Math.min(5, Math.max(0, Math.ceil(x / WIDTH)));
  const slide = usePanGesture({
    activeOffsetX: [-6, 6],
    // Going up or down is for scrolling the page
    failOffsetY: [-12, 12],
    disableReanimated: true,
    onUpdate: ({ x }) => setSlidTo(starAt(x)),
    onDeactivate: ({ x, canceled }) => {
      setSlidTo(null);
      if (!canceled) onChange(starAt(x));
    },
  });

  return (
    <GestureDetector gesture={slide}>
      <View style={styles.stars} collapsable={false}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Tappable
            key={star}
            style={styles.star}
            accessibilityLabel={star === 1 ? '1 star' : `${star} stars`}
            onPressIn={() => setPressed(star)}
            onPressOut={() => setPressed(null)}
            onPress={() => {
              setPressed(null);
              onChange(star === value ? 0 : star);
            }}>
            <MaterialCommunityIcons
              name={star <= shown ? 'star' : 'star-outline'}
              size={28}
              color={star <= shown ? STAR : colours.muted}
            />
          </Tappable>
        ))}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  stars: { flexDirection: 'row' },
  // Big enough to hit, with no gaps between them
  star: { width: WIDTH, alignItems: 'center', paddingVertical: 6 },
});
