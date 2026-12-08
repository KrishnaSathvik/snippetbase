// Browser persistence for the user's library. One record in a dedicated
// database; the v1 database is only ever read, never modified or deleted, so a
// failed migration can be retried and nothing the user had is lost.
import { openDB } from 'idb';

const DB_NAME = 'snippetbase-v2';
const STORE = 'kv';
const KEY = 'user-state';

const LEGACY_DB = 'snippetbase-db';
const LEGACY_STORE = 'snippets';
const LEGACY_SNIPPETS_KEY = 'coderef_snippets';
const LEGACY_SHEETS_KEY = 'coderef_cheat_sheets';

let dbPromise;
const db = () =>
  (dbPromise ||= openDB(DB_NAME, 1, {
    upgrade(d) {
      if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
    },
  }));

export const loadState = async () => (await db()).get(STORE, KEY);
export const saveState = async (state) => (await db()).put(STORE, state, KEY);

const parseJSON = (text) => {
  try {
    return text ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
};

// Read v1 data without creating the old database if it never existed.
export const readLegacy = async () => {
  let legacySnippets;
  try {
    const dbs = indexedDB.databases ? await indexedDB.databases() : null;
    if (!dbs || dbs.some((d) => d.name === LEGACY_DB)) {
      const old = await openDB(LEGACY_DB);
      if (old.objectStoreNames.contains(LEGACY_STORE)) legacySnippets = await old.get(LEGACY_STORE, LEGACY_SNIPPETS_KEY);
      old.close();
    }
  } catch {
    /* no legacy database */
  }
  if (!legacySnippets) legacySnippets = parseJSON(localStorage.getItem(LEGACY_SNIPPETS_KEY));
  const legacyCheatSheets = parseJSON(localStorage.getItem(LEGACY_SHEETS_KEY));
  return { legacySnippets: legacySnippets || [], legacyCheatSheets: legacyCheatSheets || [] };
};
