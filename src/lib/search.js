import MiniSearch from 'minisearch';
import { cheatSheets, snippets, snippetPath, cheatSheetPath } from '../content';
import { languageLabel } from '../content/languages';

const SYNONYMS = {
  py: 'python', js: 'javascript', ts: 'typescript', db: 'database', df: 'dataframe', spark: 'pyspark',
  k8s: 'kubernetes', dedup: 'deduplication', dedupe: 'deduplication', duplicates: 'deduplication',
  cte: 'with', scd: 'slowly', docker: 'dockerfile',
};

export const expandQuery = (q) =>
  q.toLowerCase().trim().split(/\s+/).map((w) => (SYNONYMS[w] ? `${w} ${SYNONYMS[w]}` : w)).join(' ');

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
  path: item.kind === 'cheatsheet' ? cheatSheetPath(item) : item.kind === 'personal' ? `/library?snippet=${item.id}` : snippetPath(item),
});

export const createIndex = (personal = []) => {
  const ms = new MiniSearch({
    idField: 'key',
    fields: ['title', 'tags', 'description', 'languageLabel', 'body'],
    storeFields: ['kind', 'id', 'title', 'description', 'language', 'path'],
    searchOptions: {
      boost: { title: 4, tags: 2, languageLabel: 2, description: 1.5, body: 0.5 },
      fuzzy: (term) => (term.length > 4 ? 0.2 : 0),
      prefix: true,
      combineWith: 'AND',
    },
  });
  ms.addAll([...snippets, ...cheatSheets, ...personal.map((p) => ({ ...p, kind: 'personal' }))].map(toDoc));
  return ms;
};

export const runSearch = (index, query, { kind, language, limit = 50 } = {}) => {
  if (!query.trim()) return [];
  let results = index.search(expandQuery(query));
  if (!results.length) results = index.search(expandQuery(query), { combineWith: 'OR' });
  return results
    .filter((r) => (!kind || r.kind === kind) && (!language || r.language === language))
    .slice(0, limit);
};
