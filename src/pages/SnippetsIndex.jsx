import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { languageList, snippets, snippetsByLanguage, getSnippetById } from '../content';
import { LANGUAGES } from '../content/languages';
import { createIndex, runSearch } from '../lib/search';
import { Seo, breadcrumbJsonLd } from '../lib/seo';
import { useHydrated } from '../hooks/useHydrated';
import SnippetRow from '../components/SnippetRow';
import { Breadcrumbs, Container, PageHeader } from '../components/ui';
import NotFound from './NotFound';

let index;
const getIndex = () => (index ||= createIndex());

export default function SnippetsIndex() {
  const { language } = useParams();
  const meta = language ? LANGUAGES[language] : null;
  const hydrated = useHydrated();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('default');
  const [testedOnly, setTestedOnly] = useState(false);

  // Read ?q= only after hydration so the pre-rendered list always matches.
  useEffect(() => {
    if (hydrated) setQuery(params.get('q') || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const base = useMemo(() => (language ? snippetsByLanguage(language) : snippets), [language]);

  const testedCount = useMemo(() => base.filter((s) => s.status === 'verified').length, [base]);

  const list = useMemo(() => {
    let out;
    if (query.trim()) {
      out = runSearch(getIndex(), query, { kind: 'snippet', language, limit: 200 }).map((r) => getSnippetById(r.id)).filter(Boolean);
    } else if (sort === 'az') out = [...base].sort((a, b) => a.title.localeCompare(b.title));
    else if (sort === 'updated') out = [...base].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    else out = base;
    return testedOnly ? out.filter((s) => s.status === 'verified') : out;
  }, [base, query, sort, language, testedOnly]);

  if (language && !meta) return <NotFound />;

  const updateQuery = (value) => {
    setQuery(value);
    const next = new URLSearchParams(params);
    if (value) next.set('q', value);
    else next.delete('q');
    setParams(next, { replace: true });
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
      <PageHeader title={title} eyebrow={`${base.length} snippets`}>
        {meta ? meta.blurb : 'Copy-ready code for everyday data and backend work. Snippets marked Tested were run with sample data and their output checked.'}
      </PageHeader>

      <div className="mb-6 space-y-4">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
          <input
            type="search"
            value={query}
            onChange={(e) => updateQuery(e.target.value)}
            placeholder={meta ? `Filter ${meta.label} snippets…` : 'Filter snippets…'}
            aria-label="Filter snippets"
            className="input h-10 pl-9 pr-9"
          />
          {query && (
            <button type="button" onClick={() => updateQuery('')} className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-md text-subtle hover:bg-raised" aria-label="Clear filter">
              <X size={15} />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <nav aria-label="Technologies" className="-mx-1 flex flex-1 gap-1.5 overflow-x-auto px-1 pb-1 lg:hidden">
            <FilterLink to="/snippets" active={!language}>All</FilterLink>
            {languageList.map((l) => (
              <FilterLink key={l.key} to={`/snippets/${l.key}`} active={language === l.key}>
                {l.label} <span className="font-mono text-[11px] opacity-60">{l.count}</span>
              </FilterLink>
            ))}
          </nav>
          {testedCount > 0 && (
            <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
              <input type="checkbox" checked={testedOnly} onChange={(e) => setTestedOnly(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--accent))]" />
              Tested only <span className="font-mono text-[11px] text-subtle">{testedCount}</span>
            </label>
          )}
          <label className="flex items-center gap-2 text-sm text-subtle">
            <span className="sr-only sm:not-sr-only">Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)} disabled={!!query} className="input h-8 w-auto py-0 pr-8">
              <option value="default">Default</option>
              <option value="az">A–Z</option>
              <option value="updated">Recently updated</option>
            </select>
          </label>
        </div>
      </div>

      {query && (
        <p className="mb-2 px-4 text-sm text-subtle" aria-live="polite">
          {list.length} result{list.length === 1 ? '' : 's'} for “{query}”
        </p>
      )}
      {list.length ? (
        <ul className="divide-y divide-line border-y border-line">
          {list.map((s) => <SnippetRow key={s.id} snippet={s} showLanguage={!language} />)}
        </ul>
      ) : (
        <div className="card px-6 py-14 text-center">
          <p className="font-medium">{query ? <>No snippets match “{query}”.</> : 'No snippets to show.'}</p>
          <p className="mt-1 text-sm text-muted">Try a shorter search, or look in another technology.</p>
          <button type="button" className="btn-secondary mt-4" onClick={() => { updateQuery(''); setTestedOnly(false); }}>Clear filters</button>
        </div>
      )}
    </Container>
  );
}

function FilterLink({ to, active, children }) {
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors ${
        active ? 'border-accent bg-accent/10 font-medium text-accent-strong dark:text-accent' : 'border-line text-muted hover:border-subtle/50 hover:text-fg'
      }`}
    >
      {children}
    </Link>
  );
}
