import { useEffect, useState } from 'react';
import { Animated, Easing, Keyboard, LayoutChangeEvent, Platform, useWindowDimensions } from 'react-native';

// The full size of a screen, and how much of the bottom the keyboard covers.
// Expo Go shrinks the app when the keyboard opens and the real app doesn't, so this ignores the shrinking.
// That way the map never changes size, and things only move once
export function useFullScreen() {
  const { height: windowHeight } = useWindowDimensions();
  const [screen, setScreen] = useState({ width: 0, height: 0, windowHeight: 0 });
  const [heightNow, setHeightNow] = useState(0);
  const [keyboardTop, setKeyboardTop] = useState<number | null>(null);
  useEffect(() => {
    // Android only says once it has started opening, iPhones say just before
    const when = Platform.OS === 'ios' ? 'Will' : 'Did';
    const shown = Keyboard.addListener(`keyboard${when}Show`, ({ endCoordinates }) => setKeyboardTop(endCoordinates.screenY));
    const hidden = Keyboard.addListener(`keyboard${when}Hide`, () => setKeyboardTop(null));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  function onLayout({ nativeEvent }: LayoutChangeEvent) {
    const { width, height } = nativeEvent.layout;
    setHeightNow(height);
    // Split screen changes the window too, which the keyboard doesn't
    setScreen((full) => (full.windowHeight === windowHeight && height < full.height ? full : { width, height, windowHeight }));
  }

  const bottom = Math.min(heightNow, keyboardTop ?? heightNow);
  return { screen, keyboardCover: screen.height - bottom, onLayout };
}

// Slides something up by this much, at about the speed the keyboard moves
export function useLift(amount: number) {
  const [lift] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(lift, { toValue: -amount, duration: 250, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [amount]);
  return lift;
}
