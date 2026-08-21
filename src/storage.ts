import { useEffect, useState } from 'react';

/** useState that survives a reload. Anything missing or unreadable falls back to the default. */
export function useStored<T>(key: string, fallback: T, read: (value: unknown) => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(`bearseat:${key}`);
      return saved === null ? fallback : read(JSON.parse(saved));
    } catch {
      return fallback;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(`bearseat:${key}`, JSON.stringify(value));
    } catch {
      // Private windows and full disks can refuse. The app still works for this visit.
    }
  }, [key, value]);
  return [value, setValue] as const;
}

export function download(name: string, type: string, contents: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
