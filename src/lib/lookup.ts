import { useEffect, useState } from 'react';

// Kept until the app closes, so opening the same place again is instant and free
const saved = new Map<string, unknown>();

// Looks something up once and remembers it. Without a key there's nothing to look up
export function useLookup<T>(key: string | null, lookUp: () => Promise<T>) {
  const [, setLoadedKey] = useState<string | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (!key || saved.has(key)) return;
    let cancelled = false;
    setFailedKey(null);
    lookUp()
      .then((result) => {
        saved.set(key, result);
        if (!cancelled) setLoadedKey(key);
      })
      .catch(() => {
        if (!cancelled) setFailedKey(key);
      });
    return () => {
      cancelled = true;
    };
  }, [key, tries]);

  return {
    // Undefined until it arrives
    result: key ? (saved.get(key) as T | undefined) : undefined,
    failed: key !== null && failedKey === key,
    retry: () => setTries((count) => count + 1),
  };
}
