import { useEffect, useState } from 'react';

import { Drive, getDrive } from './google';
import { Place, useApp } from './store';

// Kept until the app closes, so opening the same place again is instant and free
const saved = new Map<string, Drive | null>();

// The drive from your home address, or your home station if you haven't added one
export function useDrive(place: Place) {
  const { homeAddress, homeStation } = useApp().settings;
  const home = homeAddress ?? homeStation;
  const trip = home ? `${home.latitude},${home.longitude} to ${place.latitude},${place.longitude}` : null;
  const [, setLoadedTrip] = useState<string | null>(null);
  const [failedTrip, setFailedTrip] = useState<string | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (!home || !trip || saved.has(trip)) return;
    let cancelled = false;
    setFailedTrip(null);
    getDrive(home, place)
      .then((drive) => {
        saved.set(trip, drive);
        if (!cancelled) setLoadedTrip(trip);
      })
      .catch(() => {
        if (!cancelled) setFailedTrip(trip);
      });
    return () => {
      cancelled = true;
    };
  }, [trip, tries]);

  return {
    from: homeAddress ? 'home' : homeStation ? 'home station' : null,
    // Undefined until it arrives, and null if you can't drive there
    drive: trip ? saved.get(trip) : undefined,
    failed: trip !== null && failedTrip === trip,
    retry: () => setTries((count) => count + 1),
  };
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
