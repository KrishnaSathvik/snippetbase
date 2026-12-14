import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { getSnippet, LANGUAGE_ALIASES, relatedSnippets, snippetPath, SITE_URL } from '../content';
import { languageLabel } from '../content/languages';
import { Seo, breadcrumbJsonLd } from '../lib/seo';
import { useUserData } from '../state/UserData';
import CodeBlock from '../components/CodeBlock';
import SnippetRow from '../components/SnippetRow';
import { Breadcrumbs, FavoriteButton, LanguageBadge } from '../components/ui';
import NotFound from './NotFound';

const sentence = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);
const listJoin = (items) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

// The example's run details stay out of the way: one collapsed line for anyone
// who wants to know how it was checked. Testing itself runs in development
// (npm run verify) and in the test suite, not on the page.
function RunDetails({ snippet }) {
  if (!snippet.verified) return null;
  return (
    <details className="mt-3 text-sm text-subtle">
      <summary className="cursor-pointer select-none hover:text-muted">How this example was checked</summary>
      <p className="mt-2 text-muted">
        Run with {listJoin(snippet.verified.engines)} on <time dateTime={snippet.verified.date}>{snippet.verified.date}</time>;
        the output above is what it produced.
        {snippet.expectedCompatibility.length > 0 && <> Other databases ({snippet.expectedCompatibility.join(', ')}) were not tested.</>}
      </p>
    </details>
  );
}

function OutputTable({ output }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full border-collapse font-mono text-[13px]">
        <thead>
          <tr>
            {output.columns.map((c) => (
              <th key={c} scope="col" className="bg-raised px-3 py-2 text-left font-medium text-fg">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {output.rows.map((row, i) => (
            <tr key={i} className="border-t border-line">
              {row.map((v, j) => <td key={j} className="whitespace-nowrap px-3 py-2 text-muted">{v === null ? 'NULL' : String(v)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Example({ snippet }) {
  const { example, language } = snippet;
  if (language === 'sql') {
    return (
      <>
        <p className="mb-3 text-[15px] text-muted">Given this sample data:</p>
        <CodeBlock code={example.setup} language="sql" title="Sample data" />
        {example.query ? (
          <>
            <p className="mb-3 mt-5 text-[15px] text-muted">After running the snippet, this query:</p>
            <CodeBlock code={example.query} language="sql" title="Check" lineNumbers={false} />
            <p className="mb-3 mt-5 text-[15px] text-muted">returns:</p>
          </>
        ) : (
          <p className="mb-3 mt-5 text-[15px] text-muted">The snippet returns:</p>
        )}
        <OutputTable output={example.output} />
        <RunDetails snippet={snippet} />
      </>
    );
  }
  const prism = language === 'pyspark' ? 'pyspark' : 'python';
  return (
    <>
      {example.setup && (
        <>
          <p className="mb-3 text-[15px] text-muted">Sample data{language === 'pyspark' ? ' (spark is an active SparkSession)' : ''}:</p>
          <CodeBlock code={example.setup} language={prism} title="Sample data" />
        </>
      )}
      {example.usage && (
        <>
          <p className={`mb-3 text-[15px] text-muted ${example.setup ? 'mt-5' : ''}`}>{example.setup ? 'Then run the snippet followed by:' : 'Run the snippet followed by:'}</p>
          <CodeBlock code={example.usage} language={prism} title="Usage" />
        </>
      )}
      <p className="mb-3 mt-5 text-[15px] text-muted">Output:</p>
      <CodeBlock code={example.output} language="text" title="Output" lineNumbers={false} />
      <RunDetails snippet={snippet} />
    </>
  );
}

const Section = ({ id, title, children }) => (
  <section aria-labelledby={id} className="mt-8 sm:mt-10">
    <h2 id={id} className="mb-3 scroll-mt-24 text-lg font-semibold tracking-tight">{title}</h2>
    {children}
  </section>
);

export default function SnippetPage() {
  const { language, slug } = useParams();
  const snippet = getSnippet(language, slug);
  const { recordCopy, recordView } = useUserData();

  useEffect(() => {
    if (snippet) recordView(snippet.id);
  }, [snippet?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (LANGUAGE_ALIASES[language]) return <Navigate replace to={`/snippets/${LANGUAGE_ALIASES[language]}/${slug}`} />;
  if (!snippet) return <NotFound />;

  const related = relatedSnippets(snippet);
  const path = snippetPath(snippet);
  const crumbs = [
    { name: 'Snippets', path: '/snippets' },
    { name: languageLabel(snippet.language), path: `/snippets/${snippet.language}` },
    { name: snippet.title, path },
  ];

  const onCopy = () => {
    recordCopy(snippet.id);
    toast.success('Copied to clipboard');
  };

  return (
    <div className="page py-8 sm:py-10">
      <Seo
        title={snippet.title}
        description={`${sentence(snippet.description)}${snippet.explanation ? ' ' + snippet.explanation.split('\n')[0] : ''}`.slice(0, 300)}
        path={path}
        type="article"
        jsonLd={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'TechArticle',
              headline: snippet.title,
              description: snippet.description,
              url: SITE_URL + path,
              datePublished: snippet.createdAt,
              dateModified: snippet.updatedAt,
              about: languageLabel(snippet.language),
              keywords: snippet.tags.join(', '),
              publisher: { '@type': 'Organization', name: 'SnippetBase', url: SITE_URL },
            },
            breadcrumbJsonLd([{ name: 'Home', path: '/' }, ...crumbs]),
          ],
        }}
      />
      <article className="min-w-0">
        <Breadcrumbs items={crumbs} />
        <header>
          <h1 className="text-[1.6rem] font-semibold leading-tight tracking-tight sm:text-3xl">{snippet.title}</h1>
          <p className="mt-2 text-base leading-relaxed text-muted sm:text-[17px]">{sentence(snippet.description)}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-4">
            <LanguageBadge language={snippet.language} />
            {snippet.tags.slice(0, 5).map((t, i) => (
              <Link key={t} to={`/snippets?q=${encodeURIComponent(t)}`} className={`font-mono text-xs text-subtle hover:text-fg hover:underline${i >= 2 ? ' hidden sm:inline' : ''}`}>#{t}</Link>
            ))}
            <span className="ml-auto"><FavoriteButton id={snippet.id} title={snippet.title} /></span>
          </div>
        </header>

        <Section id="code" title="Code">
          {snippet.prerequisites.length > 0 && (
            <p className="mb-3 text-sm text-muted">
              <span className="font-medium text-fg">Requires:</span> {snippet.prerequisites.join('. ')}.
            </p>
          )}
          <CodeBlock code={snippet.code} language={snippet.language} onCopy={onCopy} />
        </Section>

        {snippet.example && (
          <Section id="example" title="Example">
            <Example snippet={snippet} />
          </Section>
        )}

        {snippet.explanation && (
          <Section id="how-it-works" title="How it works">
            <div className="prose-sb">
              {snippet.explanation.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
            </div>
          </Section>
        )}

        {snippet.gotchas.length > 0 && (
          <Section id="gotchas" title="Gotchas">
            <ul className="space-y-3">
              {snippet.gotchas.map((g, i) => (
                <li key={i} className="flex gap-3 rounded-xl border border-line bg-surface p-4 text-[15px] leading-relaxed text-muted">
                  <AlertTriangle size={17} className="mt-0.5 shrink-0 text-amber" aria-hidden="true" />
                  <span>{g}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {related.length > 0 && (
          <Section id="related" title="Related snippets">
            <ul className="divide-y divide-line border-y border-line">
              {related.map((s) => <SnippetRow key={s.id} snippet={s} headingLevel={3} />)}
            </ul>
          </Section>
        )}

        <p className="mt-10 border-t border-line pt-6">
          <Link to={`/snippets/${snippet.language}`} className="link">
            More {languageLabel(snippet.language)} snippets →
          </Link>
        </p>
      </article>
    </div>
  );
}
