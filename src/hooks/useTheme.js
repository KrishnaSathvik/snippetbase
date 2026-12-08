import { useCallback, useEffect, useState } from 'react';

const KEY = 'sb-theme';
const apply = (pref) => {
  const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
};

// The initial class is set by an inline script in index.html before first
// paint; this hook only reads and changes the preference afterwards.
export function useTheme() {
  const [pref, setPref] = useState(null);

  useEffect(() => {
    setPref(localStorage.getItem(KEY) || 'system');
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => (localStorage.getItem(KEY) || 'system') === 'system' && apply('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const cycle = useCallback(() => {
    setPref((p) => {
      const next = p === 'system' ? 'dark' : p === 'dark' ? 'light' : 'system';
      localStorage.setItem(KEY, next);
      apply(next);
      return next;
    });
  }, []);

  return { pref, cycle };
}
