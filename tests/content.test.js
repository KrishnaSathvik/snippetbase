import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { snippets, cheatSheets, snippetPath, cheatSheetPath, getSnippet } from '../src/content';
import { LANGUAGES } from '../src/content/languages';
import verification from '../src/data/verification.json';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

describe('content catalogue', () => {
  it('has permanent, unique ids and slugs', () => {
    const ids = [...snippets, ...cheatSheets].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const x of [...snippets, ...cheatSheets]) {
      expect(x.id).toMatch(SLUG);
      expect(x.slug).toMatch(SLUG);
    }
    const paths = [...snippets.map(snippetPath), ...cheatSheets.map(cheatSheetPath)];
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('ids do not change between loads (no generated ids)', async () => {
    const again = await import('../src/data/seedSnippets.js?reload');
    const extra = await import('../src/data/additions.js?reload');
    const ids = [...again.seedSnippets, ...extra.additions].map((s) => s.id);
    expect(ids).toEqual(snippets.map((s) => s.id));
  });

  it('has no duplicate titles', () => {
    const titles = snippets.map((s) => s.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('every snippet has the required fields and a known technology', () => {
    for (const s of snippets) {
      expect(s.title.length, s.id).toBeGreaterThan(3);
      expect(s.code.trim().length, s.id).toBeGreaterThan(10);
      expect(s.description.length, s.id).toBeGreaterThan(10);
      expect(Object.keys(LANGUAGES), s.id).toContain(s.language);
      expect(Array.isArray(s.tags)).toBe(true);
      expect(s.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('does not ship fake popularity numbers', async () => {
    const raw = await import('../src/data/seedSnippets.js');
    for (const s of raw.seedSnippets) {
      expect(s).not.toHaveProperty('timesUsed');
      expect(s).not.toHaveProperty('isFavorite');
    }
  });

  it('verified snippets carry their verification details', () => {
    for (const s of snippets.filter((x) => x.status === 'verified')) {
      expect(s.verified?.engines?.length, s.id).toBeGreaterThan(0);
      expect(s.verified?.date, s.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('every runnable example has a current verification record (run `npm run verify`)', () => {
    const stale = snippets.filter((s) => s.example && s.status !== 'verified').map((s) => s.id);
    expect(stale).toEqual([]);
  });

  it('only snippets with an executed example are marked verified', () => {
    for (const s of snippets.filter((x) => x.status === 'verified')) expect(s.example, s.id).toBeTruthy();
    const ids = Object.keys(verification.results);
    for (const id of ids) expect(snippets.some((s) => s.id === id), `stale record ${id}`).toBe(true);
  });

  it('flagship snippets are complete', () => {
    for (const s of snippets.filter((x) => x.status === 'verified')) {
      expect(s.explanation.length, s.id).toBeGreaterThan(80);
      expect(s.gotchas.length, s.id).toBeGreaterThan(1);
      expect(s.example.output, s.id).toBeTruthy();
    }
    for (const lang of ['sql', 'python', 'pyspark']) {
      expect(snippets.filter((s) => s.language === lang && s.status === 'verified').length, lang).toBeGreaterThanOrEqual(10);
    }
  });

  it('every snippet explains how it works and what to watch out for', () => {
    for (const s of snippets) {
      expect(s.explanation.length, s.id).toBeGreaterThan(80);
      expect(s.gotchas.length, s.id).toBeGreaterThan(0);
    }
  });

  it('merged snippets are gone and redirect to an existing page', async () => {
    const { mergedSnippets } = await import('../src/data/merged.js');
    const { redirects } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
    for (const [id, m] of Object.entries(mergedSnippets)) {
      const kept = snippets.find((s) => s.id === m.into);
      expect(snippets.some((s) => s.id === id)).toBe(false);
      expect(kept, m.into).toBeTruthy();
      expect(redirects).toContainEqual({ source: m.path, destination: snippetPath(kept), permanent: true });
    }
  });

  it('every cheat sheet has content with at least one section', () => {
    for (const c of cheatSheets) {
      expect(c.content, c.id).toMatch(/^##\s/m);
    }
  });
});

describe('verified SQL examples produce their documented output', () => {
  const sqlVerified = snippets.filter((s) => s.status === 'verified' && s.language === 'sql' && s.example);
  it.each(sqlVerified.map((s) => [s.id, s]))('%s', async (_id, s) => {
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(':memory:');
    db.exec(s.example.setup);
    if (s.example.query) db.exec(s.code);
    const rows = db.prepare(s.example.query || s.code).all();
    expect(rows.map((r) => s.example.output.columns.map((c) => r[c]))).toEqual(s.example.output.rows);
  });
});

describe('Python snippets are syntactically valid', () => {
  let python = null;
  try {
    execFileSync('python3', ['--version']);
    python = 'python3';
  } catch {
    /* python not installed: skip */
  }
  const pyLike = snippets.filter((s) => LANGUAGES[s.language].prism === 'python');
  it.skipIf(!python)('parses every Python/PySpark/Airflow/Databricks/Kafka snippet', () => {
    const script = 'import ast,json,sys\nbad=[]\nfor s in json.load(sys.stdin):\n  try: ast.parse(s["code"])\n  except SyntaxError as e: bad.append(f"{s[\'id\']}: {e.msg} (line {e.lineno})")\nprint(json.dumps(bad))';
    const out = execFileSync(python, ['-I', '-c', script], { input: JSON.stringify(pyLike.map(({ id, code }) => ({ id, code }))) });
    expect(JSON.parse(out.toString())).toEqual([]);
  });
});

describe('lookup', () => {
  it('finds a snippet by technology and slug', () => {
    expect(getSnippet('sql', 'deduplication-with-row-number')?.id).toBe('sql-deduplication-with-row-number');
    expect(getSnippet('python', 'deduplication-with-row-number')).toBeNull();
  });
});

describe('audit fixes (2026-12-13)', () => {
  it('Docker snippets live under /snippets/docker', async () => {
    const { LANGUAGE_ALIASES } = await import('../src/content');
    expect(LANGUAGE_ALIASES.dockerfile).toBe('docker');
    const docker = snippets.filter((s) => s.id.startsWith('dockerfile-'));
    expect(docker.length).toBeGreaterThan(0);
    for (const s of docker) expect(snippetPath(s)).toMatch(/^\/snippets\/docker\//);
    expect(snippets.some((s) => snippetPath(s).includes('/dockerfile/'))).toBe(false);
  });

  it('labels code by what it is written in', async () => {
    const { codeLabel } = await import('../src/content/languages');
    expect(codeLabel('kafka', 'from kafka import KafkaConsumer')).toBe('Python');
    expect(codeLabel('databricks', '{\n  "num_workers": 2\n}')).toBe('JSON');
    expect(codeLabel('dbt', 'version: 2\nmodels:')).toBe('YAML');
    expect(codeLabel('dbt', "{{ config(materialized='table') }}")).toBe('dbt (SQL + Jinja)');
    expect(codeLabel('docker', 'FROM python:3.12-slim')).toBe('Dockerfile');
    expect(codeLabel('sql', 'select 1')).toBe('SQL');
  });

  it('rewritten platform snippets are complete and use current APIs', async () => {
    const { flagshipPlatform } = await import('../src/data/flagship/platform.js');
    for (const id of Object.keys(flagshipPlatform)) {
      const s = snippets.find((x) => x.id === id);
      expect(s, id).toBeTruthy();
      expect(s.explanation.length, id).toBeGreaterThan(80);
      expect(s.gotchas.length, id).toBeGreaterThan(1);
      expect(s.prerequisites.length, id).toBeGreaterThan(0);
    }
    const code = (id) => snippets.find((x) => x.id === id).code;
    expect(code('airflow-taskflow-api-modern-pattern')).not.toMatch(/schedule_interval\s*=/);
    expect(code('python-chromadb-local-vector-store')).not.toMatch(/chroma_db_impl/);
    expect(code('dockerfile-docker-multi-stage-build-for-pyspark')).not.toMatch(/FROM openjdk/);
    expect(code('dbt-incremental-model-template')).toMatch(/updated_at >= /);
    expect(code('kafka-exactly-once-semantics-producer')).toMatch(/send_offsets_to_transaction/);
  });
});

describe('old snippet rewrites (2026-12-14)', () => {
  const removedApis = {
    'Airflow schedule_interval=': /schedule_interval\s*=/,
    'Airflow apply_defaults': /apply_defaults/,
    'Airflow provide_context=': /provide_context\s*=/,
    'Airflow SlaMiss / sla=': /SlaMiss|\bsla\s*=/,
    'openai.ChatCompletion / Completion / Embedding': /openai\.(ChatCompletion|Completion|Embedding)\b/,
    'pinecone.init': /pinecone\.init\(/,
    'old langchain import paths': /from langchain\.(llms|embeddings|vectorstores|chat_models|document_loaders|chains|memory|agents\.agent_types)\b/,
    'FROM openjdk': /FROM openjdk:/,
    'EOL python 3.8/3.9 base image': /FROM python:3\.[89]\b/,
    'Compose version key': /^version: ['"]?3/m,
  };

  for (const [name, re] of Object.entries(removedApis)) {
    it(`no snippet uses ${name}`, () => {
      expect(snippets.filter((s) => re.test(s.code)).map((s) => s.id)).toEqual([]);
    });
  }

  it('every rewritten snippet is complete', async () => {
    const files = await Promise.all(
      ['airflow', 'openai', 'langchain', 'docker'].map((f) => import(`../src/data/flagship/${f}.js`)),
    );
    const ids = files.flatMap((m) => Object.keys(Object.values(m)[0]));
    expect(ids.length).toBe(22);
    for (const id of ids) {
      const s = snippets.find((x) => x.id === id);
      expect(s, id).toBeTruthy();
      expect(s.explanation.length, id).toBeGreaterThan(80);
      expect(s.gotchas.length, id).toBeGreaterThan(1);
      expect(s.prerequisites.length, id).toBeGreaterThan(0);
      expect(s.description.endsWith('.'), id).toBe(false);
    }
  });
});
