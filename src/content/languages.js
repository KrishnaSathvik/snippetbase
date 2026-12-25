// Technology metadata. `prism` is the grammar used to highlight code; the key
// itself is the technology used in URLs (/snippets/<key>/<slug>).
export const LANGUAGES = {
  sql: { label: 'SQL', prism: 'sql', blurb: 'Window functions, CTEs, removing duplicates, pivots and dates.' },
  python: { label: 'Python', prism: 'python', blurb: 'Everyday utilities, pandas, machine learning and AI apps.' },
  pyspark: { label: 'PySpark', prism: 'python', blurb: 'DataFrames, joins, partitioning, Delta Lake and streaming.' },
  dbt: { label: 'dbt', prism: 'sql', blurb: 'Models, macros, tests, snapshots and incremental loads.' },
  airflow: { label: 'Airflow', prism: 'python', blurb: 'DAGs, sensors, scheduling, alerts and passing data between tasks.' },
  databricks: { label: 'Databricks', prism: 'python', blurb: 'Loading files, Unity Catalog, pipelines, secrets and clusters.' },
  kafka: { label: 'Kafka', prism: 'python', blurb: 'Producers, consumers, schemas and safe delivery.' },
  docker: { label: 'Docker', prism: 'docker', blurb: 'Dockerfiles and Compose files for data and ML work.' },
};

export const CATEGORY_LABELS = {
  ai: 'AI', airflow: 'Airflow', api: 'APIs', bash: 'Bash', css: 'CSS', databricks: 'Databricks', dbt: 'dbt',
  docker: 'Docker', dockerfile: 'Docker', git: 'Git', http: 'HTTP', kafka: 'Kafka', linux: 'Linux', markdown: 'Markdown',
  mongodb: 'MongoDB', numpy: 'NumPy', pandas: 'pandas', pyspark: 'PySpark', python: 'Python',
  regex: 'Regex', sql: 'SQL', vscode: 'VS Code', yaml: 'YAML',
};

export const languageLabel = (key) => LANGUAGES[key]?.label || CATEGORY_LABELS[key] || key;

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

// Python covers a lot of ground, so its page is split by subject. The first
// rule that matches decides; everything else is everyday Python.
const PYTHON_SUBJECTS = [
  ['AI and language models', /langchain|openai|prompt|rag\b|vector|embedding|chroma|pinecone|weaviate|qdrant|faiss|text-splitting|overlapping-chunks|structured-object|shared-word|stop-marker|cosine/],
  ['Machine learning', /train|ml-pipeline|cross-validation|classification|gridsearch|ml-model|confusion|feature|mlflow|fastapi|model|softmax|precision|scale-numbers|one-hot|hold-out|encoding/],
  ['pandas and data checks', /pandas|quality|great-expectations|pandera|profil|anomal/],
];
export const EVERYDAY_PYTHON = 'Everyday Python';
export const pythonSubject = (id) => PYTHON_SUBJECTS.find(([, re]) => re.test(id))?.[0] || EVERYDAY_PYTHON;
export const PYTHON_SUBJECT_ORDER = [EVERYDAY_PYTHON, 'pandas and data checks', 'Machine learning', 'AI and language models'];
