import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getSnippet, getSnippetById, LANGUAGE_ALIASES, relatedSnippets, snippetPath, SITE_URL } from '../content';
import { mergedSnippets } from '../data/merged';
import { languageLabel } from '../content/languages';
import { Seo, breadcrumbJsonLd } from '../lib/seo';
import { useUserData } from '../state/UserData';
import CodeBlock from '../components/CodeBlock';
import SnippetRow from '../components/SnippetRow';
import { Breadcrumbs, FavoriteButton } from '../components/ui';
import NotFound from './NotFound';

const sentence = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);

function OutputTable({ output }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line" tabIndex={0} role="group" aria-label="Result">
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
        <p className="mb-3 text-muted">Given this sample data:</p>
        <CodeBlock code={example.setup} language="sql" />
        {example.query ? (
          <>
            <p className="mb-3 mt-5 text-muted">After running the snippet, this query:</p>
            <CodeBlock code={example.query} language="sql" />
            <p className="mb-3 mt-5 text-muted">returns:</p>
          </>
        ) : (
          <p className="mb-3 mt-5 text-muted">The snippet returns:</p>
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
          <p className="mb-3 text-muted">Sample data{language === 'pyspark' ? ' (spark is your SparkSession)' : ''}:</p>
          <CodeBlock code={example.setup} language={prism} />
        </>
      )}
      {example.usage && (
        <>
          <p className={`mb-3 text-muted ${example.setup ? 'mt-5' : ''}`}>{example.setup ? 'Then run the snippet followed by:' : 'Run the snippet followed by:'}</p>
          <CodeBlock code={example.usage} language={prism} />
        </>
      )}
      <p className="mb-3 mt-5 text-muted">Output:</p>
      <CodeBlock code={example.output} language="text" title="Output" />
    </>
  );
}

const Section = ({ id, title, aside, children }) => (
  <section aria-labelledby={id} className="mt-10 sm:mt-12">
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 id={id} className="section-title scroll-mt-24">{title}</h2>
      {aside}
    </div>
    {children}
  </section>
);

// Google shows the page title on its own, so it always names the technology.
export const searchTitle = ({ title, language }) => {
  const label = languageLabel(language);
  return title.toLowerCase().includes(label.toLowerCase()) ? title : `${title} in ${label}`;
};

export default function SnippetPage() {
  const { language, slug } = useParams();
  const snippet = getSnippet(language, slug);
  const { recordCopy, recordView } = useUserData();

  useEffect(() => {
    if (snippet) recordView(snippet.id);
  }, [snippet?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (LANGUAGE_ALIASES[language]) return <Navigate replace to={`/snippets/${LANGUAGE_ALIASES[language]}/${slug}`} />;
  if (!snippet) {
    const merged = Object.values(mergedSnippets).find((m) => m.path === `/snippets/${language}/${slug}`);
    return merged ? <Navigate replace to={snippetPath(getSnippetById(merged.into))} /> : <NotFound />;
  }

  const related = relatedSnippets(snippet);
  const path = snippetPath(snippet);
  const label = languageLabel(snippet.language);
  const crumbs = [
    { name: 'Snippets', path: '/snippets' },
    { name: label, path: `/snippets/${snippet.language}` },
  ];

  const onCopy = () => {
    recordCopy(snippet.id);
    toast.success('Copied');
  };

  return (
    <div className="page py-6 sm:py-10">
      <Seo
        title={searchTitle(snippet)}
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
              about: label,
              keywords: snippet.tags.join(', '),
              publisher: { '@type': 'Organization', name: 'SnippetBase', url: SITE_URL },
            },
            breadcrumbJsonLd([{ name: 'Home', path: '/' }, ...crumbs, { name: snippet.title, path }]),
          ],
        }}
      />
      <article>
        <Breadcrumbs items={crumbs} />
        <header className="mb-6 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="page-title">{snippet.title}</h1>
            <p className="lead">{sentence(snippet.description)}</p>
          </div>
          <div className="shrink-0" data-print="hide"><FavoriteButton id={snippet.id} title={snippet.title} /></div>
        </header>

        <CodeBlock code={snippet.code} language={snippet.language} onCopy={onCopy} />
        {snippet.prerequisites.length > 0 && (
          <p className="reading mt-3 text-[15px] text-muted">
            <span className="font-medium text-fg">You need:</span> {snippet.prerequisites.map(sentence).join(' ')}
          </p>
        )}

        {snippet.explanation && (
          <Section id="how-it-works" title="How it works">
            <div className="reading space-y-4">
              {snippet.explanation.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
            </div>
          </Section>
        )}

        {snippet.example && (
          <Section id="example" title="Example">
            <Example snippet={snippet} />
          </Section>
        )}

        {snippet.gotchas.length > 0 && (
          <Section id="watch-out-for" title="Watch out for">
            <ul className="reading list-disc space-y-3 pl-5 marker:text-accent">
              {snippet.gotchas.map((g, i) => <li key={i} className="pl-1">{g}</li>)}
            </ul>
          </Section>
        )}

        {related.length > 0 && (
          <div data-print="hide">
            <Section id="related" title="Related" aside={<Link to={`/snippets/${snippet.language}`} className="link text-sm">All {label} snippets</Link>}>
              <ul className="divide-y divide-line border-y border-line">
                {related.map((s) => <SnippetRow key={s.id} snippet={s} headingLevel={3} />)}
              </ul>
            </Section>
          </div>
        )}
      </article>
    </div>
  );
}
