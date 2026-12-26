import { ReactNode, startTransition, useOptimistic } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Tappable } from './Tappable';
import { useApp } from '../lib/store';

type ChoicesProps<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export function Choices<T extends string>({ options, value, onChange }: ChoicesProps<T>) {
  const { colours } = useApp();
  // Moves straight away, then the rest of the app catches up
  const [chosen, setChosen] = useOptimistic(value);

  function choose(newValue: T) {
    startTransition(() => {
      setChosen(newValue);
      onChange(newValue);
    });
  }

  return (
    <View style={[styles.choices, { backgroundColor: colours.surface, borderColor: colours.line }]}>
      {options.map((option) => {
        const on = option.value === chosen;
        return (
          <Tappable
            key={option.value}
            style={[styles.choice, on && { backgroundColor: colours.accent }]}
            onPress={() => choose(option.value)}>
            <Text style={{ color: on ? '#fff' : colours.muted, fontWeight: '600' }}>{option.label}</Text>
          </Tappable>
        );
      })}
    </View>
  );
}

type SwatchesProps = { options: string[]; value: string; onChange: (colour: string) => void; children?: ReactNode };

export function Swatches({ options, value, onChange, children }: SwatchesProps) {
  const { colours } = useApp();
  return (
    <View style={styles.swatches}>
      {options.map((colour) => (
        <Tappable
          key={colour}
          accessibilityLabel={`Colour ${colour}`}
          style={[styles.swatch, { backgroundColor: colour, borderColor: colour === value ? colours.text : 'transparent' }]}
          onPress={() => onChange(colour)}
        />
      ))}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  choices: { flexDirection: 'row', borderRadius: 14, borderWidth: 1, padding: 3 },
  choice: { flexGrow: 1, alignItems: 'center', paddingVertical: 9, paddingHorizontal: 6, borderRadius: 11 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 3 },
});
