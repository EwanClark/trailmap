import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

export type Wind = { wind: number; gusts: number; windFrom: number };

export type Day = Wind & {
  name: string;
  // Such as "26 Dec"
  date: string;
  ground: string;
  windiness: string;
  high: number;
  low: number;
  // One for each shower, such as "Light rain 3pm to 6pm". Drops go from 0 to 5
  rain: { text: string; drops: number }[];
};

export type Weather = Wind & {
  ground: string;
  // Why the ground is like that and any rain now or later today, such as "4 mm in 3 days, rain from 4pm"
  reason: string;
  windiness: string;
  // When it last rained, or since when if it's raining now
  lastRain: string;
  lastRainDrops: number;
  // Today and the next few
  days: Day[];
  // Oldest first, so it runs down into today
  previousDays: Day[];
};

const PAST_DAYS = 7;
const DAYS_AHEAD = 3;
// Goes back further than it shows, to know how wet the ground already was
const DAYS_BACK = 14;
const KEEP_FOR = 15 * 60 * 1000;
const TOO_OLD = 2 * 60 * 60 * 1000;

// Kept for a bit, so opening the same place again is instant
const saved = new Map<string, { weather: Weather; time: number }>();

const add = (total: number, amount: number) => total + amount;

// A rough guess at how wet the ground is each hour, in mm of water still in it.
// Each hour some rain goes in, some drains away, and some dries off depending on the sun, wind and temperature.
// The drying is for open grass, so it's halved because most trails are shaded by trees
function groundWater(rain: number[], drying: number[]) {
  const staysAfterAnHour = 0.7 ** (1 / 24);
  let water = 0;
  return rain.map((mm, hour) => (water = Math.max(0, water * staysAfterAnHour + mm - drying[hour] / 2)));
}

function describeGround(water: number) {
  if (water < 0.5) return 'Dry';
  if (water < 2) return 'Mostly dry';
  if (water < 6) return 'Damp';
  if (water < 12) return 'Wet';
  return 'Very wet';
}

function describeRain(rain: number[], ground: string) {
  const threeDays = rain.slice(-72).reduce(add, 0);
  const week = rain.reduce(add, 0);
  if (week < 0.1) return ground === 'Dry' ? 'no rain in 7 days' : 'rained over a week ago';
  // If most of it fell before that, the older rain is why it's still wet
  return threeDays < week / 2 ? `${formatRain(week)} mm in 7 days` : `${formatRain(threeDays)} mm in 3 days`;
}

// In mph. 50 is where the Met Office calls it a gale
function describeWind(gusts: number) {
  if (gusts < 10) return 'Calm';
  if (gusts < 18) return 'Light wind';
  if (gusts < 25) return 'Breezy';
  if (gusts < 35) return 'Windy';
  if (gusts < 50) return 'Very windy';
  return 'Gale force';
}

function formatRain(mm: number) {
  return mm > 0 && mm < 10 ? String(Number(mm.toFixed(1))) : String(Math.round(mm));
}

const ARROWS = [
  'arrow-down',
  'arrow-bottom-left',
  'arrow-left',
  'arrow-top-left',
  'arrow-up',
  'arrow-top-right',
  'arrow-right',
  'arrow-bottom-right',
] as const;

// Points the way the wind is blowing, so wind from the north points down
export function windArrow(windFrom: number) {
  return ARROWS[Math.round(windFrom / 45) % 8];
}

// The first and last rainy hour, as places in the list of hours
type Shower = { first: number; last: number };

// Groups the rainy hours together. One dry hour doesn't split them, and a bit of drizzle doesn't count
function findShowers(rain: number[]) {
  const showers: Shower[] = [];
  rain.forEach((mm, hour) => {
    if (mm < 0.1) return;
    const shower = showers[showers.length - 1];
    if (shower && hour - shower.last <= 2) shower.last = hour;
    else showers.push({ first: hour, last: hour });
  });
  return showers.filter(({ first, last }) => rain.slice(first, last + 1).reduce(add, 0) >= 0.5);
}

// From the most rain in any one hour, in mm
function countDrops(heaviest: number) {
  if (heaviest < 0.5) return 1;
  if (heaviest < 2) return 2;
  if (heaviest < 4) return 3;
  return 5;
}

export function describeDrops(drops: number) {
  if (drops === 1) return 'Light rain';
  if (drops === 2) return 'Moderate rain';
  if (drops === 3) return 'Heavy rain';
  return 'Downpour';
}

const dateOf = (time: string) => time.slice(0, 10);
const hourOf = (time: string) => Number(time.slice(11, 13));

function formatHour(hour: number) {
  if (hour % 24 === 0) return 'midnight';
  return `${hour % 12 || 12}${hour < 12 ? 'am' : 'pm'}`;
}

// Turns what Open-Meteo sends into the answers the card shows
export function readWeather({ current, hourly, daily }: any): Weather {
  const now: string = current.time;
  const times: string[] = hourly.time;
  const rain: number[] = hourly.precipitation;
  const water = groundWater(rain, hourly.et0_fao_evapotranspiration);
  // The hours include the forecast, so this is where the past stops
  const hoursSoFar = times.filter((time) => time <= now).length;
  const ground = describeGround(water[hoursSoFar - 1]);
  const windNow = { wind: current.wind_speed_10m, gusts: current.wind_gusts_10m, windFrom: current.wind_direction_10m };
  // What fell in the last few minutes, as if it kept going for an hour
  const rainNow = current.precipitation * (3600 / current.interval);

  // Each hour's rain fell in the hour before its time
  const startOf = (hour: number) => times[Math.max(0, hour - 1)];
  const isOn = (date: string, hour: number) => dateOf(startOf(hour)) === date;

  const firstDay: string = daily.time[DAYS_BACK - PAST_DAYS];
  const isRecent = (shower: Shower) => dateOf(startOf(shower.last)) >= firstDay;
  const showers = findShowers(rain).filter(isRecent);

  function dayName(date: string) {
    const daysFromToday = daily.time.indexOf(date) - DAYS_BACK;
    if (daysFromToday === 0) return 'Today';
    if (daysFromToday === 1) return 'Tomorrow';
    if (daysFromToday === -1) return 'Yesterday';
    // It would have the same name as today
    if (daysFromToday === -7) return 'A week ago';
    // Midday, so it's the same day in any time zone
    return new Date(`${date}T12:00`).toLocaleDateString('en-GB', { weekday: 'long' });
  }

  function describeLastRain() {
    if (rainNow > 0) {
      const shower = showers.find(({ first, last }) => first <= hoursSoFar && last >= hoursSoFar - 1);
      const lastRainDrops = countDrops(rainNow);
      if (!shower) return { lastRain: 'Raining now', lastRainDrops };
      // Only says the day if it isn't today
      const describeTime = (day: string, hour: number) =>
        `${day === dateOf(now) ? '' : `${dayName(day).replace(/^(Yesterday|Tomorrow|A week)/, (word) => word.toLowerCase())} `}${formatHour(hour)}`;
      const start = startOf(shower.first);
      const from = describeTime(dateOf(start), hourOf(start));
      const to = describeTime(dateOf(startOf(shower.last)), hourOf(times[shower.last]));
      // It can carry on after the forecast said it would stop
      const until = times[shower.last] > now ? ` until ${to}` : '';
      return { lastRain: `Raining now, since ${from}${until}`, lastRainDrops };
    }
    // In a dry spell in the middle of some rain, this is what has fallen so far
    const last = findShowers(rain.slice(0, hoursSoFar)).filter(isRecent).pop();
    if (last) {
      const startDate = dateOf(startOf(last.first));
      const endDate = dateOf(startOf(last.last));
      const from = formatHour(hourOf(startOf(last.first)));
      const to = formatHour(hourOf(times[last.last]));
      const endDay = dayName(endDate).replace(/^(Today|Yesterday|A week)/, (word) => word.toLowerCase());
      let when = `${dayName(startDate)} ${from} to ${endDay} ${to}`;
      if (startDate === endDate) when = `${dayName(startDate)}, ${from === to ? 'all day' : `${from} to ${to}`}`;
      return { lastRain: when, lastRainDrops: countDrops(Math.max(...rain.slice(last.first, last.last + 1))) };
    }
    const drizzled = rain.slice(times.indexOf(`${firstDay}T00:00`), hoursSoFar).reduce(add, 0) >= 0.2;
    return { lastRain: drizzled ? `Only drizzle in ${PAST_DAYS} days` : `None in ${PAST_DAYS} days`, lastRainDrops: 0 };
  }

  function rainOnDay(date: string) {
    const dayRain = rain.filter((_, hour) => isOn(date, hour));
    const lines = showers
      .filter((shower) => dateOf(startOf(shower.first)) <= date && dateOf(startOf(shower.last)) >= date)
      .map(({ first, last }) => {
        const start = isOn(date, first) ? hourOf(startOf(first)) : 0;
        const goesPastMidnight = dateOf(times[last]) > date || last === times.length - 1;
        const end = goesPastMidnight ? 24 : hourOf(times[last]);
        const amounts = rain.filter((_, hour) => hour >= first && hour <= last && isOn(date, hour));
        const drops = countDrops(Math.max(...amounts));
        const onAndOff = amounts.some((mm) => mm < 0.1) ? ' on and off' : '';
        const when = start === 0 && end === 24 ? 'all day' : `${formatHour(start)} to ${formatHour(end)}`;
        return { text: `${describeDrops(drops)}${onAndOff} ${when}`, drops };
      });
    if (lines.length > 0) return lines;
    const drizzle = dayRain.reduce(add, 0) >= 0.2 || (date === dateOf(now) && rainNow > 0);
    return [{ text: drizzle ? 'A little drizzle' : 'No rain', drops: 0 }];
  }

  function describeRainToday() {
    if (rainNow > 0) return `, ${describeDrops(countDrops(rainNow)).toLowerCase()} now`;
    const next = rain.findIndex(
      (mm, hour) =>
        mm >= 0.1 && startOf(hour) > now && showers.some((shower) => hour >= shower.first && hour <= shower.last),
    );
    return next > 0 && isOn(dateOf(now), next) ? `, rain from ${formatHour(hourOf(startOf(next)))}` : '';
  }

  const days: Day[] = daily.time.map((date: string, i: number) => {
    const isToday = i === DAYS_BACK;
    // From 9am to 5pm, when people are out riding. Today only counts what's left of it,
    // and past days go on to midnight, so evening rain shows in the ground too
    const lastHour = i < DAYS_BACK ? 23 : 17;
    const hours = times.flatMap((time, hour) =>
      dateOf(time) === date && (!isToday || time > now) && hourOf(time) >= 9 && hourOf(time) <= lastHour ? [hour] : [],
    );
    const winds = hours.map((hour) => ({
      wind: hourly.wind_speed_10m[hour],
      gusts: hourly.wind_gusts_10m[hour],
      windFrom: hourly.wind_direction_10m[hour],
    }));
    if (isToday) winds.push(windNow);
    const strongest = winds.reduce((a, b) => (b.gusts > a.gusts ? b : a));

    return {
      name: dayName(date),
      date: new Date(`${date}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      // The wettest it gets, but today is just how it is now
      ground: isToday ? ground : describeGround(Math.max(...hours.map((hour) => water[hour]))),
      windiness: describeWind(strongest.gusts),
      ...strongest,
      high: daily.temperature_2m_max[i],
      low: daily.temperature_2m_min[i],
      rain: rainOnDay(date),
    };
  });

  return {
    ground,
    reason: describeRain(rain.slice(times.indexOf(`${firstDay}T00:00`), hoursSoFar), ground) + describeRainToday(),
    windiness: describeWind(windNow.gusts),
    ...windNow,
    ...describeLastRain(),
    days: days.slice(DAYS_BACK),
    previousDays: days.slice(DAYS_BACK - PAST_DAYS, DAYS_BACK),
  };
}

async function getWeather(latitude: string, longitude: string) {
  const response = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
      '&current=precipitation,wind_speed_10m,wind_gusts_10m,wind_direction_10m' +
      '&hourly=precipitation,et0_fao_evapotranspiration,wind_speed_10m,wind_gusts_10m,wind_direction_10m' +
      '&daily=temperature_2m_max,temperature_2m_min' +
      `&past_days=${DAYS_BACK}&forecast_days=${DAYS_AHEAD + 1}&wind_speed_unit=mph&timezone=auto`,
  );
  if (!response.ok) throw new Error('Weather failed');
  return readWeather(await response.json());
}

export function useWeather(place: { latitude: number; longitude: number }) {
  // React Compiler can't tell when "saved" changes, so it would keep showing the old weather
  'use no memo';
  // To about a kilometre, which is plenty for weather and doesn't give away the exact spot
  const latitude = place.latitude.toFixed(2);
  const longitude = place.longitude.toFixed(2);
  const spot = `${latitude},${longitude}`;
  const [, setLoadedAt] = useState(0);
  const [failedSpot, setFailedSpot] = useState<string | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    const old = saved.get(spot);
    if (old && Date.now() - old.time < KEEP_FOR) return;
    let cancelled = false;
    setFailedSpot(null);
    getWeather(latitude, longitude)
      .then((weather) => {
        saved.set(spot, { weather, time: Date.now() });
        if (!cancelled) setLoadedAt(Date.now());
      })
      .catch(() => {
        if (!cancelled) setFailedSpot(spot);
      });
    return () => {
      cancelled = true;
    };
  }, [spot, tries]);

  // Checks again when you come back to the app
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') setTries((count) => count + 1);
    });
    return () => listener.remove();
  }, []);

  const latest = saved.get(spot);

  return {
    // Shows the last one it got while it checks for a newer one
    weather: latest && Date.now() - latest.time < TOO_OLD ? latest.weather : undefined,
    failed: failedSpot === spot,
    retry: () => setTries((count) => count + 1),
  };
}
