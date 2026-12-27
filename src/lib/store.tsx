import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import type { Region } from 'react-native-maps';

import { DamagedData } from '../components/DamagedData';
import type { AppData } from './backup';
import type { FoundPlace } from './google';
import type { GoogleInfo } from './googleInfo';
import { clearLookups, loadLookups } from './lookup';
import { deletePhoto } from './photos';
import { ACCENTS, getColours, TYPE_COLOURS } from './theme';

export type TravelMode = 'train' | 'drive' | 'ride';

// The photo's width divided by its height, and how far along it is, from 0 to 1
export type PhotoSpot = { shape: number; at: number };

export type Place = FoundPlace & {
  typeIds: string[];
  ridden?: boolean;
  rating?: number;
  notes?: string;
  photos?: string[];
  // The one behind the top of the card. It's the first one until you choose
  mainPhoto?: string;
  // Which part of a photo shows there, by its file name. It's the middle until you choose
  photoSpots?: Record<string, PhotoSpot>;
  // How you usually get there. Guessed from how far it is until you choose
  travel?: TravelMode[];
  google?: GoogleInfo;
};
// Somewhere you've opened from the search. Everything about it is kept here until it's added,
// then it's only here so it still shows in your recent searches
export type Recent = Place & { added?: boolean };
// The app calls these tags, because a place can have as many as you like
export type PlaceType = { id: string; name: string; colour: string };

export type Settings = {
  welcomed: boolean;
  theme: 'device' | 'dark' | 'light';
  accent: string;
  homeStation: FoundPlace | null;
  homeAddress: FoundPlace | null;
  // Only for Trainline, so it shows the right price
  age: number | null;
  // Whether the time you set is for every place, or each one has its own
  leavingFor: 'all' | 'each';
  // Opens where you are instead of on the set place below
  openOnMe: boolean;
  openOn: 'home' | 'address' | 'custom' | 'last';
  customView: Region | null;
  // 1 is normal, 2 is twice as close
  zoomFactor: number;
  showAllButton: boolean;
  showLocationButton: boolean;
  showHomeButton: boolean;
  showAddButton: boolean;
  showArrows: boolean;
  // Empty until it has played once, then it's off unless you turn it on
  openingAnimation: boolean | null;
  // Mine is the order you've dragged them into
  sortBy: 'mine' | 'home' | 'rating' | 'name';
};

// A place needs any one of the types, and at least the rating. Empty or 0 means it doesn't matter
export type Filter = { typeIds: string[]; ridden: 'any' | 'ridden' | 'not'; rating: number };

const NO_FILTER: Filter = { typeIds: [], ridden: 'any', rating: 0 };

const MOST_RECENTS = 10;

// How much of the map to show around home at normal zoom, in degrees
export const NORMAL_ZOOM = 0.06;

const DEFAULT_SETTINGS: Settings = {
  welcomed: false,
  theme: 'device',
  accent: ACCENTS[0],
  homeStation: null,
  homeAddress: null,
  age: null,
  leavingFor: 'all',
  openOnMe: false,
  openOn: 'home',
  customView: null,
  zoomFactor: 1,
  showAllButton: true,
  showLocationButton: true,
  showHomeButton: true,
  showAddButton: true,
  showArrows: true,
  openingAnimation: null,
  sortBy: 'mine',
};

// Always there, so a place can always have a type. This grey shows up in both dark and light
export const OTHER: PlaceType = { id: 'other', name: 'Other', colour: '#7d858d' };

const DEFAULT_TYPES: PlaceType[] = [
  { id: 'bike-park', name: 'Bike park', colour: '#c92a2a' },
  { id: 'uplift', name: 'Uplift', colour: '#0ca678' },
  { id: 'trails', name: 'Trails', colour: '#7048e8' },
  { id: 'jumps', name: 'Jumps', colour: '#2f9e44' },
  { id: 'pump-track', name: 'Pump track', colour: '#1c7ed6' },
  { id: 'skate-park', name: 'Skate park', colour: '#f59f00' },
  { id: 'dj-recommended', name: 'DJ recommended', colour: '#8d6e63' },
  { id: 'urban-feature', name: 'Urban feature', colour: '#e64980' },
  { id: 'bike-shop', name: 'Bike shop', colour: '#f76707' },
  { id: 'entrance', name: 'Entrance', colour: '#82c91e' },
  { id: 'exit', name: 'Exit', colour: '#ae3ec9' },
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
  const [damaged, setDamaged] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [recents, setRecents] = useState<Recent[]>([]);
  const [types, setTypes] = useState(DEFAULT_TYPES);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [lastRegion, setLastRegion] = useState<Region | null>(null);
  // Not saved, so places are never missing when the app opens
  const [filter, setFilter] = useState(NO_FILTER);
  // When you're planning to go, by place. The time is kept while Now is on, so you can switch back to it
  const [leaving, setLeaving] = useState<Record<string, { time: Date | null; now: boolean }>>({});

  useEffect(() => {
    async function load() {
      let anyDamaged = false;
      // Each one is read on its own, so if one is damaged the others are still fine
      async function read(key: string, use: (value: any) => void) {
        try {
          const text = await AsyncStorage.getItem(key);
          if (text) use(JSON.parse(text));
        } catch {
          anyDamaged = true;
        }
      }
      await Promise.all([
        read('places', setPlaces),
        read('types', setTypes),
        read('settings', (saved) => setSettings({ ...DEFAULT_SETTINGS, ...saved })),
        read('lastRegion', setLastRegion),
        read('recents', setRecents),
        loadLookups(),
      ]);
      // Nothing is saved until it's loaded, so the damaged data stays as it is until you choose to reset it
      if (anyDamaged) setDamaged(true);
      else setLoaded(true);
    }
    load();
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem('places', JSON.stringify(places));
  }, [loaded, places]);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem('recents', JSON.stringify(recents));
  }, [loaded, recents]);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem('types', JSON.stringify(types));
  }, [loaded, types]);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem('settings', JSON.stringify(settings));
  }, [loaded, settings]);

  const filtering = filter.typeIds.length > 0 || filter.ridden !== 'any' || filter.rating > 0;
  // Grouping the pins on the map again is slow, so what you tapped changes first and the map catches up
  const latestPlaces = useDeferredValue(places);
  const latestFilter = useDeferredValue(filter);
  const shownPlaces = useMemo(() => {
    const { typeIds, ridden, rating } = latestFilter;
    return latestPlaces.filter(
      (place) =>
        (typeIds.length === 0 || place.typeIds.some((id) => typeIds.includes(id))) &&
        (ridden === 'any' || (ridden === 'ridden') === (place.ridden ?? false)) &&
        (place.rating ?? 0) >= rating,
    );
  }, [latestPlaces, latestFilter]);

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
    setTypes((current) => [newType, ...current]);
    return newType.id;
  }

  // Works for places you're only looking at too. A function gets the latest version of the place
  function changePlace(id: string, changes: Partial<Place> | ((place: Place) => Partial<Place>)) {
    const change = <T extends Place>(place: T): T =>
      place.id === id ? { ...place, ...(typeof changes === 'function' ? changes(place) : changes) } : place;
    setPlaces((current) => current.map(change));
    setRecents((current) => current.map((recent) => (recent.added ? recent : change(recent))));
  }

  // Goes to the top of your recent searches. Any that drop off the end take their photos with them
  function openRecent({ id, name, address, latitude, longitude }: FoundPlace) {
    const added = places.some((place) => place.id === id);
    const recent = recents.find((place) => place.id === id) ?? { id, name, address, latitude, longitude, typeIds: [], added };
    const latest = [recent, ...recents.filter((place) => place.id !== id)];
    setRecents(latest.slice(0, MOST_RECENTS));
    latest.slice(MOST_RECENTS).forEach((place) => place.photos?.forEach(deletePhoto));
  }

  function clearRecents() {
    setRecents([]);
    recents.forEach((place) => place.photos?.forEach(deletePhoto));
  }

  // Its photos belong to the place from now on
  function addPlace({ added, ...place }: Recent) {
    const typeIds = place.typeIds.filter((id) => types.some((type) => type.id === id));
    setPlaces((current) => [...current, { ...place, typeIds }]);
    setRecents((current) => current.map((p) => (p.id === place.id ? { ...p, photos: [], google: undefined, added: true } : p)));
    // Otherwise the new place could be hidden as soon as it's added
    setFilter(NO_FILTER);
  }

  function deletePlace(place: Place) {
    setPlaces((current) => current.filter((p) => p.id !== place.id));
    setRecents((current) => current.filter((p) => p.id !== place.id));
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
    clearRecents();
    setLeaving({});
    places.forEach((place) => place.photos?.forEach(deletePhoto));
  }

  // Swaps everything for what's in an imported file. Its photos are already on the phone by now
  function replaceEverything(data: AppData) {
    const kept = new Set(data.places.flatMap((place) => place.photos ?? []));
    setPlaces(data.places);
    setTypes(data.types);
    setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
    setFilter(NO_FILTER);
    setRecents([]);
    [...places, ...recents].forEach((place) => place.photos?.filter((name) => !kept.has(name)).forEach(deletePhoto));
  }

  // Carries on with everything that could be read, which then saves over the damaged part
  async function resetDamaged() {
    await AsyncStorage.removeItem('lastRegion').catch(() => {});
    setDamaged(false);
    setLoaded(true);
  }

  return {
    loaded,
    damaged,
    resetDamaged,
    resetApp,
    replaceEverything,
    places,
    setPlaces,
    changePlace,
    addPlace,
    deletePlace,
    recents,
    openRecent,
    clearRecents,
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
    leaving,
    setLeaving,
    changeSettings: (changes: Partial<Settings>) => setSettings((current) => ({ ...current, ...changes })),
    // What it really looks like, so never "device"
    theme,
    colours: getColours(theme, settings.accent),
    // The first tag picked colours the pin
    typeColour: (typeIds: string[]) => types.find((type) => type.id === typeIds[0])?.colour ?? OTHER.colour,
  };
}

const StoreContext = createContext<ReturnType<typeof useStore> | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  if (store.damaged) return <DamagedData onReset={store.resetDamaged} />;
  return <StoreContext.Provider value={store}>{store.loaded && children}</StoreContext.Provider>;
}

export function useApp() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useApp must be used inside StoreProvider');
  return store;
}
