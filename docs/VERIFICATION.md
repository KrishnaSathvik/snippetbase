# Snippet verification

Every snippet example is run to make sure it produces the output shown on the
page. This is an internal quality check: the page itself shows no badges or
test reports, only a collapsed "How this example was checked" line under the
example with the engines and date of the last run. Nothing is marked by hand.

## How it works

1. A snippet gets an `example` (format below).
2. `npm run verify` exports every snippet with an example
   (`scripts/export-examples.mjs` → `build/examples.json`) and runs them with
   `scripts/verify.py`.
3. For each snippet that passes on every engine it targets, `verify.py` writes a
   record to `src/data/verification.json`:

   ```json
   "sql-pivot-table": { "key": "…", "engines": ["SQLite 3.53.1", "DuckDB 2.0.1"], "date": "2026-12-08" }
   ```

   `key` is a fingerprint (`src/lib/hash.js`) of the snippet's language, code and
   example. `date` is the UTC date of the run and only changes when the key or
   the engine list changes.
4. At build time `src/content/index.js` treats a snippet as checked only if its
   record exists **and** the key still matches. Edit the code or the example and
   the run details disappear until it is re-run.
5. `npm test` fails when a snippet has an example but no current record, so a
   content change cannot ship without re-running verification.

Dates are in UTC. A run in the evening in the Americas can show the next day's
date.

## Example format

**SQL** (runs on SQLite and DuckDB by default; set `engines: ['sqlite']` to restrict):

```js
example: {
  setup: 'CREATE TABLE …; INSERT INTO … VALUES …;',
  query: 'SELECT … ORDER BY …;',   // optional: when the snippet modifies data, this reads the result
  output: { columns: ['id', 'total'], rows: [[1, 50], [2, 20]] },
}
```

Rows are compared in order, so the query needs an `ORDER BY`. Floats are
compared to 4 decimal places.

**Python** (runs in a fresh `python -I` process, TZ=UTC):

```js
example: {
  usage: 'print(my_function(3))',  // appended after the snippet code
  output: '9',                      // exact stdout
}
```

**PySpark** (runs on a shared local SparkSession available as `spark`, UTC session time zone):

```js
example: {
  setup: 'df = spark.createDataFrame(…)',
  usage: 'result.show()',
  output: '+---+\n| id|\n…',
}
```

Write the expected output by hand, or run
`python3 scripts/verify.py build/examples.json --show <snippet-id>` to see what
the example prints, **check it is correct**, and paste it in. The point of the
exercise is that a person has read the output.

## Running it

```bash
python3 -m venv .venv && .venv/bin/pip install duckdb pandas pyspark==3.5.* pyarrow setuptools
PYTHON=.venv/bin/python npm run verify
```

PySpark needs Java 17 or 21. Engines that are not installed are reported as
failures, never silently passed.

The 30 tested snippets were last run on SQLite 3.53.1, DuckDB 2.0.1,
Python 3.13 with pandas 3.1, and PySpark 3.5.10 in local mode.

## What a passing run does and does not mean

- It means the code ran on the listed engines and versions with the sample data
  shown, and produced the output shown.
- It does not mean the code works on every engine in `expectedCompatibility`;
  those are listed from documentation and experience, and the run details
  say they were not tested.
- PySpark snippets are run in local mode, not on a cluster or Databricks.
