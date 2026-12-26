import { useRef, useState } from 'react';
import { PanResponder, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

type Props = {
  style: StyleProp<ViewStyle>;
  // Where the thumb is, from 0 to 1
  x: number;
  y: number;
  thumb: string;
  onDrag: (x: number, y: number) => void;
  onDone: () => void;
};

// Somewhere to slide a thumb around, like the colour picker's square or a video's timeline
export function DragArea({ style, x, y, thumb, onDrag, onDone }: Props) {
  const [size, setSize] = useState({ width: 1, height: 1 });
  // The dragging is set up once, so it reads the latest values from here
  const latest = useRef({ size, onDrag, onDone });
  latest.current = { size, onDrag, onDone };
  const start = useRef({ x: 0, y: 0 });

  const [responder] = useState(() => {
    function moveTo(left: number, top: number) {
      const { width, height } = latest.current.size;
      const within = (value: number) => Math.min(1, Math.max(0, value));
      latest.current.onDrag(within(left / width), within(top / height));
    }
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      // Otherwise the page would scroll instead
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: ({ nativeEvent }) => {
        start.current = { x: nativeEvent.locationX, y: nativeEvent.locationY };
        moveTo(start.current.x, start.current.y);
      },
      onPanResponderMove: (_, { dx, dy }) => moveTo(start.current.x + dx, start.current.y + dy),
      onPanResponderRelease: () => latest.current.onDone(),
      onPanResponderTerminate: () => latest.current.onDone(),
    });
  });

  return (
    <View {...responder.panHandlers} style={style} onLayout={(event) => setSize(event.nativeEvent.layout)}>
      <View
        pointerEvents="none"
        style={[styles.thumb, { backgroundColor: thumb, transform: [{ translateX: x * size.width - 13 }, { translateY: y * size.height - 13 }] }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  thumb: { position: 'absolute', width: 26, height: 26, borderRadius: 13, borderWidth: 3, borderColor: '#fff', boxShadow: '0 1px 4px rgba(0, 0, 0, 0.5)' },
});
