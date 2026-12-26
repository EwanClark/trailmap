import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';

import { useApp } from '../lib/store';
import { STAR } from '../lib/theme';
import { Tappable } from './Tappable';

// Tapping the star it's already on clears it back to 0
export function Stars({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const { colours } = useApp();
  return (
    <View style={styles.stars}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Tappable
          key={star}
          style={styles.star}
          accessibilityLabel={star === 1 ? '1 star' : `${star} stars`}
          onPress={() => onChange(star === value ? 0 : star)}>
          <MaterialCommunityIcons
            name={star <= value ? 'star' : 'star-outline'}
            size={28}
            color={star <= value ? STAR : colours.muted}
          />
        </Tappable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stars: { flexDirection: 'row' },
  // Big enough to hit, with no gaps between them
  star: { paddingVertical: 6, paddingHorizontal: 4 },
});
