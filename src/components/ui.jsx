import { Link } from 'react-router-dom';
import { ChevronRight, Star } from 'lucide-react';
import { languageList } from '../content';
import { useUserData } from '../state/UserData';

// The way back up. The page's own name is its heading, so it isn't repeated here.
export function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-sm" data-print="hide">
      <ol className="flex flex-wrap items-center gap-1 text-muted">
        {items.map((it, i) => (
          <li key={it.path} className="flex items-center gap-1">
            {i > 0 && <ChevronRight size={14} className="text-subtle" aria-hidden="true" />}
            <Link to={it.path} className="py-1 hover:text-fg hover:underline">{it.name}</Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function FavoriteButton({ id, title, compact = false }) {
  const { isFavorite, toggleFavorite, ready } = useUserData();
  const on = ready && isFavorite(id);
  return (
    <button
      type="button"
      onClick={() => toggleFavorite(id)}
      aria-pressed={on}
      aria-label={on ? `Remove ${title} from your saved items` : `Save ${title}`}
      className={compact ? 'icon-btn' : 'btn-secondary'}
    >
      <Star size={compact ? 18 : 15} className={on ? 'text-accent' : ''} fill={on ? 'currentColor' : 'none'} aria-hidden="true" />
      {!compact && <span>{on ? 'Saved' : 'Save'}</span>}
    </button>
  );
}

export function PageHeader({ title, children }) {
  return (
    <header className="mb-6">
      <h1 className="page-title">{title}</h1>
      {children && <p className="lead">{children}</p>}
    </header>
  );
}

export const Container = ({ children, className = '' }) => (
  <div className={`page py-8 sm:py-10 ${className}`}>{children}</div>
);

// One row of technologies, as ordinary links. `current` is null on /snippets.
export function TechnologyRow({ current = null }) {
  const items = [{ key: null, label: 'All', to: '/snippets' }, ...languageList.map((l) => ({ ...l, to: `/snippets/${l.key}` }))];
  return (
    <nav aria-label="Technologies" className="mb-6">
      <ul className="flex flex-wrap gap-2">
        {items.map((it) => (
          <li key={it.label}>
            <Link to={it.to} aria-current={it.key === current ? 'page' : undefined} className="pill">{it.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
