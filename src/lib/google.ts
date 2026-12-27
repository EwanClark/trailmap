import type { OpenPeriod } from './hours';

// Our own server, which asks Google. The code for it is in the server folder
const SERVER = 'https://trailmap-server.vercel.app/api/google';

export type Suggestion = { id: string; name: string; address: string };
export type Spot = { latitude: number; longitude: number };
export type FoundPlace = Suggestion & Spot;

// The server goes to sleep when it's not used, and takes a second to wake up. This doesn't ask Google anything
export function wakeServer() {
  fetch(SERVER).catch(() => {});
}

async function askGoogle(question: object) {
  const response = await fetch(SERVER, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(question),
  });
  // Vercel's speed limit doesn't answer in the usual format
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message ?? 'Search failed. Try again in a minute.');
  return data;
}

export async function getSuggestions(text: string, onlyStations = false): Promise<Suggestion[]> {
  const data = await askGoogle({ ask: 'search', text, onlyStations });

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

// One half of some coordinates, like 53.15342 or 53°09'12.3"N
const DEGREES = String.raw`(-?\d+(?:\.\d+)?)\s*°?\s*(?:(\d+(?:\.\d+)?)['′’]\s*)?(?:(\d+(?:\.\d+)?)["″”]\s*)?([NSEW])?`;
const COORDINATES = new RegExp(String.raw`^\(?${DEGREES}[\s,]+${DEGREES}\)?$`, 'i');

// Reads coordinates the ways Google Maps writes them
export function readCoordinates(text: string): FoundPlace | null {
  const match = text.trim().match(COORDINATES);
  // Two plain numbers could be anything
  if (!match || (text.match(/[.°]/g) ?? []).length < 2) return null;
  const toNumber = ([degrees, minutes = '0', seconds = '0', letter = '']: string[]) => {
    const size = Number(degrees) + Number(minutes) / 60 + Number(seconds) / 3600;
    // 5 decimal places is about a metre
    return Number((/[SW]/i.test(letter) ? -size : size).toFixed(5));
  };
  const latitude = toNumber(match.slice(1, 5));
  const longitude = toNumber(match.slice(5, 9));
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return { id: `pin-${latitude},${longitude}`, name: `${latitude}, ${longitude}`, address: 'Add a place here', latitude, longitude };
}

// Suggestions don't include the location, so it's looked up once one is picked
export async function getPlace(suggestion: Suggestion): Promise<FoundPlace> {
  const data = await askGoogle({ ask: 'location', id: suggestion.id });

  return { ...suggestion, latitude: data.location.latitude, longitude: data.location.longitude };
}

// Pins you dropped yourself aren't
export const isOnGoogle = ({ id }: { id: string }) => !id.startsWith('pin-');

export type PlaceInfo = { hours: OpenPeriod[]; parking: boolean; description?: string; website?: string };

// Google doesn't have all of this for every place. The photos are just their names, best first
export async function getPlaceInfo(id: string): Promise<PlaceInfo & { photos: string[] }> {
  const data = await askGoogle({ ask: 'info', id });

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
  return `${SERVER}?photo=${encodeURIComponent(name)}`;
}

// The closest few train stations, nearest first
export async function getNearbyStations({ latitude, longitude }: Spot, count = 4): Promise<FoundPlace[]> {
  const data = await askGoogle({ ask: 'stations', near: { latitude, longitude }, count });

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
  const spot = ({ latitude, longitude }: Spot) => ({ latitude, longitude });
  const data = await askGoogle({ ask: 'route', from: spot(from), to: spot(to), travelMode });

  const route = data.routes?.[0];
  if (!route) return null;
  // The time comes as text, like "558s". Google leaves the distance out when it's 0
  return { minutes: parseInt(route.duration) / 60, miles: (route.distanceMeters ?? 0) / 1609.344 };
}
