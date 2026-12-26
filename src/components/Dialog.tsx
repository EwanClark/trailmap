import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Place, useApp } from '../lib/store';
import { DANGER } from '../lib/theme';
import { Tappable } from './Tappable';

// Without an action it's just a message with an OK button
type Options = { title: string; message: string; action?: string; onConfirm?: () => void };

let show: (options: Options) => void = () => {};

export function showDialog(options: Options) {
  show(options);
}

export function confirmDelete(place: Place, onDelete: () => void) {
  showDialog({
    title: `Delete ${place.name}?`,
    message: 'Its notes and photos will be deleted from Trailmap. Nothing is deleted from your gallery.',
    action: 'Delete',
    onConfirm: onDelete,
  });
}

export function confirmRemoveHome(kind: 'station' | 'address', onRemove: () => void) {
  showDialog({
    title: `Remove home ${kind}?`,
    message: 'You can set it again at any time.',
    action: 'Remove',
    onConfirm: onRemove,
  });
}

export function confirmReset(onReset: () => void) {
  showDialog({
    title: 'Reset app?',
    message: "All your places, notes, photos, tags and settings will be deleted. This can't be undone. Nothing is deleted from your gallery.",
    action: 'Reset',
    onConfirm: onReset,
  });
}

export function confirmImport(placeCount: number, onImport: () => void) {
  showDialog({
    title: 'Replace everything?',
    message: `This file has ${placeCount} ${placeCount === 1 ? 'place' : 'places'}. All your places, notes, photos, tags and settings will be replaced with what's in it. This can't be undone.`,
    action: 'Replace',
    onConfirm: onImport,
  });
}

// The app's own pop-up, so it matches the theme. There's one of these, in the main layout
export function Dialog() {
  const { colours } = useApp();
  const [visible, setVisible] = useState(false);
  // Kept while it fades out, so the words don't vanish first
  const [options, setOptions] = useState<Options>({ title: '', message: '' });

  useEffect(() => {
    show = (newOptions) => {
      setOptions(newOptions);
      setVisible(true);
    };
  }, []);

  const close = () => setVisible(false);

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <View style={styles.screen}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close" onPress={close} />
        <View style={[styles.box, { backgroundColor: colours.surface, borderColor: colours.line }]}>
          <Text style={[styles.title, { color: colours.text }]}>{options.title}</Text>
          <Text style={[styles.message, { color: colours.muted }]}>{options.message}</Text>
          <View style={styles.buttons}>
            <Tappable style={[styles.button, { backgroundColor: options.action ? colours.line : colours.accent }]} onPress={close}>
              <Text style={[styles.buttonText, { color: options.action ? colours.text : '#fff' }]}>{options.action ? 'Cancel' : 'OK'}</Text>
            </Tappable>
            {options.action && (
              <Tappable
                style={[styles.button, styles.danger]}
                onPress={() => {
                  close();
                  options.onConfirm?.();
                }}>
                <Text style={[styles.buttonText, { color: '#fff' }]}>{options.action}</Text>
              </Tappable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
  box: { width: '100%', maxWidth: 400, padding: 22, gap: 10, borderRadius: 24, borderWidth: 1 },
  title: { fontSize: 20, fontWeight: '700' },
  message: { fontSize: 16, lineHeight: 23 },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 12 },
  button: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 14 },
  buttonText: { fontSize: 16, fontWeight: '600' },
  danger: { backgroundColor: DANGER },
});
