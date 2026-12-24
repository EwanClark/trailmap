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
