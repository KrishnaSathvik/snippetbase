import { useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { languageList, snippets, snippetsByLanguage } from '../content';
import { LANGUAGES } from '../content/languages';
import { Seo, breadcrumbJsonLd } from '../lib/seo';
import SnippetRow from '../components/SnippetRow';
import { Breadcrumbs, CategorySelect, Container, PageHeader, Pagination } from '../components/ui';
import NotFound from './NotFound';

const PAGE_SIZE = 20;

export default function SnippetsIndex() {
  const { language } = useParams();
  const navigate = useNavigate();
  const meta = language ? LANGUAGES[language] : null;
  const [params, setParams] = useSearchParams();

  const base = useMemo(() => {
    const items = language ? snippetsByLanguage(language) : snippets;
    return [...items].sort((a, b) => Number(b.recent) - Number(a.recent) || a.title.localeCompare(b.title));
  }, [language]);
  const pageCount = Math.max(1, Math.ceil(base.length / PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, Number(params.get('page')) || 1));
  const list = base.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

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
      <PageHeader title={title} eyebrow={`${base.length} snippets`}>
        {meta ? meta.blurb : 'Copy-ready code for everyday data and backend work.'}
      </PageHeader>

      <div className="mb-6">
        <CategorySelect
          value={language || 'all'}
          onChange={(value) => navigate(value === 'all' ? '/snippets' : `/snippets/${value}`)}
          options={languageList}
        />
      </div>

      {list.length ? (
        <>
          <ul className="divide-y divide-line border-y border-line">
            {list.map((s) => <SnippetRow key={s.id} snippet={s} showLanguage={!language} />)}
          </ul>
          <Pagination page={page} pageCount={pageCount} onPage={setPage} />
        </>
      ) : (
        <div className="card px-6 py-14 text-center">
          <p className="font-medium">No snippets to show.</p>
        </div>
      )}
    </Container>
  );
}
