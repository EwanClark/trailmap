import { Image, StyleSheet, View } from 'react-native';

import { photoUri } from '../lib/photos';
import { useApp } from '../lib/store';

// The main photo behind the top of the card, fading out towards the bottom so the words are easy to read
export function Backdrop({ photo }: { photo: string }) {
  const { colours } = useApp();
  const fade = `linear-gradient(to bottom, ${colours.surface}99, ${colours.surface}d0 50%, ${colours.surface})`;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image source={{ uri: photoUri(photo) }} resizeMethod="resize" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundImage: fade }]} />
    </View>
  );
}
