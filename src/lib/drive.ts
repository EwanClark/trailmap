import { getRoute, Spot } from './google';
import { useLookup } from './lookup';
import { Place, useApp } from './store';

// The drive from your home address, or your home station if you haven't added one
export function useDrive(place: Place, wanted: boolean) {
  const { homeAddress, homeStation } = useApp().settings;
  const home = homeAddress ?? homeStation;
  const key = wanted && home ? `drive ${home.latitude},${home.longitude} to ${place.latitude},${place.longitude}` : null;
  const { result, failed, retry } = useLookup(key, () => getRoute(home!, place, 'DRIVE'));
  // The route is null if you can't drive there
  return { route: result, failed, retry, from: homeAddress ? 'home' : homeStation ? 'home station' : null };
}

export function formatMinutes(minutes: number) {
  const total = Math.max(1, Math.round(minutes));
  const hours = Math.floor(total / 60);
  if (hours === 0) return `${total} min`;
  return total % 60 ? `${hours} hr ${total % 60} min` : `${hours} hr`;
}

export function formatMiles(miles: number) {
  const text = miles < 10 ? String(Number(miles.toFixed(1))) : String(Math.round(miles));
  return `${text} ${text === '1' ? 'mile' : 'miles'}`;
}

// Straight across the map, so there's nothing to look up. A degree is about 69 miles, and less sideways the further north you are
export function milesBetween(a: Spot, b: Spot) {
  const up = a.latitude - b.latitude;
  const across = (a.longitude - b.longitude) * Math.cos((a.latitude * Math.PI) / 180);
  return Math.hypot(up, across) * 69;
}
