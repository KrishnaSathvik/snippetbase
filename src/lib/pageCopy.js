import { languageLabel } from '../content/languages';

// The title and description search results show. Google cuts titles at about
// 60 characters and descriptions at about 155, so both are written to fit and
// a description is never cut in the middle of a sentence.

// Shorter search titles for pages whose own heading is long.
const SHORT_TITLES = {
  'python-langchain-document-loading-from-multiple-sources': 'Load PDF, CSV and Web Pages with LangChain (Python)',
  'python-langchain-conversational-rag-with-memory': 'LangChain Conversational RAG with Memory (Python)',
  'python-langchain-custom-prompt-templates': 'LangChain Prompt Templates with Examples (Python)',
  'python-langchain-basic-rag-pipeline': 'Basic RAG Pipeline with LangChain (Python)',
  'python-langchain-agents-with-tools': 'LangChain Agent with Tools (Python)',
  'python-prompt-engineering-best-practices': 'Prompt Examples: Clear, Few-Shot and Role (Python)',
  'python-ml-train-test-split-with-stratification': 'Train, Validation and Test Split in Python',
  'python-openai-chat-with-system-prompts': 'OpenAI System Prompts and Multi-Turn Chat (Python)',
  'python-openai-retry-logic-with-exponential-backoff': 'OpenAI Retries, Timeouts and Rate Limits in Python',
  'python-detect-data-anomalies': 'Detect Outliers in pandas with IQR and Z-score (Python)',
  'airflow-sla-monitoring-and-alerts': 'Airflow 3 Timeouts, Failure Alerts and Deadlines',
  'sql-cumulative-distribution-and-percentiles': 'SQL Percentile Rank, CUME_DIST and Quartiles',
};

export const snippetTitle = ({ id, title, language }) => {
  if (SHORT_TITLES[id]) return SHORT_TITLES[id];
  const label = languageLabel(language);
  if (title.toLowerCase().includes(label.toLowerCase())) return title;
  return / (in|with) /.test(title) ? `${title} (${label})` : `${title} in ${label}`;
};

const MAX_DESCRIPTION = 155;
const sentence = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);

export const snippetDescription = ({ description, language, example }) => {
  const label = languageLabel(language);
  const start = sentence(description);
  const endings = [
    ...(example ? [`${label} code to copy, with an example, how it works and what to watch out for.`] : []),
    `${label} code to copy, with how it works and what to watch out for.`,
    `${label} code to copy, with how it works.`,
    `${label} code to copy.`,
  ];
  const fits = endings.find((e) => start.length + 1 + e.length <= MAX_DESCRIPTION);
  return fits ? `${start} ${fits}` : start;
};

// "SQL Joins Visual Guide" is searched for as "SQL Joins cheat sheet".
export const cheatSheetTitle = ({ title }) =>
  /cheat sheet/i.test(title) ? title : `${title.replace(/ (Visual Guide|Quick Reference|Reference|Essential|Essentials)$/, '')} Cheat Sheet`;
