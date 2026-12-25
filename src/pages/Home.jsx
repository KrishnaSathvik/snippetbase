import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { cheatSheets, cheatSheetPath, languageList } from '../content';
import { Seo } from '../lib/seo';
import { useSearchDialog } from '../components/SearchDialog';

const POPULAR_SHEETS = [
  'sql-window-functions-visual-guide', 'pyspark-functions-cheat-sheet', 'pandas-essential-operations', 'git-commands-for-data-engineers',
  'docker-commands-essential', 'python-datetime-operations', 'regex-patterns-for-data-cleaning', 'linux-shell-commands-for-data-engineers',
];

const SectionHead = ({ title, to, link }) => (
  <div className="mb-4 flex items-baseline justify-between gap-4">
    <h2 className="section-title">{title}</h2>
    <Link to={to} className="link text-sm">{link}</Link>
  </div>
);

export default function Home() {
  const { open } = useSearchDialog();
  const sheets = POPULAR_SHEETS.map((id) => cheatSheets.find((c) => c.id === id)).filter(Boolean);

  return (
    <>
      <Seo
        path="/"
        description="Code snippets and cheat sheets for SQL, Python, PySpark, dbt and more. Copy the code and see how it works in plain words."
        jsonLd={{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'SnippetBase', url: 'https://snippetbase.dev/' }}
      />
      <div className="page">
        <header className="py-10 sm:py-16">
          <h1 className="max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-[2.75rem]">Find the code you need, and see how it works</h1>
          <p className="lead sm:text-lg">Snippets and cheat sheets for SQL, Python, PySpark, dbt and more.</p>
          <button type="button" onClick={open} className="search-box mt-6 flex h-14 w-full max-w-2xl px-4 text-base sm:mt-8">
            <Search size={20} aria-hidden="true" />
            <span className="truncate">Try “remove duplicates”</span>
          </button>
        </header>

        <section className="mb-12 sm:mb-16">
          <SectionHead title="Snippets" to="/snippets" link="See all" />
          <ul className="grid border-t border-line sm:grid-cols-2 sm:gap-x-10">
            {languageList.map((l) => (
              <li key={l.key} className="group relative border-b border-line py-4">
                <h3 className="font-medium">
                  <Link to={`/snippets/${l.key}`} className="after:absolute after:inset-0 group-hover:text-accent group-hover:underline">{l.label}</Link>
                </h3>
                <p className="mt-0.5 text-[15px] text-muted">{l.blurb}</p>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <SectionHead title="Cheat sheets" to="/cheat-sheets" link="See all" />
          <ul className="grid border-t border-line sm:grid-cols-2 sm:gap-x-10">
            {sheets.map((c) => (
              <li key={c.id} className="border-b border-line">
                <Link to={cheatSheetPath(c)} className="block py-3 font-medium hover:text-accent hover:underline">{c.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
