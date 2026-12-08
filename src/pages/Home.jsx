import { Link } from 'react-router-dom';
import { ArrowRight, FileText, GitCompare, Search, TerminalSquare, Wrench } from 'lucide-react';
import { cheatSheets, cheatSheetPath, getSnippetById, languageList, snippets, snippetPath } from '../content';
import { Seo } from '../lib/seo';
import { useSearchDialog } from '../components/SearchDialog';
import CodeBlock from '../components/CodeBlock';
import { LanguageBadge, VerifiedBadge } from '../components/ui';
import { languageLabel } from '../content/languages';

const FEATURED_SHEETS = ['sql-window-functions-visual-guide', 'pyspark-functions-cheat-sheet', 'git-commands-for-data-engineers', 'regex-patterns-for-data-cleaning'];

export default function Home() {
  const { open } = useSearchDialog();
  const featured = getSnippetById('sql-deduplication-with-row-number');
  const sheets = FEATURED_SHEETS.map((id) => cheatSheets.find((c) => c.id === id)).filter(Boolean);

  return (
    <>
      <Seo
        path="/"
        description={`${snippets.length} copy-ready code snippets and ${cheatSheets.length} cheat sheets for SQL, Python, PySpark, dbt, Airflow, Kafka and Docker. Find it, understand it, use it.`}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'SnippetBase',
          url: 'https://snippetbase.dev/',
          potentialAction: { '@type': 'SearchAction', target: 'https://snippetbase.dev/snippets?q={search_term_string}', 'query-input': 'required name=search_term_string' },
        }}
      />
      <section className="border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.05fr_1fr] lg:items-center">
          <div className="min-w-0">
            <p className="eyebrow mb-3 text-accent">The practical code reference</p>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
              Find it. Understand it. <span className="text-accent">Use it.</span>
            </h1>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted">
              Copy-ready snippets and cheat sheets for the code you keep looking up. SQL, Python, PySpark, dbt, Airflow, Kafka
              and Docker, with explanations that tell you why it works and when it doesn’t.
            </p>
            <button
              type="button"
              onClick={open}
              className="mt-8 flex h-12 w-full max-w-lg items-center gap-3 rounded-xl border border-line bg-surface px-4 text-left text-subtle shadow-sm transition hover:border-accent/50"
            >
              <Search size={18} />
              <span className="flex-1 truncate">Try “remove duplicates” or “broadcast join”</span>
              <span className="hidden gap-0.5 sm:flex"><kbd className="kbd">⌘</kbd><kbd className="kbd">K</kbd></span>
            </button>
            <dl className="mt-6 flex gap-8 text-sm">
              <div><dt className="text-subtle">Snippets</dt><dd className="font-mono text-lg font-semibold">{snippets.length}</dd></div>
              <div><dt className="text-subtle">Cheat sheets</dt><dd className="font-mono text-lg font-semibold">{cheatSheets.length}</dd></div>
              <div><dt className="text-subtle">Technologies</dt><dd className="font-mono text-lg font-semibold">{languageList.length}</dd></div>
            </dl>
          </div>
          {featured && (
            <Link to={snippetPath(featured)} className="group block min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-sm transition hover:border-accent/40 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <LanguageBadge language={featured.language} />
                <VerifiedBadge verified={featured.verified} />
              </div>
              <h2 className="text-lg font-semibold">Remove duplicate rows with ROW_NUMBER()</h2>
              <p className="mb-4 mt-1 text-sm text-muted">{featured.description}. Tested, with sample input and output.</p>
              <CodeBlock code={featured.code} language="sql" preview maxLines={11} />
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-accent">
                Read the snippet <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <section className="py-12">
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

        <section className="py-4">
          <div className="mb-5 flex items-end justify-between">
            <h2 className="text-xl font-semibold tracking-tight">Cheat sheets</h2>
            <Link to="/cheat-sheets" className="text-sm font-medium text-accent hover:underline">All {cheatSheets.length}</Link>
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

        <section className="py-12">
          <h2 className="mb-5 text-xl font-semibold tracking-tight">Coming to SnippetBase</h2>
          <ul className="grid gap-3 md:grid-cols-3">
            {[
              { icon: Wrench, title: 'Fixes', to: '/fixes', text: 'Real error messages, why they happen, and tested fixes.' },
              { icon: GitCompare, title: 'Comparisons', to: '/comparisons', text: 'ROW_NUMBER vs RANK, repartition vs coalesce: side by side.' },
              { icon: TerminalSquare, title: 'Playground', to: '/playground', text: 'Run SQL and Python examples in your browser.' },
            ].map(({ icon: Icon, title, to, text }) => (
              <li key={to}>
                <Link to={to} className="card block h-full p-4 transition hover:border-line hover:bg-raised/50">
                  <Icon size={18} className="text-subtle" />
                  <span className="mt-3 block font-medium">{title}</span>
                  <span className="mt-1 block text-sm text-muted">{text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
