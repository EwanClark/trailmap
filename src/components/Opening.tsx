import AsyncStorage from '@react-native-async-storage/async-storage';
import { hide } from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { ACCENTS } from '../lib/theme';

// The same as the icon, and as the plain screen the phone shows first
const BACKGROUND = '#17191d';
// The corners of the mountains in the icon, and how thick the line is
const CORNERS = [
  { x: 39, y: 140 },
  { x: 83, y: 74 },
  { x: 110, y: 116 },
  { x: 126, y: 94 },
  { x: 161, y: 140 },
];
const THICK = 14;

const LINES = CORNERS.slice(1).map((end, index) => {
  const start = CORNERS[index];
  const [across, down] = [end.x - start.x, end.y - start.y];
  return { start, length: Math.hypot(across, down), angle: Math.atan2(down, across) };
});
const TOTAL = LINES.reduce((total, line) => total + line.length, 0);

let ready = false;
let onReady = () => {};

// Call this when there's something to see
export function appReady() {
  ready = true;
  onReady();
}

// Shows the icon while the app loads underneath. If it's being drawn it always finishes, because half a drawing looks broken
export function Opening() {
  const [drawn] = useState(() => new Animated.Value(0));
  const [dot] = useState(() => new Animated.Value(0));
  const [opacity] = useState(() => new Animated.Value(1));
  const [gone, setGone] = useState(false);

  useEffect(() => {
    hide();
    let finished = false;
    const leave = () => {
      if (!ready || !finished) return;
      Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => setGone(true));
    };
    onReady = leave;
    const finish = () => {
      finished = true;
      leave();
    };

    async function start() {
      // Read here because the app's own settings aren't loaded yet
      const saved = JSON.parse((await AsyncStorage.getItem('settings')) ?? '{}');
      if (saved.openingAnimation ?? true) return draw(finish);
      drawn.setValue(TOTAL);
      dot.setValue(1);
      finish();
    }
    // Damaged settings have their own screen, which still needs this to finish
    start().catch(() => draw(finish));

    // In case the map never loads
    const timer = setTimeout(appReady, 3000);
    return () => clearTimeout(timer);
  }, []);

  function draw(onFinish: () => void) {
    Animated.parallel([
      Animated.timing(drawn, { toValue: TOTAL, duration: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(dot, { toValue: 1, delay: 400, duration: 250, easing: Easing.out(Easing.back(2)), useNativeDriver: true }),
    ]).start(onFinish);
  }

  if (gone) return null;

  let before = 0;
  return (
    <Animated.View style={[styles.screen, { opacity }]} pointerEvents="none">
      <View style={styles.logo}>
        {LINES.map(({ start, length, angle }) => {
          const from = before;
          before += length;
          const size = length + THICK;
          // A bit further than it needs, so no edge peeks out
          const hidden = -size - 2;
          // Slides into view from its start. It's hidden until the line before it gets there
          const translateX = drawn.interpolate({
            inputRange: from === 0 ? [0, length] : [0, from - 0.01, from, from + length],
            outputRange: from === 0 ? [hidden, 0] : [hidden, hidden, -length, 0],
            extrapolate: 'clamp',
          });
          return (
            <View
              key={from}
              style={[
                styles.line,
                { width: size, left: start.x - THICK / 2, top: start.y - THICK / 2, transform: [{ rotate: `${angle}rad` }] },
              ]}>
              <Animated.View style={[styles.ink, { transform: [{ translateX }] }]} />
            </View>
          );
        })}
        <Animated.View style={[styles.dot, { transform: [{ scale: dot }] }]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, backgroundColor: BACKGROUND, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 200, height: 200 },
  // Turns around the middle of its round end, not the middle of the line
  line: { position: 'absolute', height: THICK, borderRadius: THICK / 2, overflow: 'hidden', transformOrigin: [THICK / 2, THICK / 2, 0] },
  ink: { flex: 1, borderRadius: THICK / 2, backgroundColor: '#fff' },
  // The border is the gap around the dot
  dot: {
    position: 'absolute',
    left: 57,
    top: 46,
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 9,
    borderColor: BACKGROUND,
    backgroundColor: ACCENTS[0],
  },
});
