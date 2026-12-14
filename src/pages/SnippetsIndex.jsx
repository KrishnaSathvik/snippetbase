import { useEffect, useMemo } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { LANGUAGE_ALIASES, languageList, snippets, snippetsByLanguage } from '../content';
import { LANGUAGES } from '../content/languages';
import { Seo, breadcrumbJsonLd } from '../lib/seo';
import SnippetRow from '../components/SnippetRow';
import { Breadcrumbs, CategorySelect, Container, PageHeader, Pagination } from '../components/ui';
import { createIndex, runSearch } from '../lib/search';
import { useHydrated } from '../hooks/useHydrated';
import NotFound from './NotFound';

const PAGE_SIZE = 20;

// Built on first use: only /snippets?q=… needs it.
let searchIndex;
const searchSnippets = (query, language) => {
  searchIndex ||= createIndex();
  const byId = new Map(snippets.map((s) => [s.id, s]));
  return runSearch(searchIndex, query, { kind: 'snippet', language, limit: 500 }).map((r) => byId.get(r.id)).filter(Boolean);
};

export default function SnippetsIndex() {
  const { language } = useParams();
  const navigate = useNavigate();
  const meta = language ? LANGUAGES[language] : null;
  const [params, setParams] = useSearchParams();
  // The query string is browser-only input: apply it after hydration so the
  // pre-rendered HTML always matches the first client render.
  const hydrated = useHydrated();
  const query = hydrated ? (params.get('q') || '').trim() : '';

  const all = useMemo(() => {
    const items = language ? snippetsByLanguage(language) : snippets;
    return [...items].sort((a, b) => Number(b.recent) - Number(a.recent) || a.title.localeCompare(b.title));
  }, [language]);
  const matches = useMemo(() => (query ? searchSnippets(query, language) : null), [query, language]);
  const base = matches || all;
  const pageCount = Math.max(1, Math.ceil(base.length / PAGE_SIZE));
  const requestedPage = hydrated ? Number(params.get('page')) || 1 : 1;
  const page = Math.min(pageCount, Math.max(1, requestedPage));
  const list = base.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Keep the URL honest when ?page= is out of range.
  useEffect(() => {
    if (!hydrated || !params.has('page') || String(page) === params.get('page')) return;
    const next = new URLSearchParams(params);
    if (page <= 1) next.delete('page');
    else next.set('page', String(page));
    setParams(next, { replace: true });
  }, [hydrated, page, params, setParams]);

  const { search } = useLocation();
  if (LANGUAGE_ALIASES[language]) return <Navigate replace to={`/snippets/${LANGUAGE_ALIASES[language]}${search}`} />;
  if (language && !meta) return <NotFound />;

  const setPage = (nextPage) => {
    const next = new URLSearchParams(params);
    if (nextPage <= 1) next.delete('page');
    else next.set('page', String(nextPage));
    setParams(next);
    window.scrollTo(0, 0);
  };

  const path = language ? `/snippets/${language}` : '/snippets';
  const title = meta ? `${meta.label} Snippets` : 'Code Snippets';
  const crumbs = [{ name: 'Home', path: '/' }, { name: 'Snippets', path: '/snippets' }, ...(meta ? [{ name: meta.label, path }] : [])];

  return (
    <Container>
      <Seo
        title={meta ? `${meta.label} code snippets and examples` : 'Code snippets for data engineers and developers'}
        description={
          meta
            ? `${base.length} copy-ready ${meta.label} snippets: ${meta.blurb}`
            : `${snippets.length} copy-ready snippets for SQL, Python, PySpark, dbt, Airflow, Databricks, Kafka and Docker.`
        }
        path={path}
        jsonLd={{ '@context': 'https://schema.org', ...breadcrumbJsonLd(crumbs) }}
      />
      <Breadcrumbs items={crumbs} />
      <PageHeader title={title} eyebrow={`${all.length} snippets`}>
        {meta ? meta.blurb : 'Copy-ready code for everyday data and backend work.'}
      </PageHeader>

      <div className="mb-6">
        <CategorySelect
          value={language || 'all'}
          onChange={(value) => navigate(`${value === 'all' ? '/snippets' : `/snippets/${value}`}${query ? `?q=${encodeURIComponent(query)}` : ''}`)}
          options={languageList}
        />
        {query && (
          <p className="mt-4 text-sm text-muted" role="status">
            {base.length} {base.length === 1 ? 'snippet matches' : 'snippets match'} “<span className="font-medium text-fg">{query}</span>”
            {meta ? ` in ${meta.label}` : ''}.{' '}
            <Link to={path} className="link">{meta ? `Show all ${meta.label} snippets` : 'Show all snippets'}</Link>
          </p>
        )}
      </div>

      {list.length ? (
        <>
          <ul className="divide-y divide-line border-y border-line">
            {list.map((s) => <SnippetRow key={s.id} snippet={s} />)}
          </ul>
          <Pagination page={page} pageCount={pageCount} onPage={setPage} />
        </>
      ) : (
        <div className="card px-6 py-14 text-center">
          <p className="font-medium">{query ? `No snippets match “${query}”.` : 'No snippets to show.'}</p>
        </div>
      )}
    </Container>
  );
}
