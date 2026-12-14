import { Link } from 'react-router-dom';
import { snippets, cheatSheets, languageList, SITE_URL } from '../content';
import { Seo, breadcrumbJsonLd } from '../lib/seo';
import { Breadcrumbs, Container, PageHeader } from '../components/ui';

export default function About() {
  const crumbs = [{ name: 'Home', path: '/' }, { name: 'About', path: '/about' }];
  const reviewed = snippets.filter((s) => s.gotchas.length > 0).length;
  return (
    <Container>
      <Seo
        title="About SnippetBase"
        description={`What SnippetBase is: ${snippets.length} copy-ready code snippets and ${cheatSheets.length} cheat sheets for data engineering work, how examples are checked, and how your saved data is stored.`}
        path="/about"
        jsonLd={{
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'AboutPage', name: 'About SnippetBase', url: `${SITE_URL}/about` },
            { '@type': 'Organization', name: 'SnippetBase', url: SITE_URL, sameAs: ['https://github.com/KrishnaSathvik/snippetbase'] },
            breadcrumbJsonLd(crumbs),
          ],
        }}
      />
      <Breadcrumbs items={crumbs} />
      <PageHeader title="About SnippetBase" />
      <div className="max-w-2xl space-y-4 text-[15px] leading-relaxed text-muted [&_a]:text-accent-strong [&_a]:underline dark:[&_a]:text-accent [&_h2]:pt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-fg">
        <p>
          SnippetBase is a free reference of {snippets.length} code snippets and {cheatSheets.length} cheat sheets for
          everyday data engineering and backend work. Every snippet page has the code and what it does. {reviewed} of the
          snippets have been reviewed in full: they also explain how the code works, list what it needs to run where that
          matters, and cover the mistakes people usually make with it. The rest are older entries that are being brought
          up to the same standard.
        </p>
        <h2>What it covers</h2>
        <ul className="list-disc space-y-1 pl-5">
          {languageList.map((l) => (
            <li key={l.key}>
              <Link to={`/snippets/${l.key}`}>{l.label}</Link>: {l.blurb}
            </li>
          ))}
          <li>
            <Link to="/cheat-sheets">Cheat sheets</Link> for Git, Docker, Linux, regex, pandas, HTTP and more, each printable.
          </li>
        </ul>
        <h2>How examples are checked</h2>
        <p>
          Where a snippet has a sample input and output, the example is run before release: SQL on SQLite and DuckDB, Python
          in a clean interpreter, and PySpark on a local Spark session. The output shown on the page is what that run
          produced. Other databases and versions are listed as requirements only when the code depends on them.
        </p>
        <h2>Your data</h2>
        <p>
          There are no accounts. Saved snippets and your own code live in your browser, and{' '}
          <Link to="/library">My Library</Link> can export them to a file and import them again.
        </p>
        <h2>Source</h2>
        <p>
          The site and its content are on <a href="https://github.com/KrishnaSathvik/snippetbase" rel="noopener noreferrer">GitHub</a>.
          Corrections and suggestions are welcome there.
        </p>
      </div>
    </Container>
  );
}
