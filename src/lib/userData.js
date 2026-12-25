// Pure functions for the user's private library: state shape, v1 → v2
// migration, import validation and export. No browser APIs here, so all of it
// is unit-tested (tests/userData.test.js).
import { LEGACY_SEED_DEFAULTS } from './legacySeedDefaults';
import { currentId, mergedSnippets } from '../data/merged';

export const STATE_VERSION = 2;
export const EXPORT_FORMAT = 'snippetbase-library';

export const LIMITS = {
  personalSnippets: 2000,
  title: 200,
  description: 2000,
  code: 100_000,
  tags: 20,
  tag: 40,
  importBytes: 10 * 1024 * 1024,
};

export const emptyState = () => ({
  version: STATE_VERSION,
  favorites: {}, // id → ISO date it was saved
  copies: {}, // id → number of copies made in this browser
  views: {}, // id → number of views in this browser
  personal: [], // the user's own snippets
  legacyIds: {}, // v1 random id → { kind, id } so old links keep working
});

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const count = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const LANGUAGE_RE = /^[a-z0-9][a-z0-9+#._-]{0,29}$/;

const randomId = () => {
  const bytes = new Uint8Array(8);
  globalThis.crypto.getRandomValues(bytes);
  return 'my-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};

// Validate and normalise one personal snippet. Returns null when it is unusable.
// Everything is coerced to plain strings: nothing from an imported file is ever
// rendered as HTML.
export const sanitizePersonalSnippet = (raw, now = new Date().toISOString()) => {
  if (!isObj(raw)) return null;
  const title = str(raw.title, LIMITS.title).trim();
  const code = str(raw.code, LIMITS.code);
  if (!title || !code.trim()) return null;
  const language = str(raw.language, 30).trim().toLowerCase();
  const tags = Array.isArray(raw.tags)
    ? [...new Set(raw.tags.filter((t) => typeof t === 'string').map((t) => t.trim().slice(0, LIMITS.tag)).filter(Boolean))].slice(0, LIMITS.tags)
    : [];
  const validDate = (d) => (typeof d === 'string' && !Number.isNaN(Date.parse(d)) ? new Date(d).toISOString() : now);
  return {
    id: typeof raw.id === 'string' && /^my-[a-z0-9-]{4,40}$/.test(raw.id) ? raw.id : randomId(),
    title,
    language: LANGUAGE_RE.test(language) ? language : 'text',
    code,
    description: str(raw.description, LIMITS.description).trim(),
    tags,
    createdAt: validDate(raw.createdAt),
    updatedAt: validDate(raw.updatedAt || raw.createdAt),
  };
};

export const newPersonalSnippet = (fields) => {
  const now = new Date().toISOString();
  return sanitizePersonalSnippet({ ...fields, id: undefined, createdAt: now, updatedAt: now }, now);
};

// --- v1 migration --------------------------------------------------------

// v1 stored the whole seed catalogue (with random ids regenerated on every
// load) in IndexedDB, mixed with user activity. Match those records to the
// permanent content by title and keep only what the user actually did:
// favourites that differ from the seed default, copies above the seeded count,
// views, and snippets the user created themselves.
export const migrateLegacy = ({ legacySnippets = [], legacyCheatSheets = [], snippets, cheatSheets }) => {
  const state = emptyState();
  const now = new Date().toISOString();
  const snippetByTitle = new Map(snippets.map((s) => [s.legacyTitle || s.title, s]));
  for (const m of Object.values(mergedSnippets)) {
    const kept = snippets.find((s) => s.id === m.into);
    if (kept) snippetByTitle.set(m.title, kept);
  }
  const sheetByTitle = new Map(cheatSheets.map((c) => [c.title, c]));

  for (const old of Array.isArray(legacySnippets) ? legacySnippets : []) {
    if (!isObj(old) || typeof old.title !== 'string') continue;
    const match = snippetByTitle.get(old.title);
    if (match) {
      const [defaultFavorite, seededCopies] = LEGACY_SEED_DEFAULTS[`${old.language}::${old.title}`] || [0, 0];
      if (typeof old.id === 'string') state.legacyIds[old.id] = { kind: 'snippet', id: match.id };
      if (old.isFavorite === true && !defaultFavorite) state.favorites[match.id] = now;
      const copies = count(old.timesUsed) - seededCopies;
      if (copies > 0) state.copies[match.id] = (state.copies[match.id] || 0) + copies;
      if (count(old.viewCount)) state.views[match.id] = (state.views[match.id] || 0) + count(old.viewCount);
      continue;
    }
    const personal = sanitizePersonalSnippet({ ...old, id: undefined }, now);
    if (!personal) continue;
    state.personal.push(personal);
    if (typeof old.id === 'string') state.legacyIds[old.id] = { kind: 'personal', id: personal.id };
    if (old.isFavorite === true) state.favorites[personal.id] = now;
  }

  for (const old of Array.isArray(legacyCheatSheets) ? legacyCheatSheets : []) {
    if (!isObj(old) || typeof old.title !== 'string') continue;
    const match = sheetByTitle.get(old.title);
    if (!match) continue;
    if (typeof old.id === 'string') state.legacyIds[old.id] = { kind: 'cheatsheet', id: match.id };
    if (old.isFavorite === true) state.favorites[match.id] = now;
    if (count(old.timesUsed)) state.copies[match.id] = count(old.timesUsed);
  }

  state.migratedAt = now;
  return state;
};

// Bring whatever is stored into the current shape, dropping anything malformed.
export const normalizeState = (raw) => {
  const state = emptyState();
  if (!isObj(raw)) return state;
  const map = (v, fn) => (isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [currentId(k), fn(x)]).filter(([, x]) => x)) : {});
  state.favorites = map(raw.favorites, (v) => (typeof v === 'string' ? v : null));
  state.copies = map(raw.copies, (v) => count(v) || null);
  state.views = map(raw.views, (v) => count(v) || null);
  state.personal = (Array.isArray(raw.personal) ? raw.personal : []).map((p) => sanitizePersonalSnippet(p)).filter(Boolean).slice(0, LIMITS.personalSnippets);
  state.legacyIds = map(raw.legacyIds, (v) => (isObj(v) && typeof v.id === 'string' && typeof v.kind === 'string' ? { kind: v.kind, id: currentId(v.id) } : null));
  if (typeof raw.migratedAt === 'string') state.migratedAt = raw.migratedAt;
  if (typeof raw.lastExportAt === 'string' && !Number.isNaN(Date.parse(raw.lastExportAt))) state.lastExportAt = raw.lastExportAt;
  return state;
};

// --- export / import -----------------------------------------------------

export const buildExport = (state) => ({
  format: EXPORT_FORMAT,
  version: STATE_VERSION,
  exportedAt: new Date().toISOString(),
  favorites: Object.keys(state.favorites),
  personal: state.personal,
});

// Parse an import file. Accepts the v2 library format and the v1
// `{ snippets: [...] }` export. Returns { ok, error?, favorites, personal, skipped }.
export const parseImport = (text, { snippets, cheatSheets }) => {
  if (typeof text !== 'string' || text.length > LIMITS.importBytes) {
    return { ok: false, error: 'File is too large (10 MB maximum).' };
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' };
  }
  if (!isObj(data)) return { ok: false, error: 'Unrecognised file format.' };

  const knownIds = new Set([...snippets.map((s) => s.id), ...cheatSheets.map((c) => c.id)]);

  if (data.format === EXPORT_FORMAT) {
    const rawPersonal = Array.isArray(data.personal) ? data.personal : [];
    const personal = rawPersonal.map((p) => sanitizePersonalSnippet(p)).filter(Boolean).slice(0, LIMITS.personalSnippets);
    const personalIds = new Set(personal.map((p) => p.id));
    const favorites = (Array.isArray(data.favorites) ? data.favorites : []).map(currentId).filter(
      (id) => typeof id === 'string' && (knownIds.has(id) || personalIds.has(id)),
    );
    return { ok: true, favorites, personal, skipped: rawPersonal.length - personal.length };
  }

  if (Array.isArray(data.snippets)) {
    const migrated = migrateLegacy({ legacySnippets: data.snippets, snippets, cheatSheets });
    return {
      ok: true,
      favorites: Object.keys(migrated.favorites),
      personal: migrated.personal.slice(0, LIMITS.personalSnippets),
      skipped: 0,
    };
  }

  return { ok: false, error: 'Unrecognised file format. Expected a SnippetBase export.' };
};

// Merge an import into the current state. Personal snippets with an id that
// already exists are kept as the newer of the two.
export const mergeImport = (state, imported, mode = 'merge') => {
  const now = new Date().toISOString();
  const base = mode === 'replace' ? { ...state, favorites: {}, personal: [] } : state;
  const personal = new Map(base.personal.map((p) => [p.id, p]));
  for (const p of imported.personal) {
    const existing = personal.get(p.id);
    if (!existing || existing.updatedAt < p.updatedAt) personal.set(p.id, p);
  }
  const favorites = { ...base.favorites };
  for (const id of imported.favorites) favorites[id] ||= now;
  return { ...base, favorites, personal: [...personal.values()].slice(0, LIMITS.personalSnippets) };
};
