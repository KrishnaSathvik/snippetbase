import { Link } from 'react-router-dom';
import { ChevronRight, ShieldCheck, Star } from 'lucide-react';
import { languageColor, languageLabel } from '../content/languages';
import { useUserData } from '../state/UserData';

export function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-sm">
      <ol className="flex flex-wrap items-center gap-1 text-subtle">
        {items.map((it, i) => (
          <li key={it.path} className="flex items-center gap-1">
            {i > 0 && <ChevronRight size={14} aria-hidden="true" />}
            {i < items.length - 1 ? (
              <Link to={it.path} className="hover:text-fg">{it.name}</Link>
            ) : (
              <span aria-current="page" className="text-muted">{it.name}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function LanguageBadge({ language }) {
  return (
    <span className="chip">
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: languageColor(language) }} aria-hidden="true" />
      {languageLabel(language)}
    </span>
  );
}

export function VerifiedBadge({ verified }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent-strong dark:text-accent"
      title={verified ? `Tested on ${verified.engines.join(', ')} (${verified.date})` : 'Tested'}
    >
      <ShieldCheck size={13} aria-hidden="true" /> Tested
    </span>
  );
}

export function FavoriteButton({ id, title, size = 'md' }) {
  const { isFavorite, toggleFavorite, ready } = useUserData();
  const on = ready && isFavorite(id);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite(id);
      }}
      aria-pressed={on}
      aria-label={on ? `Remove ${title} from library` : `Save ${title} to library`}
      title={on ? 'Saved to My Library' : 'Save to My Library'}
      className={
        size === 'sm'
          ? `grid h-8 w-8 place-items-center rounded-md transition-colors ${on ? 'text-amber' : 'text-subtle hover:bg-raised hover:text-fg'}`
          : `btn-secondary ${on ? 'text-amber' : ''}`
      }
    >
      <Star size={size === 'sm' ? 16 : 15} fill={on ? 'currentColor' : 'none'} aria-hidden="true" />
      {size !== 'sm' && <span>{on ? 'Saved' : 'Save'}</span>}
    </button>
  );
}

export function PageHeader({ eyebrow, title, children, actions }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        {children && <p className="mt-2 text-[15px] leading-relaxed text-muted">{children}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  );
}

export const Container = ({ children, wide = false, className = '' }) => (
  <div className={`mx-auto ${wide ? 'max-w-6xl' : 'max-w-5xl'} px-4 py-8 sm:px-6 sm:py-10 ${className}`}>{children}</div>
);
