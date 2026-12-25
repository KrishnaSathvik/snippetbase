import { useCallback, useEffect, useState } from 'react';

const KEY = 'sb-theme';
const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;
const saved = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
const isDark = () => {
  const pref = saved();
  return pref === 'dark' || (pref !== 'light' && systemDark());
};

// Follows the device until the visitor picks a side. The first class is set by
// an inline script in index.html before first paint; `dark` is null until the
// page has loaded so it matches the pre-rendered HTML.
export function useTheme() {
  const [dark, setDark] = useState(null);

  useEffect(() => {
    const sync = () => {
      const next = isDark();
      document.documentElement.classList.toggle('dark', next);
      setDark(next);
    };
    sync();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const toggle = useCallback(() => {
    const next = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem(KEY, next ? 'dark' : 'light');
    } catch {
      /* storage is off: the choice lasts until the page closes */
    }
    setDark(next);
  }, []);

  return { dark, toggle };
}
