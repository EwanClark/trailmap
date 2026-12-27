import { Image, StyleSheet, View } from 'react-native';

import { photoUri } from '../lib/photos';
import { PhotoSpot, useApp } from '../lib/store';

type Props = { photo: string; spot?: PhotoSpot; cardShape: number };

// The main photo behind the top of the card, fading out towards the bottom so the words are easy to read
export function Backdrop({ photo, spot, cardShape }: Props) {
  const { colours } = useApp();
  const fade = `linear-gradient(to bottom, ${colours.surface}99, ${colours.surface}d0 50%, ${colours.surface})`;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image
        source={{ uri: photoUri(photo) }}
        resizeMethod="resize"
        style={spot ? placeAt(spot, cardShape) : StyleSheet.absoluteFill}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundImage: fade }]} />
    </View>
  );
}

// Fills the card and slides the photo along by the part that doesn't fit
function placeAt({ shape, at }: PhotoSpot, cardShape: number) {
  const along = `${at * 100}%` as const;
  const back = `${at * -100}%` as const;
  return shape > cardShape
    ? ({ position: 'absolute', height: '100%', aspectRatio: shape, left: along, transform: [{ translateX: back }] } as const)
    : ({ position: 'absolute', width: '100%', aspectRatio: shape, top: along, transform: [{ translateY: back }] } as const);
}
