import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useRef, useState } from 'react';
import { Image, Modal, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { photoUri } from '../lib/photos';
import { PhotoSpot, useApp } from '../lib/store';
import { Tappable } from './Tappable';

type Props = {
  photo: string;
  spot?: PhotoSpot;
  // The width of the top of the card divided by its height
  cardShape: number;
  onSave: (spot: PhotoSpot) => void;
  onClose: () => void;
};

// The whole main photo, with a box to drag over the part that shows on the card
export function PhotoPosition({ photo, spot, cardShape, onSave, onClose }: Props) {
  const { colours } = useApp();
  const insets = useSafeAreaInsets();
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [shape, setShape] = useState(spot?.shape ?? 0);
  const [at, setAt] = useState(spot?.at ?? 0.5);
  const start = useRef({ finger: 0, at: 0 });

  useEffect(() => {
    Image.getSize(photoUri(photo), (width, height) => setShape(width / height));
  }, [photo]);

  // As big as fits
  const width = Math.min(area.width, area.height * shape);
  const height = shape ? width / shape : 0;
  // The box is as wide as the photo and slides up and down, unless it's a very wide photo
  const sideways = shape > cardShape;
  const box = sideways ? { width: height * cardShape, height } : { width, height: width / cardShape };
  const room = sideways ? width - box.width : height - box.height;
  const moved = at * room;

  return (
    <Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={[styles.screen, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
        <Tappable style={styles.close} hitSlop={10} accessibilityLabel="Close" onPress={onClose}>
          <MaterialCommunityIcons name="close" size={24} color="#fff" />
        </Tappable>
        <View
          style={styles.area}
          onLayout={({ nativeEvent }) => setArea(nativeEvent.layout)}
          onStartShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={({ nativeEvent }) => {
            start.current = { finger: sideways ? nativeEvent.pageX : nativeEvent.pageY, at };
          }}
          onResponderMove={({ nativeEvent }) => {
            if (room <= 0) return;
            const finger = sideways ? nativeEvent.pageX : nativeEvent.pageY;
            setAt(Math.min(1, Math.max(0, start.current.at + (finger - start.current.finger) / room)));
          }}>
          {shape > 0 && (
            <View pointerEvents="none" style={[styles.photo, { width, height }]}>
              <Image source={{ uri: photoUri(photo) }} style={{ width, height }} />
              {/* The shadow darkens everything outside the box */}
              <View
                style={[
                  styles.box,
                  box,
                  {
                    boxShadow: `0 0 0 ${Math.max(width, height)}px rgba(0, 0, 0, 0.65)`,
                    transform: [sideways ? { translateX: moved } : { translateY: moved }],
                  },
                ]}
              />
            </View>
          )}
        </View>
        <View style={styles.controls}>
          <Text style={styles.hint}>Drag to choose what shows on the card</Text>
          <Tappable
            style={[styles.save, { backgroundColor: colours.accent }]}
            disabled={!shape}
            onPress={() => {
              onSave({ shape, at });
              onClose();
            }}>
            <Text style={styles.saveText}>Save</Text>
          </Tappable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, gap: 16, backgroundColor: '#000' },
  close: { alignSelf: 'flex-end', marginRight: 16, padding: 8 },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center', marginHorizontal: 16 },
  photo: { overflow: 'hidden' },
  box: { position: 'absolute', top: 0, left: 0, borderWidth: 2, borderColor: '#fff', borderRadius: 12 },
  controls: { gap: 20, paddingHorizontal: 28 },
  hint: { color: '#fff', fontSize: 15, textAlign: 'center' },
  save: { alignItems: 'center', paddingVertical: 14, borderRadius: 14 },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
