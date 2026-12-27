import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

export const DAY = 24 * 60 * 60 * 1000;
export const THREE_MONTHS = 90 * DAY;

// Kept on the phone, so opening the same place again is instant and free
const saved = new Map<string, { result: unknown; refreshAfter: number }>();

export async function loadLookups() {
  try {
    const text = await AsyncStorage.getItem('lookups');
    if (text) JSON.parse(text).forEach(([key, lookup]: [string, any]) => saved.set(key, lookup));
  } catch {
    // If they're damaged, they just get looked up again
  }
}

export function clearLookups() {
  saved.clear();
  AsyncStorage.removeItem('lookups');
}

function save(key: string, result: unknown, keepFor: number) {
  saved.set(key, { result, refreshAfter: Date.now() + keepFor });
  AsyncStorage.setItem('lookups', JSON.stringify([...saved]));
}

// Looks something up and remembers it for 3 months. Without a key there's nothing to look up
export function useLookup<T>(key: string | null, lookUp: () => Promise<T>) {
  // React Compiler can't tell when "saved" changes, so it would keep showing the old answer
  'use no memo';
  const [, setLoadedAt] = useState(0);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (!key) return;
    const old = saved.get(key);
    if (old && Date.now() < old.refreshAfter) return;
    let cancelled = false;
    setFailedKey(null);
    lookUp()
      .then((result) => {
        save(key, result, THREE_MONTHS);
        if (!cancelled) setLoadedAt(Date.now());
      })
      .catch(() => {
        // The old answer still shows, so there's no rush to try again
        if (old) save(key, old.result, DAY);
        else if (!cancelled) setFailedKey(key);
      });
    return () => {
      cancelled = true;
    };
  }, [key, tries]);

  return {
    // Undefined until it arrives
    result: key ? (saved.get(key)?.result as T | undefined) : undefined,
    failed: key !== null && failedKey === key,
    retry: () => setTries((count) => count + 1),
  };
}
