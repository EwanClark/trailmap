import { FoundPlace, getRoute, Route } from './google';
import { useLookup } from './lookup';
import { Place, useApp } from './store';
import { getNearbyStations } from './trainline';

export type Station = FoundPlace & { ride?: Route };

// The two nearest stations, shortest ride first. If the ride times can't be found, they're still shown without them
export function useStations(place: Place, wanted: boolean) {
  const { homeStation } = useApp().settings;
  const spot = `${place.latitude},${place.longitude}`;
  const nearest = useLookup(wanted ? `closest stations to ${spot}` : null, () => getNearbyStations(place, 2));
  const ids = nearest.result?.map((station) => station.id).join();
  const rides = useLookup(nearest.result ? `station rides from ${ids} to ${spot}` : null, () =>
    Promise.all(nearest.result!.map((station) => getRoute(station, place, 'BICYCLE'))),
  );

  let stations: Station[] | undefined;
  if (nearest.result && rides.result) stations = addRides(nearest.result, rides.result);
  else if (rides.failed) stations = nearest.result;

  // There's no train to get if you're already at the closest station. Your home station could be from
  // Google, so this goes by where it is, to within about 300 metres
  const closestIsHome =
    !!homeStation &&
    !!stations?.length &&
    Math.abs(stations[0].latitude - homeStation.latitude) < 0.003 &&
    Math.abs(stations[0].longitude - homeStation.longitude) < 0.005;
  return { stations, closestIsHome, failed: nearest.failed, retry: nearest.failed ? nearest.retry : rides.retry };
}

// Leaves out any you can't ride from
function addRides(stations: FoundPlace[], rides: (Route | null)[]) {
  return stations
    .flatMap((station, i) => {
      const ride = rides[i];
      return ride ? [{ ...station, ride }] : [];
    })
    .sort((a, b) => a.ride.minutes - b.ride.minutes);
}
