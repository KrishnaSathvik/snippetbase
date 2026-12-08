import { Link } from 'react-router-dom';
import { Seo } from '../lib/seo';
import { Breadcrumbs, Container, PageHeader } from '../components/ui';

const PAGES = {
  fixes: {
    title: 'Fixes & Solutions',
    intro: 'Real error messages, what causes them, and tested fixes, starting with the errors data engineers hit most in SQL, Python and PySpark.',
    points: [
      'The exact error text, so you can find the page by pasting it',
      'What causes it, and how to confirm that is your problem',
      'A tested fix, with the versions it was tested on',
    ],
  },
  comparisons: {
    title: 'Comparisons',
    intro: 'Side-by-side answers for choices you make every week, with the same input run through both approaches.',
    points: ['ROW_NUMBER vs RANK vs DENSE_RANK', 'repartition vs coalesce', 'CTE vs subquery', 'pandas vs Polars for common operations'],
  },
  playground: {
    title: 'Code Playground',
    intro: 'Run SQL and Python snippets in your browser, against the same sample data the snippet pages show. Nothing is sent to a server.',
    points: ['SQL on an in-browser database', 'Python in a browser sandbox', 'Open any verified snippet straight into the editor'],
  },
};

export default function ComingSoon({ section }) {
  const page = PAGES[section];
  const path = `/${section}`;
  return (
    <Container>
      <Seo title={page.title} description={page.intro} path={path} noindex />
      <Breadcrumbs items={[{ name: 'Home', path: '/' }, { name: page.title, path }]} />
      <PageHeader eyebrow="Coming soon" title={page.title}>{page.intro}</PageHeader>
      <div className="card max-w-2xl p-6">
        <p className="font-medium">What this section will include</p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] text-muted marker:text-subtle">
          {page.points.map((p) => <li key={p}>{p}</li>)}
        </ul>
        <p className="mt-6 text-sm text-subtle">
          In the meantime, <Link to="/snippets" className="link">browse the snippets</Link> or{' '}
          <Link to="/cheat-sheets" className="link">the cheat sheets</Link>.
        </p>
      </div>
    </Container>
  );
}
