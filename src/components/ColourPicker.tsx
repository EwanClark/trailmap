import { useRef, useState } from 'react';
import { LayoutAnimation, PanResponder, StyleSheet, Text, TextInput, View } from 'react-native';

import { useApp } from '../lib/store';
import { TYPE_COLOURS } from '../lib/theme';
import { Swatches } from './Choices';
import { Tappable } from './Tappable';

type Props = { colour: string; onChange: (colour: string) => void };

const RAINBOW = '#ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000';

// The usual colours, and a rainbow one that opens a picker for any other
export function ColourPicker({ colour, onChange }: Props) {
  const { colours } = useApp();
  const isCustom = !TYPE_COLOURS.includes(colour);
  const [mixing, setMixing] = useState(isCustom);

  function setMixer(open: boolean) {
    LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'opacity'));
    setMixing(open);
  }

  return (
    <View style={styles.picker}>
      <Swatches
        options={TYPE_COLOURS}
        value={colour}
        onChange={(newColour) => {
          if (mixing) setMixer(false);
          onChange(newColour);
        }}>
        <Tappable
          accessibilityLabel="Custom colour"
          style={[
            styles.rainbow,
            { backgroundImage: `linear-gradient(135deg, ${RAINBOW})`, borderColor: colours.text, borderWidth: isCustom ? 3 : 0 },
          ]}
          onPress={() => setMixer(!mixing)}
        />
      </Swatches>
      {mixing && <Mixer colour={colour} onChange={onChange} />}
    </View>
  );
}

// Hue goes from 0 to 360. How strong and how bright it is go from 0 to 1
type Mix = { hue: number; strength: number; brightness: number };

function toHex({ hue, strength, brightness }: Mix) {
  const part = (offset: number) => {
    const k = (offset + hue / 60) % 6;
    const amount = brightness - brightness * strength * Math.max(0, Math.min(k, 4 - k, 1));
    return Math.round(amount * 255).toString(16).padStart(2, '0');
  };
  return `#${part(5)}${part(3)}${part(1)}`;
}

function fromHex(hex: string): Mix {
  const [red, green, blue] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
  const most = Math.max(red, green, blue);
  const range = most - Math.min(red, green, blue);
  let hue = 0;
  if (range > 0) {
    if (most === red) hue = ((green - blue) / range + 6) % 6;
    else if (most === green) hue = (blue - red) / range + 2;
    else hue = (red - green) / range + 4;
  }
  return { hue: hue * 60, strength: most ? range / most : 0, brightness: most };
}

function Mixer({ colour, onChange }: Props) {
  const { colours } = useApp();
  // Kept here while dragging, and only saved when you let go
  const [mix, setMix] = useState(() => fromHex(colour));
  const [text, setText] = useState(colour);
  const latest = useRef(mix);

  function drag(changes: Partial<Mix>) {
    latest.current = { ...latest.current, ...changes };
    setMix(latest.current);
    setText(toHex(latest.current));
  }

  const save = () => onChange(toHex(latest.current));

  function type(newText: string) {
    const hex = `#${newText.replace(/[^0-9a-f]/gi, '').slice(0, 6).toLowerCase()}`;
    setText(hex);
    if (hex.length < 7) return;
    latest.current = fromHex(hex);
    setMix(latest.current);
    onChange(hex);
  }

  return (
    <View style={styles.mixer}>
      <DragArea
        style={[
          styles.square,
          {
            backgroundColor: toHex({ hue: mix.hue, strength: 1, brightness: 1 }),
            backgroundImage: 'linear-gradient(to top, #000000, #00000000), linear-gradient(to right, #ffffff, #ffffff00)',
          },
        ]}
        x={mix.strength}
        y={1 - mix.brightness}
        thumb={toHex(mix)}
        onDrag={(x, y) => drag({ strength: x, brightness: 1 - y })}
        onDone={save}
      />
      <DragArea
        style={[styles.hues, { backgroundImage: `linear-gradient(to right, ${RAINBOW})` }]}
        x={mix.hue / 360}
        y={0.5}
        thumb={toHex({ hue: mix.hue, strength: 1, brightness: 1 })}
        onDrag={(x) => drag({ hue: x * 360 })}
        onDone={save}
      />
      <View style={styles.hexRow}>
        <View style={[styles.preview, { backgroundColor: toHex(mix) }]} />
        <Text style={{ color: colours.muted, fontSize: 15 }}>Hex code</Text>
        <TextInput
          accessibilityLabel="Hex code"
          style={[styles.hex, { color: colours.text, borderColor: colours.line }]}
          autoCapitalize="none"
          autoCorrect={false}
          selectTextOnFocus
          value={text}
          onChangeText={type}
          // Goes back to the last whole colour if it wasn't finished
          onBlur={() => setText(toHex(latest.current))}
        />
      </View>
    </View>
  );
}

type DragAreaProps = {
  style: object[];
  // Where the thumb is, from 0 to 1
  x: number;
  y: number;
  thumb: string;
  onDrag: (x: number, y: number) => void;
  onDone: () => void;
};

function DragArea({ style, x, y, thumb, onDrag, onDone }: DragAreaProps) {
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
  picker: { gap: 16, paddingBottom: 14 },
  rainbow: { width: 36, height: 36, borderRadius: 18 },
  mixer: { gap: 18 },
  square: { height: 170, borderRadius: 14 },
  hues: { height: 22, borderRadius: 11 },
  thumb: { position: 'absolute', width: 26, height: 26, borderRadius: 13, borderWidth: 3, borderColor: '#fff', boxShadow: '0 1px 4px rgba(0, 0, 0, 0.5)' },
  hexRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  preview: { width: 32, height: 32, borderRadius: 16 },
  hex: { flex: 1, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, fontSize: 16 },
});
