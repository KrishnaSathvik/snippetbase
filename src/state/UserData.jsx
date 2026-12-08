import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { snippets, cheatSheets } from '../content';
import {
  buildExport, emptyState, mergeImport, migrateLegacy, newPersonalSnippet, normalizeState,
  parseImport, sanitizePersonalSnippet,
} from '../lib/userData';
import { loadState, readLegacy, saveState } from '../lib/storage';

const UserDataContext = createContext(null);

// One provider for the whole app (v1 created a separate copy of the data in
// every component that needed it). Until `ready`, state is empty, which is
// also what the pre-rendered HTML shows, so hydration always matches.
export function UserDataProvider({ children }) {
  const [state, setState] = useState(emptyState);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let next;
      try {
        const stored = await loadState();
        if (stored) {
          next = normalizeState(stored);
        } else {
          next = migrateLegacy({ ...(await readLegacy()), snippets, cheatSheets });
          await saveState(next);
        }
      } catch {
        next = emptyState(); // private mode or storage disabled: work in memory
      }
      if (!cancelled) {
        loaded.current = true;
        setState(next);
        setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (loaded.current) saveState(state).catch(() => {});
  }, [state]);

  const toggleFavorite = useCallback((id) => {
    setState((s) => {
      const favorites = { ...s.favorites };
      if (favorites[id]) delete favorites[id];
      else favorites[id] = new Date().toISOString();
      return { ...s, favorites };
    });
  }, []);

  const bump = (field) => (id) =>
    setState((s) => ({ ...s, [field]: { ...s[field], [id]: (s[field][id] || 0) + 1 } }));
  const recordCopy = useCallback(bump('copies'), []);
  const recordView = useCallback(bump('views'), []);

  const addPersonal = useCallback((fields) => {
    const snippet = newPersonalSnippet(fields);
    if (snippet) setState((s) => ({ ...s, personal: [snippet, ...s.personal] }));
    return snippet;
  }, []);

  const updatePersonal = useCallback((id, fields) => {
    setState((s) => ({
      ...s,
      personal: s.personal.map((p) =>
        p.id === id ? sanitizePersonalSnippet({ ...p, ...fields, id, createdAt: p.createdAt, updatedAt: new Date().toISOString() }) || p : p,
      ),
    }));
  }, []);

  const deletePersonal = useCallback((id) => {
    setState((s) => {
      const favorites = { ...s.favorites };
      delete favorites[id];
      return { ...s, favorites, personal: s.personal.filter((p) => p.id !== id) };
    });
  }, []);

  const importLibrary = useCallback((text, mode) => {
    const parsed = parseImport(text, { snippets, cheatSheets });
    if (parsed.ok) setState((s) => mergeImport(s, parsed, mode));
    return parsed;
  }, []);

  const exportLibrary = useCallback(() => {
    setState((s) => ({ ...s, lastExportAt: new Date().toISOString() }));
    return buildExport(state);
  }, [state]);

  const value = useMemo(
    () => ({
      ready, state, toggleFavorite, recordCopy, recordView, addPersonal, updatePersonal, deletePersonal,
      importLibrary, exportLibrary,
      isFavorite: (id) => Boolean(state.favorites[id]),
    }),
    [ready, state, toggleFavorite, recordCopy, recordView, addPersonal, updatePersonal, deletePersonal, importLibrary, exportLibrary],
  );

  return <UserDataContext.Provider value={value}>{children}</UserDataContext.Provider>;
}

export const useUserData = () => {
  const ctx = useContext(UserDataContext);
  if (!ctx) throw new Error('useUserData must be used inside <UserDataProvider>');
  return ctx;
};
