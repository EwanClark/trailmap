import { useState } from 'react';
import { Animated, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> };

// A button that dips very slightly while it's pressed
export function Tappable({ style, ...props }: Props) {
  const [scale] = useState(() => new Animated.Value(1));

  function scaleTo(toValue: number) {
    Animated.timing(scale, { toValue, duration: 120, useNativeDriver: true }).start();
  }

  return (
    <AnimatedPressable
      {...props}
      style={[style, { transform: [{ scale }] }]}
      onPressIn={() => scaleTo(0.97)}
      onPressOut={() => scaleTo(1)}
    />
  );
}
