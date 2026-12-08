import { useEffect, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Printer } from 'lucide-react';
import { cheatSheets, cheatSheetPath, getCheatSheet, SITE_URL } from '../content';
import { languageLabel } from '../content/languages';
import { Seo, breadcrumbJsonLd } from '../lib/seo';
import { useUserData } from '../state/UserData';
import Markdown, { headingsOf, lexMarkdown } from '../components/Markdown';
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
    return rest;
  }, [sheet]);

  useEffect(() => {
    if (sheet) recordView(sheet.id);
  }, [sheet?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!sheet) return <NotFound />;

  const toc = headingsOf(tokens);
  const path = cheatSheetPath(sheet);
  const crumbs = [{ name: 'Cheat Sheets', path: '/cheat-sheets' }, { name: sheet.title, path }];
  const more = cheatSheets.filter((c) => c.category === sheet.category && c.id !== sheet.id).slice(0, 4);

  return (
    <div className="page py-8 sm:py-10">
      <Seo
        title={/cheat sheet/i.test(sheet.title) ? sheet.title : `${sheet.title} — Cheat Sheet`}
        description={`${sheet.description}. A printable quick reference in ${toc.length} sections, with copy-ready examples.`}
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
            breadcrumbJsonLd([{ name: 'Home', path: '/' }, ...crumbs]),
          ],
        }}
      />
      <article className="min-w-0">
        <div data-print="hide"><Breadcrumbs items={crumbs} /></div>
        <header className="mb-8 border-b border-line pb-6">
          <p className="eyebrow mb-2">{languageLabel(sheet.category)} cheat sheet</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{sheet.title}</h1>
          <p className="mt-2 text-[17px] leading-relaxed text-muted">{sheet.description}</p>
          <div className="mt-5 flex flex-wrap gap-2" data-print="hide">
            <FavoriteButton id={sheet.id} title={sheet.title} />
            <button type="button" className="btn-secondary" onClick={() => window.print()}>
              <Printer size={15} /> Print
            </button>
          </div>
          <p className="mt-4 hidden text-xs text-subtle print:block">{SITE_URL}{path}</p>
        </header>
        <Markdown
          tokens={tokens}
          onCopy={() => {
            recordCopy(sheet.id);
            toast.success('Copied to clipboard');
          }}
        />
        {more.length > 0 && (
          <section className="mt-14 border-t border-line pt-8" data-print="hide">
            <h2 className="mb-4 text-lg font-semibold">More {languageLabel(sheet.category)} cheat sheets</h2>
            <ul className="space-y-2">
              {more.map((c) => (
                <li key={c.id}><Link to={cheatSheetPath(c)} className="link">{c.title}</Link></li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </div>
  );
}
