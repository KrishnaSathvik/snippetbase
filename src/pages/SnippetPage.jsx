import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, CircleDashed, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { getSnippet, relatedSnippets, snippetPath, SITE_URL } from '../content';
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

const SECTIONS = [
  { id: 'code', label: 'Code', when: () => true },
  { id: 'example', label: 'Example', when: (s) => s.example },
  { id: 'how-it-works', label: 'How it works', when: (s) => s.explanation },
  { id: 'gotchas', label: 'Gotchas', when: (s) => s.gotchas.length },
  { id: 'related', label: 'Related', when: (s, r) => r.length },
];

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

function VerificationSummary({ snippet }) {
  if (snippet.verified) {
    return (
      <div className="mt-4 rounded-xl border border-accent/30 bg-accent/5 px-4 py-3 text-sm">
        <p className="flex items-start gap-2 text-fg">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
          <span>
            <strong className="font-semibold">Tested</strong> on {listJoin(snippet.verified.engines)}:
            the <a href="#example" className="text-accent-strong dark:text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent">example below</a> was run and produced the output shown.
            <span className="text-muted"> Last run <time dateTime={snippet.verified.date}>{snippet.verified.date}</time>.</span>
          </span>
        </p>
        {snippet.expectedCompatibility.length > 0 && (
          <p className="mt-1.5 pl-6 text-muted">
            Expected to work with (not tested): {snippet.expectedCompatibility.join(', ')}.
          </p>
        )}
      </div>
    );
  }
  return (
    <p className="mt-4 flex items-start gap-2 text-sm text-subtle">
      <CircleDashed size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>Not tested yet. SnippetBase has not run this code, so check it against your versions before using it in production.</span>
    </p>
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
    </>
  );
}

const Section = ({ id, title, children }) => (
  <section aria-labelledby={id} className="mt-10">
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

  if (!snippet) return <NotFound />;

  const related = relatedSnippets(snippet);
  const sections = SECTIONS.filter((s) => s.when(snippet, related));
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
    <div className="mx-auto flex max-w-6xl gap-10 px-4 py-8 sm:px-6 sm:py-10">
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
      <article className="min-w-0 max-w-3xl flex-1">
        <Breadcrumbs items={crumbs} />
        <header>
          <h1 className="text-[1.6rem] font-semibold leading-tight tracking-tight sm:text-3xl">{snippet.title}</h1>
          <p className="mt-2 text-base leading-relaxed text-muted sm:text-[17px]">{sentence(snippet.description)}</p>
          <VerificationSummary snippet={snippet} />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <LanguageBadge language={snippet.language} />
            {snippet.tags.slice(0, 5).map((t) => (
              <span key={t} className="font-mono text-xs text-subtle">#{t}</span>
            ))}
            <span className="ml-auto"><FavoriteButton id={snippet.id} title={snippet.title} /></span>
          </div>
          {sections.length > 2 && (
            <nav aria-label="On this page" className="-mx-4 mt-5 overflow-x-auto px-4 xl:hidden">
              <ul className="flex gap-2 whitespace-nowrap">
                {sections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="chip px-3 py-1 hover:border-accent/50 hover:text-fg">{s.label}</a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </header>

        <Section id="code" title="Code">
          {snippet.prerequisites.length > 0 && (
            <div className="mb-4 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
              <p className="font-medium text-fg">Requirements</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted">
                {snippet.prerequisites.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </div>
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
      </article>

      <aside aria-label="About this snippet" className="hidden w-56 shrink-0 xl:block print:!hidden">
        <div className="sticky top-24 space-y-8 text-sm">
          <nav aria-label="On this page">
            <p className="eyebrow mb-3">On this page</p>
            <ul className="space-y-2 border-l border-line">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="-ml-px block border-l border-transparent pl-3 text-muted hover:border-subtle hover:text-fg">{s.label}</a>
                </li>
              ))}
            </ul>
          </nav>
          <dl className="space-y-4">
            {snippet.verified && (
              <div>
                <dt className="eyebrow mb-1">Tested on</dt>
                <dd className="text-muted">
                  {snippet.verified.engines.map((e) => <span key={e} className="block">{e}</span>)}
                  <span className="text-subtle">{snippet.verified.date}</span>
                </dd>
              </div>
            )}
            {snippet.expectedCompatibility.length > 0 && (
              <div>
                <dt className="eyebrow mb-1">Expected to work with</dt>
                <dd className="flex flex-wrap gap-1">
                  {snippet.expectedCompatibility.map((c) => <span key={c} className="chip">{c}</span>)}
                </dd>
                <dd className="mt-1 text-xs text-subtle">Not tested by SnippetBase</dd>
              </div>
            )}
            {snippet.updatedAt && (
              <div>
                <dt className="eyebrow mb-1">Last updated</dt>
                <dd className="text-muted"><time dateTime={snippet.updatedAt}>{snippet.updatedAt}</time></dd>
              </div>
            )}
          </dl>
          <Link to={`/snippets/${snippet.language}`} className="block text-accent hover:underline">
            More {languageLabel(snippet.language)} snippets →
          </Link>
        </div>
      </aside>
    </div>
  );
}
