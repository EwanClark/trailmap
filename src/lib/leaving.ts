import { useApp } from './store';

// The time you've set, even while Now is on. Once it's gone by, it's not a plan any more
export function useSavedTime() {
  // React Compiler would only check the time once
  'use no memo';
  const { leaving } = useApp();
  return leaving && leaving > new Date() ? leaving : null;
}

// When you're leaving, or null for now
export function useLeaving() {
  const time = useSavedTime();
  const { leavingNow } = useApp();
  return leavingNow ? null : time;
}
