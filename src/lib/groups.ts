export const HOME = 'home-address';
export const STATION = 'home-station';

type Spot = { latitude: number; longitude: number };
type Point = Spot & { id: string };

export type Group = Spot & {
  // Made from what's in it, so the same group keeps the same id at every zoom
  id: string;
  ids: string[];
  // How many pins are hidden
  count: number;
  // Home and the station keep their own pin and show the number on it. Home wins if it has both
  shownOn?: typeof HOME | typeof STATION;
  // The zooms it shows at, and the first one where it splits up
  zooms: Set<number>;
  splitsAt: number;
};

// Past this, pins are never grouped, however close they are
export const MAX_ZOOM = 17;
export const ZOOM_STEP = 0.25;

// How wide each pin is drawn
const HOME_SIZE = 30;
const NUMBER_SIZE = 31;
const DOT_SIZE = 23;
// The little number on home or the station: how far right and down it is, and how wide
const BADGE_OFFSET = 16;
const BADGE_SIZE = 18;
// Joining just before they touch looks tidier
const GAP = 2;

// Pins get a bit smaller as you zoom out. The zoom moves in small steps, so each one is under a pixel and looks smooth
export function pinScale(zoom: number) {
  const closeness = Math.min(1, Math.max(0, (zoom - 11) / 3.5));
  return 0.8 + 0.2 * closeness;
}

// Where a spot is on Google's map when the whole world is 256 pixels wide
function toPixels({ latitude, longitude }: Spot) {
  const sin = Math.sin((latitude * Math.PI) / 180);
  return {
    x: ((longitude + 180) / 360) * 256,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * 256,
  };
}

// How far apart two spots look on the screen
export function pixelsApart(a: Spot, b: Spot, zoom: number) {
  const from = toPixels(a);
  const to = toPixels(b);
  return Math.hypot(from.x - to.x, from.y - to.y) * 2 ** zoom;
}

function middleOf(points: Point[]): Spot {
  return {
    latitude: points.reduce((sum, point) => sum + point.latitude, 0) / points.length,
    longitude: points.reduce((sum, point) => sum + point.longitude, 0) / points.length,
  };
}

// One pin on the screen, standing in for one or more points
function makePin(points: Point[]) {
  const main = points.find((point) => point.id === HOME) ?? points.find((point) => point.id === STATION);
  const size = main ? HOME_SIZE : points.length > 1 ? NUMBER_SIZE : DOT_SIZE;
  return { points, main, size, ...toPixels(main ?? middleOf(points)) };
}

type Pin = ReturnType<typeof makePin>;

function isTouching(a: Pin, b: Pin, zoom: number) {
  // How far apart they are, measured against pins at full size
  const pixels = 2 ** zoom / pinScale(zoom);
  const across = (b.x - a.x) * pixels;
  const down = (b.y - a.y) * pixels;
  if (Math.hypot(across, down) < (a.size + b.size) / 2 + GAP) return true;

  const hitsBadge = (pin: Pin, other: Pin, right: number, below: number) =>
    pin.main !== undefined &&
    pin.points.length > 1 &&
    Math.hypot(right - BADGE_OFFSET, below - BADGE_OFFSET) < (BADGE_SIZE + other.size) / 2;
  return hitsBadge(a, b, across, down) || hitsBadge(b, a, -across, -down);
}

// Joins any pins that would touch at this zoom
function joinTouching(pins: Pin[], zoom: number) {
  const joined = [...pins];
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < joined.length; i++) {
      for (let j = i + 1; j < joined.length; j++) {
        if (!isTouching(joined[i], joined[j], zoom)) continue;
        joined[i] = makePin([...joined[i].points, ...joined[j].points]);
        joined.splice(j, 1);
        j = i;
        changed = true;
      }
    }
  }
  return joined;
}

// Works out which pins would be on top of each other at each zoom, starting close up and zooming out
export function groupPins(points: Point[]) {
  const groups = new Map<string, Group>();
  // For each zoom, the pins that aren't in a group
  const single = new Map([[MAX_ZOOM, new Set(points.map((point) => point.id))]]);
  let pins = points.map((point) => makePin([point]));

  for (let zoom = MAX_ZOOM - ZOOM_STEP; zoom >= 0; zoom -= ZOOM_STEP) {
    pins = joinTouching(pins, zoom);
    single.set(zoom, new Set(pins.filter((pin) => pin.points.length === 1).map((pin) => pin.points[0].id)));

    for (const { points: inside, main } of pins) {
      if (inside.length === 1) continue;
      const ids = inside.map((point) => point.id).sort();
      const id = ids.join();
      let group = groups.get(id);
      if (!group) {
        group = {
          id,
          ids,
          ...middleOf(inside),
          count: main ? ids.length - 1 : ids.length,
          shownOn: main && (main.id === HOME ? HOME : STATION),
          zooms: new Set(),
          splitsAt: zoom + ZOOM_STEP,
        };
        groups.set(id, group);
      }
      group.zooms.add(zoom);
    }
  }

  return { groups: [...groups.values()], single };
}
