import { useEffect, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Printer } from 'lucide-react';
import { cheatSheets, cheatSheetPath, getCheatSheet, SITE_URL } from '../content';
import { languageLabel } from '../content/languages';
import { Seo, breadcrumbJsonLd } from '../lib/seo';
import { useUserData } from '../state/UserData';
import Markdown, { headingsOf, lexMarkdown } from '../components/Markdown';
import { Row } from '../components/SnippetRow';
import { Breadcrumbs, FavoriteButton } from '../components/ui';
import NotFound from './NotFound';

export default function CheatSheetPage() {
  const { slug } = useParams();
  const sheet = getCheatSheet(slug);
  const { recordCopy, recordView } = useUserData();

  // Drop the leading "# Title" and the intro line that repeats the description:
  // the page header already shows both.
  const tokens = useMemo(() => {
    if (!sheet) return [];
    const all = lexMarkdown(sheet.content);
    const firstH1 = all.findIndex((t) => t.type === 'heading' && t.depth === 1);
    const rest = firstH1 === -1 ? all : [...all.slice(0, firstH1), ...all.slice(firstH1 + 1)];
    const firstPara = rest.findIndex((t) => t.type === 'paragraph');
    if (firstPara !== -1 && firstPara < 3) {
      const text = rest[firstPara].text.toLowerCase().trim();
      const desc = sheet.description.toLowerCase();
      if (text === desc || (text.length > 10 && (desc.includes(text) || text.includes(desc)))) rest.splice(firstPara, 1);
    }
    while (rest.length && (rest[0].type === 'space' || rest[0].type === 'hr')) rest.shift();
    return rest;
  }, [sheet]);

  useEffect(() => {
    if (sheet) recordView(sheet.id);
  }, [sheet?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!sheet) return <NotFound />;

  const toc = headingsOf(tokens);
  const path = cheatSheetPath(sheet);
  const crumbs = [{ name: 'Cheat sheets', path: '/cheat-sheets' }];
  const more = cheatSheets.filter((c) => c.category === sheet.category && c.id !== sheet.id).slice(0, 4);

  const contents = toc.map((h) => (
    <li key={h.id}><a href={`#${h.id}`} className="block py-1.5 text-sm text-muted hover:text-fg hover:underline">{h.text}</a></li>
  ));

  return (
    <div className="page py-6 sm:py-10">
      <Seo
        title={/cheat sheet/i.test(sheet.title) ? sheet.title : `${sheet.title} cheat sheet`}
        description={`${sheet.description}. ${toc.length} sections with examples you can copy.`}
        path={path}
        type="article"
        jsonLd={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'TechArticle',
              headline: sheet.title,
              description: sheet.description,
              url: SITE_URL + path,
              datePublished: sheet.createdAt,
              dateModified: sheet.updatedAt,
              about: languageLabel(sheet.category),
              publisher: { '@type': 'Organization', name: 'SnippetBase', url: SITE_URL },
            },
            breadcrumbJsonLd([{ name: 'Home', path: '/' }, ...crumbs, { name: sheet.title, path }]),
          ],
        }}
      />
      <Breadcrumbs items={crumbs} />
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
        <div>
          <h1 className="page-title">{sheet.title}</h1>
          <p className="lead">{sheet.description}</p>
        </div>
        <div className="flex shrink-0 gap-2" data-print="hide">
          <FavoriteButton id={sheet.id} title={sheet.title} />
          <button type="button" className="btn-secondary" onClick={() => window.print()}>
            <Printer size={15} aria-hidden="true" /> Print
          </button>
        </div>
      </header>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_200px] lg:gap-12">
        <aside className="mb-8 lg:order-last lg:mb-0" data-print="hide">
          <details className="rounded-lg border border-line lg:hidden">
            <summary className="cursor-pointer px-4 py-3 font-medium">On this page</summary>
            <ul className="border-t border-line px-4 py-2">{contents}</ul>
          </details>
          <nav aria-label="On this page" className="sticky top-24 hidden max-h-[calc(100vh-8rem)] overflow-y-auto lg:block">
            <p className="mb-2 text-sm font-medium">On this page</p>
            <ul>{contents}</ul>
          </nav>
        </aside>
        <article className="min-w-0">
        <Markdown
          tokens={tokens}
          onCopy={() => {
            recordCopy(sheet.id);
            toast.success('Copied');
          }}
        />
        {more.length > 0 && (
          <section className="mt-14 border-t border-line pt-8" data-print="hide">
            <h2 className="section-title mb-3">Related</h2>
            <ul className="divide-y divide-line border-y border-line">
              {more.map((c) => <Row key={c.id} to={cheatSheetPath(c)} title={c.title} text={c.description} headingLevel={3} />)}
            </ul>
          </section>
        )}
        </article>
      </div>
    </div>
  );
}
