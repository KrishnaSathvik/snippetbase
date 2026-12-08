import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Search } from 'lucide-react';
import { cheatSheets, cheatSheetCategories, cheatSheetPath } from '../content';
import { languageLabel } from '../content/languages';
import { Seo, breadcrumbJsonLd } from '../lib/seo';
import { Breadcrumbs, Container, FavoriteButton, PageHeader } from '../components/ui';

export default function CheatSheetsIndex() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const crumbs = [{ name: 'Home', path: '/' }, { name: 'Cheat Sheets', path: '/cheat-sheets' }];

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cheatSheets.filter(
      (c) =>
        (category === 'all' || c.category === category) &&
        (!q || [c.title, c.description, c.category, ...c.tags].some((f) => f.toLowerCase().includes(q))),
    );
  }, [query, category]);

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

      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter cheat sheets…" aria-label="Filter cheat sheets" className="input h-10 pl-9" />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className="input h-10 sm:w-48">
          <option value="all">All categories</option>
          {cheatSheetCategories.map((c) => (
            <option key={c.key} value={c.key}>{c.label} ({c.count})</option>
          ))}
        </select>
      </div>

      {list.length ? (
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
      ) : (
        <div className="card px-6 py-14 text-center">
          <p className="font-medium">No cheat sheets match.</p>
          <button type="button" className="btn-secondary mt-4" onClick={() => { setQuery(''); setCategory('all'); }}>Clear filters</button>
        </div>
      )}
    </Container>
  );
}
