// Search relevance benchmark. Each case is a realistic query and the content
// that must appear in the top results (`top`, default 5). `notTop` lists
// results that must NOT appear in the top 5 (known false positives).
// `empty: true` means the query should return nothing.
// Run with `npm test`; tests/search.test.js prints a scorecard.
export const BENCHMARK = [
  // Exact and near-exact topics
  { q: 'window function', expect: ['snippet:sql-advanced-window-functions', 'cheatsheet:sql-window-functions-visual-guide'], notTop: ['snippet:pyspark-structured-streaming-watermarks', 'snippet:databricks-photon-acceleration-tips'] },
  { q: 'running total', expect: ['snippet:sql-running-total-with-window-function', 'snippet:pyspark-window-function-running-total'] },
  { q: 'cumulative sum', expect: ['snippet:sql-running-total-with-window-function'] },
  { q: 'remove duplicates', expect: ['snippet:sql-deduplication-with-row-number'] },
  { q: 'dedupe', expect: ['snippet:sql-deduplication-with-row-number'] },
  { q: 'row_number', expect: ['snippet:sql-deduplication-with-row-number'] },
  { q: 'lag lead', expect: ['snippet:sql-window-functions-lag-and-lead'] },
  { q: 'previous row', expect: ['snippet:sql-window-functions-lag-and-lead'] },
  { q: 'pivot', expect: ['snippet:sql-pivot-table'] },
  { q: 'rows to columns', expect: ['snippet:sql-pivot-table'] },
  { q: 'unpivot', expect: ['snippet:sql-unpivot-melt-data'] },
  { q: 'columns to rows', expect: ['snippet:sql-unpivot-melt-data'] },
  { q: 'recursive cte', expect: ['snippet:sql-recursive-cte-for-hierarchies'] },
  { q: 'org chart hierarchy', expect: ['snippet:sql-recursive-cte-for-hierarchies'] },
  { q: 'upsert', expect: ['snippet:sql-upsert-patterns-merge-on-conflict'] },
  { q: 'on conflict', expect: ['snippet:sql-upsert-patterns-merge-on-conflict'] },
  { q: 'pagination', expect: ['snippet:sql-efficient-pagination-keyset-method'] },
  { q: 'percentile', expect: ['snippet:sql-cumulative-distribution-and-percentiles'] },
  { q: 'find missing ids', expect: ['snippet:sql-find-gaps-in-sequences'] },
  { q: 'sql joins', expect: ['cheatsheet:sql-joins-visual-guide'] },
  { q: 'retry', expect: ['snippet:python-retry-decorator-with-exponential-backoff'] },
  { q: 'exponential backoff', expect: ['snippet:python-retry-decorator-with-exponential-backoff'] },
  { q: 'dataclass', expect: ['snippet:python-dataclass-for-data-validation'] },
  { q: 'environment variables', expect: ['snippet:python-environment-variables-and-secrets'] },
  { q: 'thread pool', expect: ['snippet:python-parallel-processing-with-threadpoolexecutor'] },
  { q: 'timezone', expect: ['snippet:python-date-and-time-utilities'] },
  { q: 'pretty print json', expect: ['snippet:python-json-handling-and-pretty-printing'] },
  { q: 'outliers', expect: ['snippet:python-detect-data-anomalies'] },
  { q: 'pandas data quality', expect: ['snippet:python-pandas-data-quality-checks'] },
  { q: 'null values pyspark', expect: ['snippet:pyspark-handle-null-values'] },
  { q: 'fillna', expect: ['snippet:pyspark-handle-null-values'] },
  { q: 'explode array', expect: ['snippet:pyspark-explode-array-column'] },
  { q: 'udf', expect: ['snippet:pyspark-udf-with-type-hints'] },
  { q: 'broadcast join', expect: ['snippet:pyspark-broadcast-join-for-performance'] },
  { q: 'from_json', expect: ['snippet:pyspark-json-parsing'] },
  { q: 'rename columns', expect: ['snippet:pyspark-dynamic-column-renaming'] },
  { q: 'nested json', expect: ['snippet:pyspark-complex-nested-json-parsing'] },
  { q: 'airflow dag', expect: ['snippet:airflow-dag-with-taskgroups', 'cheatsheet:airflow-dag-patterns'] },
  { q: 'kafka consumer', expect: ['snippet:kafka-consumer-with-commit-strategy'] },
  { q: 'dbt incremental', expect: ['snippet:dbt-incremental-model-template'] },
  { q: 'docker compose', expect: ['snippet:dockerfile-docker-compose-for-local-data-stack'] },
  { q: 'git commands', expect: ['cheatsheet:git-commands-for-data-engineers'] },
  { q: 'how to remove duplicates in sql', expect: ['snippet:sql-deduplication-with-row-number'] },

  // Misspellings
  { q: 'deduplicaton', expect: ['snippet:sql-deduplication-with-row-number'] },
  { q: 'windw function', expect: ['snippet:sql-advanced-window-functions'] },
  { q: 'pyspak explode', expect: ['snippet:pyspark-explode-array-column'] },
  { q: 'recurisve cte', expect: ['snippet:sql-recursive-cte-for-hierarchies'] },

  // Partial queries (typing in progress)
  { q: 'recurs', expect: ['snippet:sql-recursive-cte-for-hierarchies'] },
  { q: 'dedu', expect: ['snippet:sql-deduplication-with-row-number'] },
  { q: 'broadc', expect: ['snippet:pyspark-broadcast-join-for-performance'] },

  // Synonyms and abbreviations
  { q: 'env vars', expect: ['snippet:python-environment-variables-and-secrets'] },
  { q: 'spark window', expect: ['snippet:pyspark-window-function-running-total'] },
  { q: 'py json', expect: ['snippet:python-json-handling-and-pretty-printing'] },

  // Nothing relevant: must say so instead of returning noise
  { q: 'kubernetes helm chart', empty: true },
  { q: 'xyzzy', empty: true },
];
