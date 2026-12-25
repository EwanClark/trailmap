import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet } from 'react-native';
import type { Region } from 'react-native-maps';

import { Tappable } from './Tappable';
import { useApp } from '../lib/store';

export type ArrowTarget = { id: string; name: string; latitude: number; longitude: number; colour: string };

type Props = {
  targets: ArrowTarget[];
  region: Region;
  width: number;
  height: number;
  topSpace: number;
  onPress: (target: ArrowTarget) => void;
};

const EDGE = 18;
const SIZE = 28;
// Places within this many degrees of each other share an arrow
const SHARE_ANGLE = 20;

// How far down the world map a latitude is, from 0 to 1
function mapY(latitude: number) {
  const sin = Math.sin((latitude * Math.PI) / 180);
  return 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
}

export function EdgeArrows({ targets, region, width, height, topSpace, onPress }: Props) {
  const { colours } = useApp();
  const worldSize = (width * 360) / region.longitudeDelta;

  const arrows = targets
    .map((target) => {
      const dx = ((target.longitude - region.longitude) / 360) * worldSize;
      const dy = (mapY(target.latitude) - mapY(region.latitude)) * worldSize;
      return { target, dx, dy, distance: Math.hypot(dx, dy) };
    })
    .filter(({ dx, dy }) => Math.abs(dx) > width / 2 || Math.abs(dy) > height / 2)
    .sort((a, b) => a.distance - b.distance)
    .map(({ target, dx, dy }) => {
      const toSide = (width / 2 - EDGE) / Math.abs(dx);
      const toTopOrBottom = (height / 2 - (dy < 0 ? topSpace : EDGE)) / Math.abs(dy);
      const scale = Math.min(toSide, toTopOrBottom);
      return {
        target,
        x: width / 2 + dx * scale,
        y: height / 2 + dy * scale,
        angle: (Math.atan2(dy, dx) * 180) / Math.PI + 90,
      };
    });

  // Nearest first, so a shared arrow points to the closest place
  const shown: typeof arrows = [];
  for (const arrow of arrows) {
    const shared = shown.some((other) => {
      const turn = Math.abs(other.angle - arrow.angle);
      return Math.min(turn, 360 - turn) < SHARE_ANGLE || Math.hypot(other.x - arrow.x, other.y - arrow.y) < SIZE;
    });
    if (!shared) shown.push(arrow);
  }

  return shown.map(({ target, x, y, angle }) => (
    <Tappable
      key={target.id}
      style={[styles.arrow, { left: x - SIZE / 2, top: y - SIZE / 2, backgroundColor: colours.surface }]}
      hitSlop={6}
      accessibilityLabel={`Go to ${target.name}`}
      onPress={() => onPress(target)}>
      <MaterialCommunityIcons
        name="navigation"
        size={16}
        color={target.colour}
        style={{ transform: [{ rotate: `${angle}deg` }] }}
      />
    </Tappable>
  ));
}

const styles = StyleSheet.create({
  arrow: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.9,
  },
});
