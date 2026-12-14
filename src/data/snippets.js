// The full snippet list: the original library plus the reviewed, runnable
// rewrites of the flagship snippets (same ids and URLs, richer content).
import { seedSnippets } from './seedSnippets.js';
import { additions } from './additions.js';
import { flagshipSql } from './flagship/sql.js';
import { flagshipPython } from './flagship/python.js';
import { flagshipPyspark } from './flagship/pyspark.js';
import { flagshipPlatform } from './flagship/platform.js';
import { flagshipDocker } from './flagship/docker.js';
import { flagshipOpenai } from './flagship/openai.js';
import { flagshipLangchain } from './flagship/langchain.js';
import { flagshipAirflow } from './flagship/airflow.js';

export const flagship = { ...flagshipSql, ...flagshipPython, ...flagshipPyspark, ...flagshipPlatform, ...flagshipDocker, ...flagshipOpenai, ...flagshipLangchain, ...flagshipAirflow };

const withLegacyTitle = (s) =>
  flagship[s.id] ? { ...s, ...flagship[s.id], legacyTitle: s.title } : { ...s, legacyTitle: s.title };

const recentIds = new Set(additions.map((s) => s.id));

// legacyTitle keeps the v1 title so saved data from the old app (which was keyed
// by title) still migrates after a flagship rewrite renames a snippet.
// `recent` marks snippets added after the original library so the lists can lead with them.
export const allSnippets = [...seedSnippets, ...additions].map((s) => ({
  ...withLegacyTitle(s),
  recent: recentIds.has(s.id),
}));
