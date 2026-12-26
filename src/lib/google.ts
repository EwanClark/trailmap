const URL = 'https://places.googleapis.com/v1';
const KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY ?? '';

export type Suggestion = { id: string; name: string; address: string };
export type FoundPlace = Suggestion & { latitude: number; longitude: number };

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

// The closest few train stations, nearest first
export async function getNearbyStations({ latitude, longitude }: { latitude: number; longitude: number }): Promise<FoundPlace[]> {
  const response = await fetch(`${URL}/places:searchNearby`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': KEY,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.shortFormattedAddress,places.location',
    },
    body: JSON.stringify({
      includedTypes: ['train_station'],
      maxResultCount: 4,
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

export type Drive = { minutes: number; miles: number };
type Spot = { latitude: number; longitude: number };

// Without live traffic, which costs twice as much. Nothing comes back if you can't drive there
export async function getDrive(from: Spot, to: Spot): Promise<Drive | null> {
  const waypoint = ({ latitude, longitude }: Spot) => ({ location: { latLng: { latitude, longitude } } });
  const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': KEY,
      'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters',
    },
    body: JSON.stringify({
      origin: waypoint(from),
      destination: waypoint(to),
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_UNAWARE',
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? 'Could not get the drive');

  const route = data.routes?.[0];
  if (!route) return null;
  // The time comes as text, like "558s". Google leaves the distance out when it's 0
  return { minutes: parseInt(route.duration) / 60, miles: (route.distanceMeters ?? 0) / 1609.344 };
}
