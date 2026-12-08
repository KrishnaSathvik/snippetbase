import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, Copy, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import { getSnippet, relatedSnippets, snippetPath, SITE_URL } from '../content';
import { languageLabel } from '../content/languages';
import { Seo, breadcrumbJsonLd } from '../lib/seo';
import { useUserData } from '../state/UserData';
import CodeBlock, { copyText } from '../components/CodeBlock';
import SnippetRow from '../components/SnippetRow';
import { Breadcrumbs, FavoriteButton, LanguageBadge, VerifiedBadge } from '../components/ui';
import NotFound from './NotFound';

const sentence = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);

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
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{snippet.title}</h1>
          <p className="mt-2 text-[17px] leading-relaxed text-muted">{sentence(snippet.description)}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <LanguageBadge language={snippet.language} />
            {snippet.status === 'verified' && <VerifiedBadge verified={snippet.verified} />}
            {snippet.tags.map((t) => (
              <span key={t} className="font-mono text-xs text-subtle">#{t}</span>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary"
              onClick={async () => (await copyText(snippet.code)) && onCopy()}
            >
              <Copy size={15} /> Copy code
            </button>
            <FavoriteButton id={snippet.id} title={snippet.title} />
          </div>
        </header>

        <Section id="code" title="Code">
          <CodeBlock code={snippet.code} language={snippet.language} onCopy={onCopy} />
          {snippet.status !== 'verified' && (
            <p className="mt-3 flex items-start gap-2 text-sm text-subtle">
              <Info size={15} className="mt-0.5 shrink-0" />
              This snippet has not been through SnippetBase’s automated verification yet. Review it against your versions before running it in production.
            </p>
          )}
        </Section>

        {snippet.compatibility.length > 0 && (
          <p className="mt-4 text-sm text-subtle xl:hidden">
            Works with: <span className="text-muted">{snippet.compatibility.join(' · ')}</span>
          </p>
        )}

        {snippet.example && (
          <Section id="example" title="Example">
            <p className="mb-3 text-[15px] text-muted">Given this table:</p>
            <CodeBlock code={snippet.example.setup} language={snippet.language} title="Sample data" />
            <p className="mb-3 mt-5 text-[15px] text-muted">The query returns:</p>
            <OutputTable output={snippet.example.output} />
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
            <ul className="-mx-4 space-y-0.5">
              {related.map((s) => <SnippetRow key={s.id} snippet={s} />)}
            </ul>
          </Section>
        )}
      </article>

      <aside className="hidden w-56 shrink-0 xl:block">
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
                <dt className="eyebrow mb-1">Verified on</dt>
                <dd className="text-muted">{snippet.verified.engine}<br /><span className="text-subtle">{snippet.verified.date}</span></dd>
              </div>
            )}
            {snippet.compatibility.length > 0 && (
              <div>
                <dt className="eyebrow mb-1">Works with</dt>
                <dd className="flex flex-wrap gap-1">
                  {snippet.compatibility.map((c) => <span key={c} className="chip">{c}</span>)}
                </dd>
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
