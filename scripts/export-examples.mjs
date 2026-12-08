// Writes every snippet that has a runnable example, with its fingerprint, to
// stdout (or the file given as the first argument) for scripts/verify.py.
import { writeFileSync } from 'node:fs';
import { allSnippets } from '../src/data/snippets.js';
import { verificationKey } from '../src/lib/hash.js';

const items = allSnippets
  .filter((s) => s.example)
  .map((s) => ({ id: s.id, language: s.language, code: s.code, example: s.example, key: verificationKey(s) }));

const json = JSON.stringify(items, null, 2);
if (process.argv[2]) writeFileSync(process.argv[2], json);
else process.stdout.write(json);
