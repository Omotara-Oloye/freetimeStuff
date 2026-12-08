import { useEffect, useState } from 'react';

function read<T>(key: string, initial: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return initial;
    const parsed = JSON.parse(raw);
    const isPlainObject = initial !== null && typeof initial === 'object' && !Array.isArray(initial);
    return isPlainObject ? { ...initial, ...parsed } : parsed;
  } catch {
    return initial;
  }
}

export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => read(key, initial));
  useEffect(() => {
    try {
      const raw = JSON.stringify(value);
      if (localStorage.getItem(key) !== raw) localStorage.setItem(key, raw);
    } catch {
      // Storage blocked or full: keep working in memory.
    }
  }, [key, value]);
  useEffect(() => {
    // Adopt the latest stored value (not the event's possibly stale snapshot) when another tab saves.
    const sync = (e: StorageEvent) => {
      if (e.key === key && localStorage.getItem(key) !== null) setValue(read(key, initial));
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
    // initial is only used as a fallback shape
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return [value, setValue] as const;
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
