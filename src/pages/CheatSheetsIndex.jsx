import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { cheatSheets, cheatSheetCategories, cheatSheetPath } from '../content';
import { languageLabel } from '../content/languages';
import { Seo, breadcrumbJsonLd } from '../lib/seo';
import { Breadcrumbs, CategorySelect, Container, FavoriteButton, PageHeader, Pagination } from '../components/ui';

const PAGE_SIZE = 12;

export default function CheatSheetsIndex() {
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState('all');
  const crumbs = [{ name: 'Home', path: '/' }, { name: 'Cheat Sheets', path: '/cheat-sheets' }];

  const filtered = useMemo(
    () => cheatSheets
      .filter((c) => category === 'all' || c.category === category)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '') || a.title.localeCompare(b.title)),
    [category],
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const list = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const changeCategory = (value) => {
    setCategory(value);
    setPage(1);
  };

  const goToPage = (nextPage) => {
    setPage(nextPage);
    window.scrollTo(0, 0);
  };

  return (
    <Container>
      <Seo
        title="Developer cheat sheets"
        description={`${cheatSheets.length} quick-reference cheat sheets: SQL, PySpark, pandas, Git, Docker, Linux, regex, HTTP and more.`}
        path="/cheat-sheets"
        jsonLd={{ '@context': 'https://schema.org', ...breadcrumbJsonLd(crumbs) }}
      />
      <Breadcrumbs items={crumbs} />
      <PageHeader title="Cheat Sheets" eyebrow={`${cheatSheets.length} references`}>
        Condensed syntax and command references to keep open while you work.
      </PageHeader>

      <div className="mb-6">
        <CategorySelect value={category} onChange={changeCategory} options={cheatSheetCategories} />
      </div>

      {list.length ? (
        <>
          <ul className="grid gap-3 sm:grid-cols-2">
            {list.map((c) => (
              <li key={c.id} className="group relative card flex items-start gap-3 p-4 transition hover:border-accent/40">
                <FileText size={18} className="mt-0.5 shrink-0 text-subtle" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <h2 className="font-medium">
                    <Link to={cheatSheetPath(c)} className="after:absolute after:inset-0 after:rounded-xl">{c.title}</Link>
                  </h2>
                  <p className="mt-0.5 text-sm text-muted">{c.description}</p>
                  <p className="mt-2 text-xs text-subtle">{languageLabel(c.category)}</p>
                </div>
                <div className="relative z-10">
                  <FavoriteButton id={c.id} title={c.title} size="sm" />
                </div>
              </li>
            ))}
          </ul>
          <Pagination page={current} pageCount={pageCount} onPage={goToPage} />
        </>
      ) : (
        <div className="card px-6 py-14 text-center">
          <p className="font-medium">No cheat sheets in this category.</p>
          <button type="button" className="btn-secondary mt-4" onClick={() => changeCategory('all')}>Show all</button>
        </div>
      )}
    </Container>
  );
}
