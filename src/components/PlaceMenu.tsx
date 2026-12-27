import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ComponentRef, ReactNode, useRef, useState } from 'react';
import { Image, Linking, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FoundPlace, isOnGoogle } from '../lib/google';
import { useLeaving } from '../lib/leaving';
import { Place, useApp } from '../lib/store';
import { ACCENTS, DANGER } from '../lib/theme';
import { openTrainline } from '../lib/trainline';
import { Tappable } from './Tappable';

const GOOGLE_MAPS = require('../../assets/google-maps.png');
const TRAINLINE = require('../../assets/trainline.png');
const ROW = 50;

type Props = {
  place: Place;
  // The station you'd get the train to, if there is one
  station?: FoundPlace;
  colour: string;
  // Not there for a place you haven't added
  onDelete?: () => void;
};

// The three dots on a place's card
export function PlaceMenu({ place, station, colour, onDelete }: Props) {
  const { colours, settings } = useApp();
  const { leaving } = useLeaving(place.id);
  const { homeStation, age } = settings;
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const button = useRef<ComponentRef<typeof View>>(null);
  // Where the menu opens, or null when it's closed
  const [top, setTop] = useState<number | null>(null);

  const website = place.google?.website;
  // Pins you dropped yourself open as a spot on the map
  const search = isOnGoogle(place)
    ? `query=${encodeURIComponent(place.name)}&query_place_id=${place.id}`
    : `query=${place.latitude},${place.longitude}`;

  function open() {
    const rows = 1 + (onDelete ? 1 : 0) + (website ? 1 : 0) + (homeStation && station ? 1 : 0);
    const height = rows * ROW + 20;
    button.current?.measureInWindow((x, y) => setTop(Math.min(y, screen.height - insets.bottom - height)));
  }

  const close = () => setTop(null);

  function choose(action: () => void) {
    close();
    action();
  }

  return (
    <View ref={button} collapsable={false}>
      <Tappable style={styles.dots} accessibilityLabel="More options" onPress={open}>
        <MaterialCommunityIcons name="dots-vertical" size={24} color={colour} />
      </Tappable>
      {/* Hidden, so the logos are already loaded when the menu opens */}
      <Image source={GOOGLE_MAPS} fadeDuration={0} style={[styles.logo, styles.hidden]} />
      <Image source={TRAINLINE} fadeDuration={0} style={[styles.logo, styles.hidden]} />
      {top !== null && (
        <Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
          <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close menu" onPress={close} />
          <View style={[styles.menu, { top, backgroundColor: colours.surface, borderColor: colours.line }]}>
            {!!website && (
              <Item name="Website" colour={colours.text} onPress={() => choose(() => Linking.openURL(website))}>
                <MaterialCommunityIcons name="web" size={22} color={ACCENTS[0]} />
              </Item>
            )}
            <Item
              name="Google Maps"
              colour={colours.text}
              onPress={() => choose(() => Linking.openURL(`https://www.google.com/maps/search/?api=1&${search}`))}>
              <Image source={GOOGLE_MAPS} fadeDuration={0} style={styles.logo} />
            </Item>
            {homeStation && station && (
              <Item name="Trainline" colour={colours.text} onPress={() => choose(() => openTrainline(homeStation, station, age, leaving))}>
                <Image source={TRAINLINE} fadeDuration={0} style={[styles.logo, styles.rounded]} />
              </Item>
            )}
            {onDelete && (
              <Item name="Delete" colour={DANGER} onPress={() => choose(onDelete)}>
                <MaterialCommunityIcons name="trash-can-outline" size={22} color={DANGER} />
              </Item>
            )}
          </View>
        </Modal>
      )}
    </View>
  );
}

// The icon goes inside
function Item({ name, colour, onPress, children }: { name: string; colour: string; onPress: () => void; children: ReactNode }) {
  return (
    <Tappable style={styles.item} accessibilityRole="menuitem" onPress={onPress}>
      {children}
      <Text style={{ color: colour, fontSize: 16 }}>{name}</Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  dots: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  menu: { position: 'absolute', right: 14, minWidth: 190, paddingVertical: 4, borderRadius: 16, borderWidth: 1, boxShadow: '0 4px 16px rgba(0, 0, 0, 0.35)' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, height: ROW, paddingHorizontal: 16 },
  logo: { width: 22, height: 22 },
  // Trainline's picture has white corners, so this hides them
  rounded: { borderRadius: 6 },
  hidden: { position: 'absolute', opacity: 0, pointerEvents: 'none' },
});
