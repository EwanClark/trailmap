type Time = { day: number; hour: number; minute: number };
// Sunday is day 0. Without a close, it never shuts
export type OpenPeriod = { open: Time; close?: Time };

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY = 24 * 60;
const WEEK = 7 * DAY;

function formatTime({ hour, minute }: Time) {
  if (hour === 0 && minute === 0) return 'midnight';
  const minutes = minute ? `:${String(minute).padStart(2, '0')}` : '';
  return `${hour % 12 || 12}${minutes}${hour < 12 ? 'am' : 'pm'}`;
}

// Minutes since the start of Sunday
const inWeek = ({ day, hour, minute }: Time) => day * DAY + hour * 60 + minute;
// How long from one time to the next, which can go past Saturday night
const minutesUntil = (from: number, to: number) => (to - from + WEEK) % WEEK;

// Woods and the like are always open, which isn't worth saying
export function usefulHours(periods: OpenPeriod[] = []) {
  return periods.every((period) => period.close) ? periods : [];
}

// The short answer, like "Open until 5pm". The full hours are further down the card
export function describeHours(periods: OpenPeriod[], date = new Date()) {
  const now = inWeek({ day: date.getDay(), hour: date.getHours(), minute: date.getMinutes() });

  const current = periods.find(({ open, close }) => minutesUntil(inWeek(open), now) < minutesUntil(inWeek(open), inWeek(close!)));
  return current ? `Open until ${formatTime(current.close!)}` : 'Closed';
}

// One day's hours, like "9am – 5pm"
function hoursOn(periods: OpenPeriod[], day: number) {
  const times = periods
    .filter((period) => period.open.day === day)
    .sort((a, b) => inWeek(a.open) - inWeek(b.open))
    .map(({ open, close }) => `${formatTime(open)} – ${formatTime(close!)}`);
  return times.join(', ') || 'Closed';
}

export const hoursToday = (periods: OpenPeriod[]) => hoursOn(periods, new Date().getDay());

export function hoursByDay(periods: OpenPeriod[]) {
  // Monday to Sunday
  return [1, 2, 3, 4, 5, 6, 0].map((day) => ({ name: DAYS[day], hours: hoursOn(periods, day) }));
}
