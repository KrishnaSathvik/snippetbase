import MiniSearch from 'minisearch';
import { cheatSheets, snippets, snippetPath, cheatSheetPath } from '../content';
import { languageLabel } from '../content/languages';

// Words that carry no meaning in a search ("how to remove duplicates in sql").
const STOPWORDS = new Set(
  'a an and are as at be by can do does for from get how i in into is it me my of on or the to use using what when with without'.split(' '),
);

// Each query word also matches its alternatives (an OR group), so "env vars"
// finds "environment variables". Keep this list small and specific.
const SYNONYMS = {
  py: ['python'],
  spark: ['pyspark'],
  env: ['environment'],
  vars: ['variables'],
  var: ['variable'],
  dedup: ['deduplication', 'duplicates'],
  dedupe: ['deduplication', 'duplicates'],
  duplicates: ['deduplication'],
  df: ['dataframe'],
  db: ['database'],
  k8s: ['kubernetes'],
  docker: ['dockerfile'],
  compose: ['docker-compose'],
  cte: ['common table expression'],
  scd: ['slowly changing dimension'],
  upsert: ['merge'],
  tz: ['timezone'],
};

const tokenize = (text) => String(text).toLowerCase().split(/[^a-z0-9_]+/).filter(Boolean);
const processTerm = (term) => {
  const t = term.toLowerCase();
  return STOPWORDS.has(t) ? null : t;
};

const META_FIELDS = ['title', 'tags', 'description', 'languageLabel'];
const FIELD_LABELS = { title: 'title', tags: 'tags', description: 'description', languageLabel: 'technology', body: 'code' };

const toDoc = (item) => ({
  key: `${item.kind}:${item.id}`,
  kind: item.kind,
  id: item.id,
  title: item.title,
  description: item.description,
  tags: (item.tags || []).join(' '),
  language: item.kind === 'cheatsheet' ? item.category : item.language,
  languageLabel: languageLabel(item.kind === 'cheatsheet' ? item.category : item.language),
  body: item.kind === 'cheatsheet' ? item.content : item.code,
  tested: item.status === 'verified',
  path: item.kind === 'cheatsheet' ? cheatSheetPath(item) : item.kind === 'personal' ? `/library?snippet=${item.id}` : snippetPath(item),
});

export const createIndex = (personal = []) => {
  const ms = new MiniSearch({
    idField: 'key',
    fields: ['title', 'tags', 'description', 'languageLabel', 'body'],
    storeFields: ['kind', 'id', 'title', 'description', 'language', 'path', 'tested'],
    tokenize,
    processTerm,
  });
  ms.addAll([...snippets, ...cheatSheets, ...personal.map((p) => ({ ...p, kind: 'personal' }))].map(toDoc));
  return ms;
};

// Build a MiniSearch query tree: every word must match (AND); a word matches
// itself or any of its synonyms (OR). Typos are tolerated on longer words, and
// the last word is treated as a prefix because the user may still be typing.
const buildQuery = (words, { fuzzy, prefixAll }) => ({
  combineWith: 'AND',
  queries: words.map((w, i) => ({
    combineWith: 'OR',
    queries: [w, ...(SYNONYMS[w] || [])].map((term) => ({
      queries: tokenize(term).filter((t) => !STOPWORDS.has(t)),
      combineWith: 'AND',
      prefix: prefixAll || i === words.length - 1,
      fuzzy: fuzzy && term.length > 4 ? (term.length > 7 ? 2 : 1) : false,
    })),
  })),
});

const matchedFields = (result) => {
  const fields = new Set(Object.values(result.match || {}).flat());
  return [...new Set([...fields].map((f) => FIELD_LABELS[f] || f))];
};

export const parseQuery = (query) => tokenize(query).filter((w) => !STOPWORDS.has(w));

export const runSearch = (index, query, { kind, language, limit = 50 } = {}) => {
  const words = parseQuery(query);
  if (!words.length) return [];
  const keep = (r) => (!kind || r.kind === kind) && (!language || r.language === language);

  // 1. Title, tags, description and technology carry the meaning of an entry.
  const primary = index
    .search(buildQuery(words, { fuzzy: true, prefixAll: true }), {
      fields: META_FIELDS,
      boost: { title: 3, tags: 2, languageLabel: 1.5, description: 1 },
    })
    .filter(keep);

  // 2. Then entries whose code or content mentions every word exactly, ranked
  //    below all of the above. No typo tolerance here: code is full of words
  //    that are one letter away from something else.
  const seen = new Set(primary.map((r) => r.id));
  const secondary = index
    .search(buildQuery(words, { fuzzy: false, prefixAll: false }), {
      boost: { title: 3, tags: 2, languageLabel: 1.5, description: 1, body: 0.5 },
    })
    .filter((r) => keep(r) && !seen.has(r.id));

  return [
    ...primary.map((r) => ({ ...r, tier: 'primary' })),
    ...secondary.map((r) => ({ ...r, tier: 'code' })),
  ]
    .slice(0, limit)
    .map((r) => ({ ...r, matchedIn: matchedFields(r) }));
};

// Shown in the search dialog before the user types anything.
export const SUGGESTED_QUERIES = ['remove duplicates', 'running total', 'pivot', 'explode array', 'retry', 'git commands'];
