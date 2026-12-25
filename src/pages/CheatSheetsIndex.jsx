import { cheatSheets, cheatSheetPath } from '../content';
import { Seo, breadcrumbJsonLd } from '../lib/seo';
import { Row } from '../components/SnippetRow';
import { Container, PageHeader } from '../components/ui';

// Sheets are grouped by what they are for; a category that isn't listed lands
// in the last group, so a new sheet always shows up.
const GROUPS = [
  { title: 'SQL', categories: ['sql'] },
  { title: 'Python', categories: ['python', 'pandas', 'numpy'] },
  { title: 'Data tools', categories: ['pyspark', 'databricks', 'dbt', 'airflow', 'kafka', 'mongodb'] },
  { title: 'AI and machine learning', categories: ['ai'] },
  { title: 'Command line and tools', categories: ['git', 'linux', 'bash', 'docker', 'vscode', 'regex'] },
  { title: 'Web and formats', categories: null },
];
const listed = new Set(GROUPS.flatMap((g) => g.categories || []));
const sheetsIn = (group) =>
  cheatSheets
    .filter((c) => (group.categories ? group.categories.includes(c.category) : !listed.has(c.category)))
    .sort((a, b) => a.title.localeCompare(b.title));

export default function CheatSheetsIndex() {
  const crumbs = [{ name: 'Home', path: '/' }, { name: 'Cheat sheets', path: '/cheat-sheets' }];
  return (
    <Container>
      <Seo
        title="Developer cheat sheets"
        description={`${cheatSheets.length} quick-reference cheat sheets: SQL, PySpark, pandas, Git, Docker, Linux, regex, HTTP and more.`}
        path="/cheat-sheets"
        jsonLd={{ '@context': 'https://schema.org', ...breadcrumbJsonLd(crumbs) }}
      />
      <PageHeader title="Cheat sheets">Syntax and commands to keep open while you work.</PageHeader>
      {GROUPS.map((g) => (
        <section key={g.title} className="mb-10">
          <h2 className="section-title mb-3">{g.title}</h2>
          <ul className="divide-y divide-line border-y border-line">
            {sheetsIn(g).map((c) => <Row key={c.id} to={cheatSheetPath(c)} title={c.title} text={c.description} headingLevel={3} />)}
          </ul>
        </section>
      ))}
    </Container>
  );
}
