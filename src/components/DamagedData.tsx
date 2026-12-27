import { useEffect } from 'react';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';

import { ACCENTS, DANGER, getColours } from '../lib/theme';
import { appReady } from './Opening';
import { Tappable } from './Tappable';

// Shown instead of the app when what's saved on the phone can't be read
export function DamagedData({ onReset }: { onReset: () => void }) {
  const colours = getColours(useColorScheme() === 'light' ? 'light' : 'dark', ACCENTS[0]);
  useEffect(appReady, []);

  return (
    <View style={[styles.screen, { backgroundColor: colours.background }]}>
      <Text style={[styles.title, { color: colours.text }]}>Some of your data is damaged</Text>
      <Text style={[styles.text, { color: colours.muted }]}>
        Trailmap can't read it. Try closing the app and opening it again first.
      </Text>
      <Text style={[styles.text, { color: colours.muted }]}>
        If that doesn't help, reset the damaged part. It can't be undone, but anything that can still be read is kept. If you've exported a
        file, you can import it afterwards.
      </Text>
      <Tappable style={styles.button} onPress={onReset}>
        <Text style={styles.buttonText}>Reset damaged data</Text>
      </Tappable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', gap: 16, padding: 24 },
  title: { fontSize: 24, fontWeight: '700' },
  text: { fontSize: 16, lineHeight: 23 },
  button: { marginTop: 8, borderRadius: 14, paddingVertical: 14, alignItems: 'center', backgroundColor: DANGER },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
