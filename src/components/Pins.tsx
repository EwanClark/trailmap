import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Marker } from 'react-native-maps';

// Android redraws a pin constantly while this is on, so only turn it on briefly after something changes
function useRedraw(...changes: unknown[]) {
  const [redraw, setRedraw] = useState(true);
  useEffect(() => {
    setRedraw(true);
    const timer = setTimeout(() => setRedraw(false), 500);
    return () => clearTimeout(timer);
  }, changes);
  return redraw;
}

// Small when zoomed out so close spots don't pile up, bigger as you zoom in
export function dotSize(zoom: number) {
  if (zoom < 7) return 10;
  if (zoom < 10) return 13;
  if (zoom < 13) return 17;
  if (zoom < 16) return 22;
  return 27;
}

type PlacePinProps = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  colour: string;
  size: number;
  showName: boolean;
  darkMap: boolean;
  selected: boolean;
  onPress: (id: string) => void;
};

export const PlacePin = memo(function PlacePin(props: PlacePinProps) {
  const { id, name, latitude, longitude, colour, size, showName, darkMap, selected, onPress } = props;
  const redraw = useRedraw(name, colour, size, showName, darkMap, selected);
  const full = selected ? size + 8 : size;

  return (
    <Marker
      coordinate={{ latitude, longitude }}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={redraw}
      zIndex={selected ? 2 : 1}
      onPress={() => onPress(id)}>
      <View style={styles.pin} collapsable={false}>
        {/* Same height as the name, so the dot stays in the middle */}
        {showName && <View style={styles.nameSpace} />}
        <View style={[styles.dot, { width: full, height: full, borderRadius: full / 2, backgroundColor: colour }]} />
        {showName && (
          <Text
            numberOfLines={1}
            style={[
              styles.nameSpace,
              styles.name,
              darkMap ? { color: '#f1f3f5', textShadowColor: '#000' } : { color: '#1d1f23', textShadowColor: '#fff' },
            ]}>
            {name}
          </Text>
        )}
      </View>
    </Marker>
  );
});

type StationPinProps = { name: string; latitude: number; longitude: number; colour: string };

export function StationPin({ name, latitude, longitude, colour }: StationPinProps) {
  const redraw = useRedraw(colour);
  return (
    <Marker
      coordinate={{ latitude, longitude }}
      anchor={{ x: 0.5, y: 0.5 }}
      title={name}
      description="Home station"
      tracksViewChanges={redraw}>
      <View style={[styles.station, { backgroundColor: colour }]} collapsable={false}>
        <MaterialCommunityIcons name="train" size={18} color="#fff" />
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  pin: { minWidth: 30, minHeight: 30, alignItems: 'center', justifyContent: 'center' },
  dot: { borderWidth: 2, borderColor: '#fff' },
  nameSpace: { height: 18 },
  name: { maxWidth: 160, paddingHorizontal: 4, fontSize: 12, fontWeight: '700', textShadowRadius: 4 },
  station: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
