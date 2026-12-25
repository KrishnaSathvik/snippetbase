import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Seo } from '../lib/seo';
import { useSearchDialog } from '../components/SearchDialog';
import { Container } from '../components/ui';

export default function NotFound({ title = 'Page not found', children }) {
  const { open } = useSearchDialog();
  return (
    <Container className="py-20 text-center">
      <Seo title={title} path="/404" noindex />
      <h1 className="page-title">{title}</h1>
      <p className="mx-auto mt-3 max-w-md text-muted">
        {children || 'This page doesn’t exist. Try a search, or start from one of these lists.'}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={open} className="btn-primary"><Search size={15} aria-hidden="true" /> Search</button>
        <Link to="/snippets" className="btn-secondary">Snippets</Link>
        <Link to="/cheat-sheets" className="btn-secondary">Cheat sheets</Link>
      </div>
    </Container>
  );
}
