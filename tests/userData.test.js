import { describe, expect, it } from 'vitest';
import { snippets, cheatSheets } from '../src/content';
import { buildExport, emptyState, mergeImport, migrateLegacy, normalizeState, parseImport, sanitizePersonalSnippet } from '../src/lib/userData';

const ctx = { snippets, cheatSheets };
const dedup = snippets.find((s) => s.id === 'sql-deduplication-with-row-number');
const runningTotal = snippets.find((s) => s.id === 'pyspark-window-function-running-total');

describe('v1 → v2 migration', () => {
  const legacy = [
    // seed record, favourite by default in v1 (not a user choice), copied 3 times by the user (312 seeded)
    { id: 'uuid-a', title: dedup.legacyTitle, language: 'sql', isFavorite: true, timesUsed: 315, viewCount: 4 },
    // seed record the user starred, never copied (247 seeded)
    { id: 'uuid-b', title: runningTotal.legacyTitle, language: 'pyspark', isFavorite: true, timesUsed: 247 },
    // a snippet the user wrote
    { id: 'uuid-c', title: 'My query', language: 'sql', code: 'select 1', isFavorite: true, tags: ['mine'] },
    // garbage
    null, { title: 42 }, { title: 'No code' },
  ];

  const state = migrateLegacy({ legacySnippets: legacy, legacyCheatSheets: [], ...ctx });

  it('keeps only user-made favourites, not seed defaults', () => {
    expect(state.favorites[dedup.id]).toBeUndefined();
    expect(state.favorites[runningTotal.id]).toBeTruthy();
  });

  it('subtracts seeded copy counts', () => {
    expect(state.copies[dedup.id]).toBe(3);
    expect(state.copies[runningTotal.id]).toBeUndefined();
    expect(state.views[dedup.id]).toBe(4);
  });

  it('moves user-created snippets into the personal library', () => {
    expect(state.personal).toHaveLength(1);
    expect(state.personal[0]).toMatchObject({ title: 'My query', code: 'select 1', language: 'sql', tags: ['mine'] });
    expect(state.favorites[state.personal[0].id]).toBeTruthy();
  });

  it('maps old random ids to permanent ids', () => {
    expect(state.legacyIds['uuid-a']).toEqual({ kind: 'snippet', id: dedup.id });
    expect(state.legacyIds['uuid-c']).toEqual({ kind: 'personal', id: state.personal[0].id });
  });

  it('maps removed duplicate snippets to the remaining copy', () => {
    const s = migrateLegacy({ legacySnippets: [{ id: 'x', title: 'Kafka Producer with Error Handling', language: 'python', isFavorite: true, timesUsed: 0 }], ...ctx });
    expect(s.legacyIds.x).toEqual({ kind: 'snippet', id: 'kafka-producer-with-error-handling' });
  });

  it('migrates cheat sheet favourites', () => {
    const sheet = cheatSheets[0];
    const s = migrateLegacy({ legacyCheatSheets: [{ id: 'q', title: sheet.title, isFavorite: true }], ...ctx });
    expect(s.favorites[sheet.id]).toBeTruthy();
    expect(s.legacyIds.q).toEqual({ kind: 'cheatsheet', id: sheet.id });
  });

  it('survives an empty or corrupt v1 store', () => {
    expect(migrateLegacy({ legacySnippets: 'nope', legacyCheatSheets: { a: 1 }, ...ctx }).personal).toEqual([]);
  });
});

describe('import validation', () => {
  it('rejects invalid JSON and unknown formats', () => {
    expect(parseImport('{nope', ctx).ok).toBe(false);
    expect(parseImport('[1,2]', ctx).ok).toBe(false);
    expect(parseImport('{"hello":1}', ctx).ok).toBe(false);
  });

  it('rejects oversized files', () => {
    expect(parseImport('x'.repeat(10 * 1024 * 1024 + 1), ctx).ok).toBe(false);
  });

  it('coerces hostile fields to plain, bounded strings', () => {
    const file = JSON.stringify({
      format: 'snippetbase-library',
      version: 2,
      favorites: [dedup.id, 'not-a-real-id', { evil: true }],
      personal: [
        { id: 'my-abcd1234', title: '<img src=x onerror=alert(1)>', code: '<script>alert(1)</script>', language: '"><svg onload=alert(1)>', tags: ['ok', 7, '<b>'] },
        { title: 'x'.repeat(5000), code: 'y' },
        { title: '', code: 'no title' },
        'string',
      ],
    });
    const r = parseImport(file, ctx);
    expect(r.ok).toBe(true);
    expect(r.personal).toHaveLength(2);
    expect(r.skipped).toBe(2);
    expect(r.personal[0].language).toBe('text');
    expect(r.personal[0].tags).toEqual(['ok', '<b>']); // kept as text; never rendered as HTML
    expect(r.personal[1].title).toHaveLength(200);
    expect(r.favorites).toEqual([dedup.id]);
  });

  it('accepts v1 exports', () => {
    const r = parseImport(JSON.stringify({ snippets: [{ id: 'u', title: 'Mine', language: 'python', code: 'print(1)', isFavorite: true }] }), ctx);
    expect(r.ok).toBe(true);
    expect(r.personal[0].title).toBe('Mine');
    expect(r.favorites).toEqual([r.personal[0].id]);
  });

  it('round-trips through export', () => {
    let state = emptyState();
    state = mergeImport(state, { personal: [sanitizePersonalSnippet({ title: 'A', code: 'a' })], favorites: [dedup.id] });
    const back = parseImport(JSON.stringify(buildExport(state)), ctx);
    expect(back.personal.map((p) => p.title)).toEqual(['A']);
    expect(back.favorites).toEqual([dedup.id]);
  });

  it('replace mode drops existing personal snippets', () => {
    const state = mergeImport(emptyState(), { personal: [sanitizePersonalSnippet({ title: 'Old', code: 'o' })], favorites: [] });
    const next = mergeImport(state, { personal: [sanitizePersonalSnippet({ title: 'New', code: 'n' })], favorites: [] }, 'replace');
    expect(next.personal.map((p) => p.title)).toEqual(['New']);
  });
});

describe('normalizeState', () => {
  it('repairs malformed stored state', () => {
    const s = normalizeState({ favorites: { a: '2026-01-01', b: 5 }, copies: { a: 3, b: -1, c: 'x' }, personal: [{ title: 't', code: 'c' }, 1] });
    expect(s.favorites).toEqual({ a: '2026-01-01' });
    expect(s.copies).toEqual({ a: 3 });
    expect(s.personal).toHaveLength(1);
    expect(normalizeState(null)).toEqual(emptyState());
  });
});

describe('legacy title mapping', () => {
  it('every v1 seed title still resolves to a snippet', async () => {
    const { LEGACY_SEED_DEFAULTS } = await import('../src/lib/legacySeedDefaults.js');
    const { snippets } = await import('../src/content/index.js');
    const { mergedSnippets } = await import('../src/data/merged.js');
    const known = new Set(snippets.map((s) => `${s.language}::${s.legacyTitle}`));
    const titles = new Set(snippets.map((s) => s.legacyTitle));
    for (const m of Object.values(mergedSnippets)) titles.add(m.title);
    const missing = Object.keys(LEGACY_SEED_DEFAULTS).filter((k) => !known.has(k) && !titles.has(k.split('::')[1]));
    expect(missing).toEqual([]);
  });
});

describe('merged snippets', () => {
  const old = 'python-pandas-profiling-for-eda';
  const kept = 'python-data-profiling-with-pandas-profiling';
  it('moves saved items, old titles and imports to the page that stayed', () => {
    expect(normalizeState({ favorites: { [old]: '2026-01-01' } }).favorites).toEqual({ [kept]: '2026-01-01' });
    const migrated = migrateLegacy({ legacySnippets: [{ id: 'x', title: 'pandas Profiling for EDA', language: 'python', isFavorite: true }], ...ctx });
    expect(migrated.favorites[kept]).toBeTruthy();
    expect(migrated.legacyIds.x).toEqual({ kind: 'snippet', id: kept });
    const file = JSON.stringify({ format: 'snippetbase-library', favorites: [old], personal: [] });
    expect(parseImport(file, ctx).favorites).toEqual([kept]);
  });
});

describe('backup reminder', () => {
  it('keeps a valid lastExportAt and drops a malformed one', async () => {
    const { normalizeState } = await import('../src/lib/userData.js');
    expect(normalizeState({ lastExportAt: '2026-11-01T10:00:00.000Z' }).lastExportAt).toBe('2026-11-01T10:00:00.000Z');
    expect(normalizeState({ lastExportAt: 'yesterday' }).lastExportAt).toBeUndefined();
  });
});
