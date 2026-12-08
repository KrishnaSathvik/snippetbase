import { allSnippets as seedSnippets } from '../data/snippets';
import { cheatSheets as seedCheatSheets } from '../data/cheatSheets';
import { LANGUAGES, languageLabel } from './languages';
import verification from '../data/verification.json';
import { verificationKey } from '../lib/hash';

export const SITE_URL = 'https://snippetbase.dev';
export const SITE_NAME = 'SnippetBase';

export const snippetPath = (s) => `/snippets/${s.language}/${s.slug}`;
export const cheatSheetPath = (s) => `/cheat-sheets/${s.slug}`;

const toDate = (v) => (v ? String(v).slice(0, 10) : undefined);

// Public, read-only content. Never written to the browser database: user state
// (favourites, copy counts, personal snippets) lives separately and refers to
// these records by their permanent `id`.
// A snippet is "verified" only when scripts/verify.py has executed its example
// and the recorded fingerprint still matches the current code and example.
const verifiedRecord = (s) => {
  const record = verification.results?.[s.id];
  return record && record.key === verificationKey(s) ? { engines: record.engines, date: record.date } : null;
};

export const snippets = seedSnippets.map((s) => {
  const verified = s.example ? verifiedRecord(s) : null;
  return {
    id: s.id,
    slug: s.slug,
    title: s.title,
    legacyTitle: s.legacyTitle || s.title,
    language: s.language,
    code: s.code,
    description: s.description || '',
    explanation: s.explanation || '',
    example: s.example || null,
    prerequisites: s.prerequisites || [],
    gotchas: s.gotchas || [],
    expectedCompatibility: s.expectedCompatibility || [],
    tags: s.tags || [],
    status: verified ? 'verified' : 'unverified',
    verified,
    createdAt: toDate(s.createdAt),
    updatedAt: toDate(s.updatedAt),
    kind: 'snippet',
  };
});

export const verifiedCount = snippets.filter((s) => s.status === 'verified').length;

export const cheatSheets = seedCheatSheets.map((c) => ({
  id: c.id,
  slug: c.slug,
  title: c.title,
  category: c.category,
  description: c.description || '',
  content: c.content,
  tags: c.tags || [],
  createdAt: toDate(c.createdAt),
  updatedAt: toDate(c.updatedAt),
  kind: 'cheatsheet',
}));

const snippetById = new Map(snippets.map((s) => [s.id, s]));
const cheatSheetById = new Map(cheatSheets.map((c) => [c.id, c]));

export const getSnippet = (language, slug) =>
  snippets.find((s) => s.language === language && s.slug === slug) || null;
export const getSnippetById = (id) => snippetById.get(id) || null;
export const getCheatSheet = (slug) => cheatSheets.find((c) => c.slug === slug) || null;
export const getCheatSheetById = (id) => cheatSheetById.get(id) || null;

export const snippetsByLanguage = (language) => snippets.filter((s) => s.language === language);

export const languageList = Object.keys(LANGUAGES)
  .map((key) => ({ key, ...LANGUAGES[key], count: snippets.filter((s) => s.language === key).length }))
  .filter((l) => l.count > 0);

export const cheatSheetCategories = [...new Set(cheatSheets.map((c) => c.category))]
  .map((key) => ({ key, label: languageLabel(key), count: cheatSheets.filter((c) => c.category === key).length }))
  .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

// Related snippets: same technology first, ranked by shared tags.
export const relatedSnippets = (snippet, limit = 4) => {
  const tags = new Set(snippet.tags);
  return snippets
    .filter((s) => s.id !== snippet.id)
    .map((s) => ({
      s,
      score: s.tags.filter((t) => tags.has(t)).length * 2 + (s.language === snippet.language ? 3 : 0),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.s.title.localeCompare(b.s.title))
    .slice(0, limit)
    .map((x) => x.s);
};

// Title without the leading technology name ("SQL Deduplication…" → "Deduplication…").
export const shortTitle = (s) => {
  const label = languageLabel(s.language);
  const prefixes = [label, s.language, s.language === 'dockerfile' ? 'Docker' : null].filter(Boolean);
  for (const p of prefixes) {
    if (s.title.toLowerCase().startsWith(p.toLowerCase() + ' ')) return s.title.slice(p.length + 1);
  }
  return s.title;
};
