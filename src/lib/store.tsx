import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import type { Region } from 'react-native-maps';

import type { FoundPlace } from './google';
import { deletePhoto } from './photos';
import { ACCENTS, getColours, TYPE_COLOURS } from './theme';

export type Place = FoundPlace & { typeIds: string[]; ridden?: boolean; notes?: string; photos?: string[] };
export type PlaceType = { id: string; name: string; colour: string };

export type Settings = {
  welcomed: boolean;
  theme: 'dark' | 'light';
  accent: string;
  homeStation: FoundPlace | null;
  homeAddress: FoundPlace | null;
  // Opens where you are instead of on the set place below
  openOnMe: boolean;
  openOn: 'home' | 'address' | 'custom' | 'last';
  customView: Region | null;
  // 1 is normal, 2 is twice as close
  zoomFactor: number;
  showHomeButton: boolean;
  showArrows: boolean;
};

// How much of the map to show around home at normal zoom, in degrees
export const NORMAL_ZOOM = 0.06;

const DEFAULT_SETTINGS: Settings = {
  welcomed: false,
  theme: 'dark',
  accent: ACCENTS[0],
  homeStation: null,
  homeAddress: null,
  openOnMe: false,
  openOn: 'home',
  customView: null,
  zoomFactor: 1,
  showHomeButton: true,
  showArrows: true,
};

// Always there, so a place can always have a type. This grey shows up in both dark and light
export const OTHER: PlaceType = { id: 'other', name: 'Other', colour: '#7d858d' };

const DEFAULT_TYPES: PlaceType[] = [
  { id: 'bike-park', name: 'Bike park', colour: '#d9480f' },
  { id: 'pump-track', name: 'Pump track', colour: '#1c7ed6' },
  { id: 'jumps', name: 'Jumps', colour: '#2f9e44' },
  { id: 'trails', name: 'Trails', colour: '#7048e8' },
  { id: 'bike-shop', name: 'Bike shop', colour: '#f59f00' },
  OTHER,
];

// What the map can really open on, in case the chosen one has been removed or never set
function getOpenOn({ openOn, homeStation, homeAddress, customView }: Settings): Settings['openOn'] {
  if (openOn === 'last') return 'last';
  if (openOn === 'home' && homeStation) return 'home';
  if (openOn === 'address' && homeAddress) return 'address';
  if (openOn === 'custom' && customView) return 'custom';

  if (homeStation) return 'home';
  if (homeAddress) return 'address';
  if (customView) return 'custom';
  return 'last';
}

export function confirmDelete(place: Place, onDelete: () => void) {
  Alert.alert(`Delete ${place.name}?`, 'This removes it from your map.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onDelete },
  ]);
}

function useStore() {
  const [loaded, setLoaded] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [types, setTypes] = useState(DEFAULT_TYPES);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [lastRegion, setLastRegion] = useState<Region | null>(null);

  useEffect(() => {
    async function load() {
      const [savedPlaces, savedTypes, savedSettings, savedRegion] = await Promise.all(
        ['places', 'types', 'settings', 'lastRegion'].map((key) => AsyncStorage.getItem(key)),
      );
      if (savedPlaces) {
        setPlaces(JSON.parse(savedPlaces).map((p: Place) => ({ ...p, typeIds: p.typeIds?.length ? p.typeIds : [OTHER.id] })));
      }
      if (savedTypes) setTypes([...JSON.parse(savedTypes).filter((type: PlaceType) => type.id !== OTHER.id), OTHER]);
      if (savedSettings) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(savedSettings) });
      if (savedRegion) setLastRegion(JSON.parse(savedRegion));
      setLoaded(true);
    }
    load();
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem('places', JSON.stringify(places));
  }, [loaded, places]);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem('types', JSON.stringify(types));
  }, [loaded, types]);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem('settings', JSON.stringify(settings));
  }, [loaded, settings]);

  const newTypeColour = TYPE_COLOURS[types.length % TYPE_COLOURS.length];

  function addType(name: string) {
    const newType = { id: String(Date.now()), name, colour: newTypeColour };
    setTypes((current) => [...current.filter((type) => type.id !== OTHER.id), newType, OTHER]);
    return newType.id;
  }

  function changePlace(id: string, changes: Partial<Place>) {
    setPlaces((current) => current.map((place) => (place.id === id ? { ...place, ...changes } : place)));
  }

  function deletePlace(place: Place) {
    setPlaces((current) => current.filter((p) => p.id !== place.id));
    place.photos?.forEach(deletePhoto);
  }

  return {
    loaded,
    places,
    setPlaces,
    changePlace,
    deletePlace,
    types,
    setTypes,
    newTypeColour,
    addType,
    settings: { ...settings, openOn: getOpenOn(settings) },
    lastRegion,
    changeSettings: (changes: Partial<Settings>) => setSettings((current) => ({ ...current, ...changes })),
    colours: getColours(settings.theme, settings.accent),
    typeColour: (typeIds: string[]) => types.find((type) => type.id === typeIds[0])?.colour ?? OTHER.colour,
  };
}

const StoreContext = createContext<ReturnType<typeof useStore> | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  return <StoreContext.Provider value={store}>{store.loaded && children}</StoreContext.Provider>;
}

export function useApp() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useApp must be used inside StoreProvider');
  return store;
}
