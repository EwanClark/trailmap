import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ComponentRef, ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Image, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { photoUri } from '../lib/photos';
import { Tappable } from './Tappable';

type Props = {
  photos: string[];
  // Off for a place you haven't added, so you can only look
  canChange: boolean;
  mainPhoto?: string;
  onChooseMain: (photo: string) => void;
  // Choosing which part of the main photo shows on the card
  onPosition: () => void;
  onOpen: (index: number) => void;
  onRemove: (photo: string) => void;
  onReorder: (photos: string[]) => void;
  // So the card can stay still while a photo is being dragged
  onDragging: (dragging: boolean) => void;
  children: ReactNode;
};

const WIDTH = 240;
const GAP = 10;
const STEP = WIDTH + GAP;
// How close to the side of the screen starts the row scrolling
const EDGE = 70;

// A place's photos. Tap one to open it, or hold it and drag to change the order
export function PhotoRow({ photos, canChange, mainPhoto, onChooseMain, onPosition, onOpen, onRemove, onReorder, onDragging, children }: Props) {
  const screen = useWindowDimensions();
  const [dragging, setDragging] = useState<string | null>(null);
  // How far each photo has moved from its place. Dropping one starts these again, in the same update as the new order
  const [moves, setMoves] = useState(() => new Map<string, Animated.Value>());
  const row = useRef({ view: null as ComponentRef<typeof ScrollView> | null, scrolled: 0, width: 0, contentWidth: 0 });
  const finger = useRef(0);
  const drag = useRef<{ from: number; to: number; fingerStart: number; scrolledStart: number; dropped: boolean }>(null);
  const scrolling = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(scrolling.current), []);

  function moveOf(photo: string) {
    if (!moves.has(photo)) moves.set(photo, new Animated.Value(0));
    return moves.get(photo)!;
  }

  const slide = (photo: string, toValue: number) =>
    Animated.timing(moveOf(photo), { toValue, duration: 150, useNativeDriver: false });

  function start(index: number) {
    if (!canChange || drag.current || photos.length < 2) return;
    drag.current = { from: index, to: index, fingerStart: finger.current, scrolledStart: row.current.scrolled, dropped: false };
    setDragging(photos[index]);
    onDragging(true);
    scrolling.current = setInterval(scrollAtEdge, 16);
  }

  function scrollAtEdge() {
    const { view, scrolled, width, contentWidth } = row.current;
    // Faster the closer you are to the side
    const past = finger.current < EDGE ? finger.current - EDGE : Math.max(0, finger.current - (screen.width - EDGE));
    const scrollTo = Math.min(Math.max(0, contentWidth - width), Math.max(0, scrolled + past / 6));
    if (scrollTo === scrolled) return;
    row.current.scrolled = scrollTo;
    view?.scrollTo({ x: scrollTo, animated: false });
    update();
  }

  // Moves the photo with your finger, and the others out of its way
  function update() {
    if (!drag.current || drag.current.dropped) return;
    const { from, to, fingerStart, scrolledStart } = drag.current;
    const moved = finger.current - fingerStart + row.current.scrolled - scrolledStart;
    moveOf(photos[from]).setValue(moved);

    const newTo = Math.min(photos.length - 1, Math.max(0, from + Math.round(moved / STEP)));
    if (newTo === to) return;
    drag.current.to = newTo;
    photos.forEach((photo, index) => {
      if (index === from) return;
      const right = index < from && index >= newTo;
      const left = index > from && index <= newTo;
      slide(photo, right ? STEP : left ? -STEP : 0).start();
    });
  }

  function drop() {
    if (!drag.current || drag.current.dropped) return;
    drag.current.dropped = true;
    clearInterval(scrolling.current);
    onDragging(false);
    const { from, to } = drag.current;
    slide(photos[from], (to - from) * STEP).start(() => {
      const newPhotos = photos.filter((_, index) => index !== from);
      newPhotos.splice(to, 0, photos[from]);
      drag.current = null;
      setMoves(new Map());
      setDragging(null);
      if (to !== from) onReorder(newPhotos);
    });
  }

  return (
    <View
      onTouchStart={({ nativeEvent }) => (finger.current = nativeEvent.touches[0].pageX)}
      onTouchMove={({ nativeEvent }) => {
        finger.current = nativeEvent.touches[0].pageX;
        update();
      }}
      onTouchEnd={drop}
      onTouchCancel={drop}>
      <ScrollView
        ref={(view) => {
          row.current.view = view;
        }}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEnabled={dragging === null}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) => (row.current.scrolled = nativeEvent.contentOffset.x)}
        onLayout={({ nativeEvent }) => (row.current.width = nativeEvent.layout.width)}
        onContentSizeChange={(width) => (row.current.contentWidth = width)}
        contentContainerStyle={styles.photos}>
        {photos.map((photo, index) => (
          <Animated.View
            key={photo}
            style={[
              { transform: [{ translateX: moveOf(photo) }, { scale: photo === dragging ? 0.94 : 1 }] },
              photo === dragging && styles.dragging,
            ]}>
            <Tappable
              accessibilityLabel="Open photo"
              accessibilityHint={canChange ? 'Hold and drag to change the order' : undefined}
              delayLongPress={300}
              onLongPress={() => start(index)}
              onPress={() => {
                if (!drag.current) onOpen(index);
              }}>
              <Image source={{ uri: photoUri(photo) }} style={styles.photo} />
            </Tappable>
            {canChange && (
              <Tappable
                style={styles.main}
                hitSlop={8}
                accessibilityLabel={photo === mainPhoto ? 'Choose which part of the main photo shows' : 'Make this the main photo'}
                onPress={() => (photo === mainPhoto ? onPosition() : onChooseMain(photo))}>
                <MaterialCommunityIcons name={photo === mainPhoto ? 'pencil' : 'image-check-outline'} size={16} color="#fff" />
                {photo === mainPhoto && <Text style={styles.mainText}>Main photo</Text>}
              </Tappable>
            )}
            {canChange && (
              <Tappable style={styles.remove} hitSlop={8} accessibilityLabel="Remove photo" onPress={() => onRemove(photo)}>
                <MaterialCommunityIcons name="close" size={16} color="#fff" />
              </Tappable>
            )}
          </Animated.View>
        ))}
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  photos: { flexGrow: 1, gap: GAP },
  photo: { width: WIDTH, height: 180, borderRadius: 16 },
  dragging: { zIndex: 1, opacity: 0.9 },
  main: { position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 5, height: 26, paddingHorizontal: 5, borderRadius: 13, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
  mainText: { marginRight: 4, color: '#fff', fontSize: 13, fontWeight: '600' },
  remove: { position: 'absolute', top: 8, right: 8, padding: 5, borderRadius: 13, backgroundColor: 'rgba(0, 0, 0, 0.6)' },
});
