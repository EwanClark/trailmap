import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import type { Region } from 'react-native-maps';

import type { FoundPlace } from './google';
import type { GoogleInfo } from './googleInfo';
import { clearLookups, loadLookups } from './lookup';
import { deletePhoto } from './photos';
import { ACCENTS, getColours, TYPE_COLOURS } from './theme';

export type TravelMode = 'train' | 'drive' | 'ride';

export type Place = FoundPlace & {
  typeIds: string[];
  ridden?: boolean;
  rating?: number;
  notes?: string;
  photos?: string[];
  // How you usually get there. Guessed from how far it is until you choose
  travel?: TravelMode[];
  bikes?: Bike[];
  google?: GoogleInfo;
};
export type Bike = 'mountain-bike' | 'full-suspension' | 'dirt-jumper';
// The app calls these tags, because a place can have as many as you like
export type PlaceType = { id: string; name: string; colour: string };

export type Settings = {
  welcomed: boolean;
  theme: 'device' | 'dark' | 'light';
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
  // Urban feature and Uplift came later, so they're added once to phones that already had the app
  hasNewTags: boolean;
  // Mine is the order you've dragged them into
  sortBy: 'mine' | 'home' | 'rating' | 'name';
};

// A place needs any one of the types, and at least the rating. Empty or 0 means it doesn't matter
export type Filter = { typeIds: string[]; ridden: 'any' | 'ridden' | 'not'; rating: number };

const NO_FILTER: Filter = { typeIds: [], ridden: 'any', rating: 0 };

// How much of the map to show around home at normal zoom, in degrees
export const NORMAL_ZOOM = 0.06;

const DEFAULT_SETTINGS: Settings = {
  welcomed: false,
  theme: 'device',
  accent: ACCENTS[0],
  homeStation: null,
  homeAddress: null,
  openOnMe: false,
  openOn: 'home',
  customView: null,
  zoomFactor: 1,
  showHomeButton: true,
  showArrows: true,
  hasNewTags: true,
  sortBy: 'mine',
};

// Always there, so a place can always have a type. This grey shows up in both dark and light
export const OTHER: PlaceType = { id: 'other', name: 'Other', colour: '#7d858d' };

const UPLIFT: PlaceType = { id: 'uplift', name: 'Uplift', colour: '#0ca678' };
const URBAN_FEATURE: PlaceType = { id: 'urban-feature', name: 'Urban feature', colour: '#e64980' };

const DEFAULT_TYPES: PlaceType[] = [
  { id: 'bike-park', name: 'Bike park', colour: '#d9480f' },
  { id: 'pump-track', name: 'Pump track', colour: '#1c7ed6' },
  { id: 'jumps', name: 'Jumps', colour: '#2f9e44' },
  { id: 'trails', name: 'Trails', colour: '#7048e8' },
  URBAN_FEATURE,
  { id: 'bike-shop', name: 'Bike shop', colour: '#f59f00' },
  UPLIFT,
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

function useStore() {
  const [loaded, setLoaded] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [types, setTypes] = useState(DEFAULT_TYPES);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [lastRegion, setLastRegion] = useState<Region | null>(null);
  // Not saved, so places are never missing when the app opens
  const [filter, setFilter] = useState(NO_FILTER);

  useEffect(() => {
    async function load() {
      const [savedPlaces, savedTypes, savedSettings, savedRegion] = await Promise.all(
        ['places', 'types', 'settings', 'lastRegion'].map((key) => AsyncStorage.getItem(key)),
      );
      if (savedPlaces) {
        setPlaces(JSON.parse(savedPlaces).map((p: Place) => ({ ...p, typeIds: p.typeIds?.length ? p.typeIds : [OTHER.id] })));
      }
      if (savedTypes) {
        const ownTypes = JSON.parse(savedTypes).filter((type: PlaceType) => type.id !== OTHER.id);
        const hasNewTags = savedSettings && JSON.parse(savedSettings).hasNewTags;
        const newTags = [URBAN_FEATURE, UPLIFT].filter(
          (tag) => !hasNewTags && !ownTypes.some((type: PlaceType) => type.name.toLowerCase() === tag.name.toLowerCase()),
        );
        setTypes([...ownTypes, ...newTags, OTHER]);
      }
      if (savedSettings) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(savedSettings) });
      if (savedRegion) setLastRegion(JSON.parse(savedRegion));
      await loadLookups();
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

  const filtering = filter.typeIds.length > 0 || filter.ridden !== 'any' || filter.rating > 0;
  const shownPlaces = useMemo(
    () =>
      places.filter(
        (place) =>
          (filter.typeIds.length === 0 || place.typeIds.some((id) => filter.typeIds.includes(id))) &&
          (filter.ridden === 'any' || (filter.ridden === 'ridden') === (place.ridden ?? false)) &&
          (place.rating ?? 0) >= filter.rating,
      ),
    [places, filter],
  );

  // A deleted type can't be filtered by any more
  useEffect(() => {
    setFilter((current) => ({ ...current, typeIds: current.typeIds.filter((id) => types.some((type) => type.id === id)) }));
  }, [types]);

  const deviceTheme = useColorScheme() === 'light' ? 'light' : 'dark';
  const theme = settings.theme === 'device' ? deviceTheme : settings.theme;

  // The first colour no other type has, or the least used one
  const timesUsed = (colour: string) => types.filter((type) => type.colour === colour).length;
  const newTypeColour = TYPE_COLOURS.reduce((best, colour) => (timesUsed(colour) < timesUsed(best) ? colour : best));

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

  // Back to how it was when it was first installed, which starts setup again
  function resetApp() {
    setPlaces([]);
    setTypes(DEFAULT_TYPES);
    setSettings(DEFAULT_SETTINGS);
    setFilter(NO_FILTER);
    setLastRegion(null);
    AsyncStorage.removeItem('lastRegion');
    clearLookups();
    places.forEach((place) => place.photos?.forEach(deletePhoto));
  }

  return {
    loaded,
    resetApp,
    places,
    setPlaces,
    changePlace,
    deletePlace,
    shownPlaces,
    filter,
    filtering,
    changeFilter: (changes: Partial<Filter>) => setFilter((current) => ({ ...current, ...changes })),
    clearFilter: () => setFilter(NO_FILTER),
    types,
    setTypes,
    newTypeColour,
    addType,
    settings: { ...settings, openOn: getOpenOn(settings) },
    lastRegion,
    changeSettings: (changes: Partial<Settings>) => setSettings((current) => ({ ...current, ...changes })),
    // What it really looks like, so never "device"
    theme,
    colours: getColours(theme, settings.accent),
    // The first tag picked colours the pin. Uplift says what a place has, not what it is, so anything else goes first
    typeColour: (typeIds: string[]) => {
      const mainId = typeIds.find((id) => id !== UPLIFT.id) ?? typeIds[0];
      return types.find((type) => type.id === mainId)?.colour ?? OTHER.colour;
    },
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
