import { useApp } from './store';

// When you're leaving for a place. In settings, you choose if it's the same for every place or each has its own
export function useLeaving(placeId: string) {
  // React Compiler would only check the time once
  'use no memo';
  const { settings, leaving, setLeaving } = useApp();
  const key = settings.leavingFor === 'all' ? 'all' : placeId;
  const { time, now } = leaving[key] ?? { time: null, now: true };
  // Once it's gone by, it's not a plan any more
  const savedTime = time && time > new Date() ? time : null;

  return {
    // Null for now
    leaving: now ? null : savedTime,
    // The time you've set, even while Now is on
    savedTime,
    changeLeaving: (time: Date | null, now: boolean) => setLeaving((current) => ({ ...current, [key]: { time, now } })),
  };
}
