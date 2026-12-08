// The full snippet list: the original library plus the reviewed, runnable
// rewrites of the flagship snippets (same ids and URLs, richer content).
import { seedSnippets } from './seedSnippets.js';
import { flagshipSql } from './flagship/sql.js';
import { flagshipPython } from './flagship/python.js';
import { flagshipPyspark } from './flagship/pyspark.js';

export const flagship = { ...flagshipSql, ...flagshipPython, ...flagshipPyspark };

// legacyTitle keeps the v1 title so saved data from the old app (which was keyed
// by title) still migrates after a flagship rewrite renames a snippet.
export const allSnippets = seedSnippets.map((s) =>
  flagship[s.id] ? { ...s, ...flagship[s.id], legacyTitle: s.title } : { ...s, legacyTitle: s.title },
);
