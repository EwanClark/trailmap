import { useState } from 'react';
import { Animated, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> };

// A button that dips very slightly while it's pressed
export function Tappable({ style, onPressIn, onPressOut, ...props }: Props) {
  const [scale] = useState(() => new Animated.Value(1));

  function scaleTo(toValue: number, duration: number) {
    Animated.timing(scale, { toValue, duration, useNativeDriver: true }).start();
  }

  return (
    <AnimatedPressable
      {...props}
      style={[style, { transform: [{ scale }] }]}
      onPressIn={(event) => {
        scaleTo(0.96, 50);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        scaleTo(1, 120);
        onPressOut?.(event);
      }}
    />
  );
}
