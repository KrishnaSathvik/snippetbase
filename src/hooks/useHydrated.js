import { useEffect, useState } from 'react';

// False during pre-rendering and the first client render, so anything that
// depends on browser-only input (query string, storage) can wait until after
// hydration and the HTML always matches.
export function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}
