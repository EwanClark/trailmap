import type { MapStyleElement } from 'react-native-maps';

export type MapStyleName = 'colour' | 'grey' | 'dark' | 'midnight';

type Shades = { land: string; park: string; road: string; mainRoad: string; water: string; text: string; outline: string };

function makeStyle(c: Shades): MapStyleElement[] {
  return [
    { elementType: 'geometry', stylers: [{ color: c.land }] },
    { elementType: 'labels.text.fill', stylers: [{ color: c.text }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: c.outline }] },
    { featureType: 'poi', elementType: 'labels.icon', stylers: [{ saturation: -60 }] },
    { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: c.park }] },
    { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: c.park }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: c.road }] },
    { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: c.mainRoad }] },
    { featureType: 'transit.line', elementType: 'geometry', stylers: [{ color: c.mainRoad }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: c.water }] },
  ];
}

export const MAP_STYLES: Record<MapStyleName, { label: string; dark: boolean; style: MapStyleElement[] }> = {
  colour: { label: 'Colour', dark: false, style: [] },
  grey: {
    label: 'Grey',
    dark: false,
    style: makeStyle({ land: '#f2f2f0', park: '#e3e8e0', road: '#ffffff', mainRoad: '#d5d5d2', water: '#c9d3d8', text: '#5f6368', outline: '#ffffff' }),
  },
  dark: {
    label: 'Dark',
    dark: true,
    style: makeStyle({ land: '#1b1d20', park: '#1c2a20', road: '#33373c', mainRoad: '#4a4f56', water: '#0e1518', text: '#a4a9b0', outline: '#1b1d20' }),
  },
  midnight: {
    label: 'Midnight',
    dark: true,
    style: makeStyle({ land: '#1a2436', park: '#1a3436', road: '#2f3d54', mainRoad: '#4b5b78', water: '#0d1626', text: '#9fb0cc', outline: '#1a2436' }),
  },
};
