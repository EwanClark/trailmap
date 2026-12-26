import type { OpenPeriod } from './hours';

const URL = 'https://places.googleapis.com/v1';
const KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY ?? '';

export type Suggestion = { id: string; name: string; address: string };
export type Spot = { latitude: number; longitude: number };
export type FoundPlace = Suggestion & Spot;

export async function getSuggestions(text: string, onlyStations = false): Promise<Suggestion[]> {
  const response = await fetch(`${URL}/places:autocomplete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY },
    body: JSON.stringify({
      input: text,
      regionCode: 'GB',
      ...(onlyStations && { includedPrimaryTypes: ['train_station', 'transit_station'] }),
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? 'Search failed');

  return (data.suggestions ?? [])
    .filter((suggestion: any) => suggestion.placePrediction)
    // Google lists many train stations mainly as "transit", which also covers bus stops
    .filter(({ placePrediction }: any) => !onlyStations || placePrediction.types.includes('train_station'))
    .map(({ placePrediction }: any) => ({
      id: placePrediction.placeId,
      name: placePrediction.structuredFormat.mainText.text,
      address: placePrediction.structuredFormat.secondaryText?.text ?? '',
    }));
}

// Suggestions don't include the location, so it's looked up once one is picked
export async function getPlace(suggestion: Suggestion): Promise<FoundPlace> {
  const response = await fetch(`${URL}/places/${suggestion.id}`, {
    headers: { 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': 'location' },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? 'Could not get that place');

  return { ...suggestion, latitude: data.location.latitude, longitude: data.location.longitude };
}

// Pins you dropped yourself aren't
export const isOnGoogle = ({ id }: { id: string }) => !id.startsWith('pin-');

export type PlaceInfo = { hours: OpenPeriod[]; parking: boolean; description?: string; website?: string };

// Google doesn't have all of this for every place. The photos are just their names, best first
export async function getPlaceInfo(id: string): Promise<PlaceInfo & { photos: string[] }> {
  const fields = 'regularOpeningHours.periods,photos.name,parkingOptions,editorialSummary,websiteUri';
  const response = await fetch(`${URL}/places/${id}`, {
    headers: { 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': fields },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? 'Could not get that place');

  return {
    hours: data.regularOpeningHours?.periods ?? [],
    // It lists each kind of parking as true or false
    parking: Object.values(data.parkingOptions ?? {}).includes(true),
    description: data.editorialSummary?.text,
    website: data.websiteUri,
    photos: (data.photos ?? []).map((photo: any) => photo.name),
  };
}

export function googlePhotoUrl(name: string) {
  return `${URL}/${name}/media?maxWidthPx=1600&key=${KEY}`;
}

// The closest few train stations, nearest first
export async function getNearbyStations({ latitude, longitude }: Spot, count = 4): Promise<FoundPlace[]> {
  const response = await fetch(`${URL}/places:searchNearby`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': KEY,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.shortFormattedAddress,places.location',
    },
    body: JSON.stringify({
      includedTypes: ['train_station'],
      maxResultCount: count,
      rankPreference: 'DISTANCE',
      regionCode: 'GB',
      // 50 km is the furthest Google allows
      locationRestriction: { circle: { center: { latitude, longitude }, radius: 50000 } },
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? 'Search failed');

  return (data.places ?? []).map((place: any) => ({
    id: place.id,
    name: place.displayName.text,
    address: place.shortFormattedAddress ?? '',
    latitude: place.location.latitude,
    longitude: place.location.longitude,
  }));
}

export type Route = { minutes: number; miles: number };

// Doesn't count live traffic, which costs twice as much. Nothing comes back if there's no way there
export async function getRoute(from: Spot, to: Spot, travelMode: 'DRIVE' | 'BICYCLE'): Promise<Route | null> {
  const waypoint = ({ latitude, longitude }: Spot) => ({ location: { latLng: { latitude, longitude } } });
  const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': KEY,
      'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters',
    },
    body: JSON.stringify({ origin: waypoint(from), destination: waypoint(to), travelMode }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? 'Could not get the route');

  const route = data.routes?.[0];
  if (!route) return null;
  // The time comes as text, like "558s". Google leaves the distance out when it's 0
  return { minutes: parseInt(route.duration) / 60, miles: (route.distanceMeters ?? 0) / 1609.344 };
}
