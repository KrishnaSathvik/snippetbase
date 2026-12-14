// Technology metadata. `prism` is the grammar used to highlight code; the key
// itself is the technology used in URLs (/snippets/<key>/<slug>).
export const LANGUAGES = {
  sql: { label: 'SQL', prism: 'sql', color: '#39C6B5', blurb: 'Window functions, CTEs, deduplication, pivots and query patterns.' },
  python: { label: 'Python', prism: 'python', color: '#F5B84B', blurb: 'Utilities, pandas, machine learning, LLM APIs and vector databases.' },
  pyspark: { label: 'PySpark', prism: 'python', color: '#EC6F72', blurb: 'DataFrames, joins, partitioning, Delta Lake and streaming.' },
  dbt: { label: 'dbt', prism: 'sql', color: '#F08A5D', blurb: 'Models, macros, tests, snapshots and incremental logic.' },
  airflow: { label: 'Airflow', prism: 'python', color: '#5BA4E6', blurb: 'DAGs, TaskFlow, sensors, XCom and scheduling patterns.' },
  databricks: { label: 'Databricks', prism: 'python', color: '#E86A50', blurb: 'Auto Loader, Unity Catalog, Delta Live Tables, secrets and cluster settings.' },
  kafka: { label: 'Kafka', prism: 'python', color: '#A78BFA', blurb: 'Producers, consumers, schema registry and delivery guarantees.' },
  docker: { label: 'Docker', prism: 'docker', color: '#60A5FA', blurb: 'Dockerfiles and Compose stacks for data and ML work.' },
};

export const CATEGORY_LABELS = {
  ai: 'AI', airflow: 'Airflow', api: 'APIs', bash: 'Bash', css: 'CSS', databricks: 'Databricks', dbt: 'dbt',
  docker: 'Docker', dockerfile: 'Docker', git: 'Git', http: 'HTTP', kafka: 'Kafka', linux: 'Linux', markdown: 'Markdown',
  mongodb: 'MongoDB', numpy: 'NumPy', pandas: 'pandas', pyspark: 'PySpark', python: 'Python',
  regex: 'Regex', sql: 'SQL', vscode: 'VS Code', yaml: 'YAML',
};

export const languageLabel = (key) => LANGUAGES[key]?.label || CATEGORY_LABELS[key] || key;
export const languageColor = (key) => LANGUAGES[key]?.color || '#94A3B8';

// Label for a code block: what the code is written in, which for platform
// categories (Kafka, Airflow, Databricks, dbt, Docker) differs from the category.
const PLATFORM = new Set(['kafka', 'airflow', 'databricks', 'dbt', 'docker']);
export const codeLabel = (language, code = '') => {
  if (!PLATFORM.has(language)) return languageLabel(language);
  const first = String(code).split('\n').map((l) => l.trim()).find((l) => l && !/^(#|--|\/\/)/.test(l)) || '';
  if (/^(version:|models:|sources:|services:|name:)/.test(first)) return language === 'docker' ? 'Docker Compose (YAML)' : 'YAML';
  if (language === 'dbt') return 'dbt (SQL + Jinja)';
  if (language === 'docker') return 'Dockerfile';
  if (/^[{[]/.test(first)) return 'JSON';
  return 'Python';
};
