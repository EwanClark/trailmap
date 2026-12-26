import { getRoute } from './google';
import { useLookup } from './lookup';
import { Place, useApp } from './store';

// The ride from your home address, or your home station if you haven't added one
export function useRide(place: Place, wanted: boolean) {
  const { homeAddress, homeStation } = useApp().settings;
  const home = homeAddress ?? homeStation;
  const key = wanted && home ? `ride ${home.latitude},${home.longitude} to ${place.latitude},${place.longitude}` : null;
  const { result, failed, retry } = useLookup(key, () => getRoute(home!, place, 'BICYCLE'));
  // The route is null if you can't ride there
  return { route: result, failed, retry, from: homeAddress ? 'home' : homeStation ? 'home station' : null };
}
