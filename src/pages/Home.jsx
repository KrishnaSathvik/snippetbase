import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { cheatSheets, cheatSheetPath, languageList } from '../content';
import { Seo } from '../lib/seo';
import { languageLabel } from '../content/languages';

const FEATURED_SHEETS = ['sql-window-functions-visual-guide', 'prompt-and-structured-output', 'pyspark-functions-cheat-sheet', 'classification-metrics'];

export default function Home() {
  const sheets = FEATURED_SHEETS.map((id) => cheatSheets.find((c) => c.id === id)).filter(Boolean);

  return (
    <>
      <Seo
        path="/"
        description="Copy-ready SQL, Python, PySpark and data engineering snippets with explanations, examples and cheat sheets."
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'SnippetBase',
          url: 'https://snippetbase.dev/',
        }}
      />
      <div className="page">
        <header className="border-b border-line py-8 sm:py-10">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Code snippets and cheat sheets</h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted">
            Practical references for SQL, Python, PySpark, and the rest of the data stack. Browse by technology, or open a cheat sheet below.
          </p>
        </header>

        <section className="py-10 sm:py-12">
          <div className="mb-5 flex items-end justify-between">
            <h2 className="text-xl font-semibold tracking-tight">Browse by technology</h2>
            <Link to="/snippets" className="text-sm font-medium text-accent hover:underline">All snippets</Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {languageList.map((l) => (
              <li key={l.key}>
                <Link to={`/snippets/${l.key}`} className="card flex h-full flex-col p-4 transition hover:border-accent/40 hover:shadow-sm">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} aria-hidden="true" />
                    {l.label}
                    <span className="ml-auto font-mono text-xs text-subtle">{l.count}</span>
                  </span>
                  <span className="mt-2 text-sm text-muted">{l.blurb}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="pb-4 pt-2">
          <div className="mb-5 flex items-end justify-between">
            <h2 className="text-xl font-semibold tracking-tight">Cheat sheets</h2>
            <Link to="/cheat-sheets" className="text-sm font-medium text-accent hover:underline">All cheat sheets</Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {sheets.map((c) => (
              <li key={c.id}>
                <Link to={cheatSheetPath(c)} className="card flex items-start gap-3 p-4 transition hover:border-accent/40">
                  <FileText size={18} className="mt-0.5 shrink-0 text-subtle" />
                  <span>
                    <span className="block font-medium">{c.title}</span>
                    <span className="mt-0.5 block text-sm text-muted">{c.description}</span>
                    <span className="mt-2 block text-xs text-subtle">{languageLabel(c.category)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
