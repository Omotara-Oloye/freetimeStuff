import { useEffect, useState } from 'react';

export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return initial;
      const parsed = JSON.parse(raw);
      const isPlainObject = initial !== null && typeof initial === 'object' && !Array.isArray(initial);
      return isPlainObject ? { ...initial, ...parsed } : parsed;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage blocked or full: keep working in memory.
    }
  }, [key, value]);
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key !== key || e.newValue === null) return;
      try {
        const parsed = JSON.parse(e.newValue);
        const isPlainObject = initial !== null && typeof initial === 'object' && !Array.isArray(initial);
        setValue(isPlainObject ? { ...initial, ...parsed } : parsed);
      } catch {
        // Ignore malformed values written elsewhere.
      }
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
