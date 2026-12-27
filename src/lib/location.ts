import * as Location from 'expo-location';

import type { FoundPlace } from './google';
import { getNearbyStations } from './trainline';

export async function isLocationAllowed() {
  const { granted } = await Location.getForegroundPermissionsAsync();
  return granted;
}

export async function askForLocation() {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new Error("Trailmap isn't allowed to use your location. You can allow it in your phone's settings.");
}

export async function getPosition() {
  await askForLocation();
  try {
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return coords;
  } catch {
    throw new Error("Couldn't get your location. Check that location is turned on.");
  }
}

// Calls onMove as you move about. Returns a way to stop
export function followMe(onMove: (coords: Location.LocationObjectCoords) => void) {
  const watching = Location.watchPositionAsync(
    { accuracy: Location.Accuracy.High, distanceInterval: 10 },
    ({ coords }) => onMove(coords),
  );
  // Without a location there's just nothing to follow
  watching.catch(() => {});
  return () => {
    watching.then((watch) => watch.remove()).catch(() => {});
  };
}

export async function findMyStations(): Promise<FoundPlace[]> {
  return getNearbyStations(await getPosition());
}

export async function findMyAddress(): Promise<FoundPlace[]> {
  const { latitude, longitude, accuracy } = await getPosition();
  // Phones can give just a rough area, which would come out as someone else's house
  if (accuracy && accuracy > 100) {
    throw new Error("Your phone only gave a rough location. Allow precise location in your phone's settings, or search instead.");
  }
  const [found] = await Location.reverseGeocodeAsync({ latitude, longitude });
  if (!found) return [];

  const street = [found.streetNumber, found.street].filter(Boolean).join(' ');
  return [
    {
      id: 'my-location',
      name: street || found.name || 'Current location',
      address: [found.city, found.postalCode].filter(Boolean).join(', '),
      latitude,
      longitude,
    },
  ];
}
