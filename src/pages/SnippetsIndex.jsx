import { useMemo } from 'react';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { LANGUAGE_ALIASES, languageList, snippetPath, snippets, snippetsByLanguage } from '../content';
import { LANGUAGES, PYTHON_SUBJECT_ORDER, pythonSubject } from '../content/languages';
import { Seo, breadcrumbJsonLd } from '../lib/seo';
import SnippetRow from '../components/SnippetRow';
import { Container, PageHeader, TechnologyRow } from '../components/ui';
import { createIndex, runSearch } from '../lib/search';
import { useHydrated } from '../hooks/useHydrated';
import NotFound from './NotFound';

const byTitle = (a, b) => a.title.localeCompare(b.title);

// Built on first use: only /snippets?q=… needs it.
let searchIndex;
const searchSnippets = (query, language) => {
  searchIndex ||= createIndex();
  const byId = new Map(snippets.map((s) => [s.id, s]));
  return runSearch(searchIndex, query, { kind: 'snippet', language, limit: 500 }).map((r) => byId.get(r.id)).filter(Boolean);
};

const List = ({ items, headingLevel }) => (
  <ul className="divide-y divide-line border-y border-line">
    {items.map((s) => <SnippetRow key={s.id} snippet={s} headingLevel={headingLevel} />)}
  </ul>
);

const Group = ({ title, children }) => (
  <section className="mb-10">
    <h2 className="section-title mb-3">{title}</h2>
    {children}
  </section>
);

// Every snippet of one technology on one page, so each has a plain link to it.
function TechnologyList({ language }) {
  const items = [...snippetsByLanguage(language)].sort(byTitle);
  if (language !== 'python') return <List items={items} headingLevel={2} />;
  return PYTHON_SUBJECT_ORDER.map((subject) => (
    <Group key={subject} title={subject}>
      <List items={items.filter((s) => pythonSubject(s.id) === subject)} headingLevel={3} />
    </Group>
  ));
}

// /snippets lists every title, grouped by technology.
function AllTitles() {
  return languageList.map((l) => (
    <Group key={l.key} title={l.label}>
      <ul className="gap-x-10 border-t border-line sm:columns-2">
        {[...snippetsByLanguage(l.key)].sort(byTitle).map((s) => (
          <li key={s.id} className="break-inside-avoid border-b border-line">
            <Link to={snippetPath(s)} className="block py-2.5 text-[15px] hover:text-accent hover:underline">{s.title}</Link>
          </li>
        ))}
      </ul>
    </Group>
  ));
}

export default function SnippetsIndex() {
  const { language } = useParams();
  const meta = language ? LANGUAGES[language] : null;
  const [params] = useSearchParams();
  // The query string is browser-only input: apply it after hydration so the
  // pre-rendered HTML always matches the first client render.
  const hydrated = useHydrated();
  const query = hydrated ? (params.get('q') || '').trim() : '';
  const matches = useMemo(() => (query ? searchSnippets(query, language) : null), [query, language]);

  const { search } = useLocation();
  if (LANGUAGE_ALIASES[language]) return <Navigate replace to={`/snippets/${LANGUAGE_ALIASES[language]}${search}`} />;
  if (language && !meta) return <NotFound />;

  const path = language ? `/snippets/${language}` : '/snippets';
  const title = meta ? `${meta.label} snippets` : 'All snippets';
  const count = meta ? snippetsByLanguage(language).length : snippets.length;
  const crumbs = [{ name: 'Home', path: '/' }, { name: 'Snippets', path: '/snippets' }, ...(meta ? [{ name: meta.label, path }] : [])];

  return (
    <Container>
      <Seo
        title={meta ? `${meta.label} code snippets and examples` : 'Code snippets for data engineers and developers'}
        description={
          meta
            ? `${count} ${meta.label} snippets to copy, each with a plain explanation. ${meta.blurb}`
            : `${count} code snippets to copy, each with a plain explanation, for SQL, Python, PySpark, dbt, Airflow, Databricks, Kafka and Docker.`
        }
        path={path}
        jsonLd={{ '@context': 'https://schema.org', ...breadcrumbJsonLd(crumbs) }}
      />
      <PageHeader title={title}>{meta?.blurb}</PageHeader>
      <TechnologyRow current={language || null} />

      {matches ? (
        <>
          <p className="mb-4 text-muted" role="status">
            {matches.length} {matches.length === 1 ? 'result' : 'results'} for “<span className="font-medium text-fg">{query}</span>”.{' '}
            <Link to={path} className="link">Show all</Link>
          </p>
          {matches.length > 0 && <List items={matches} headingLevel={2} />}
        </>
      ) : meta ? (
        <TechnologyList language={language} />
      ) : (
        <AllTitles />
      )}
    </Container>
  );
}
