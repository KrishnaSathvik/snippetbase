import { Link } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { languageColor, languageLabel } from '../content/languages';
import { useUserData } from '../state/UserData';

export function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-3 text-sm sm:mb-4">
      <ol className="flex flex-wrap items-center gap-1 text-subtle">
        {items.map((it, i) => (
          <li key={it.path} className={`items-center gap-1 ${i === items.length - 1 && i > 1 ? 'hidden sm:flex' : 'flex'}`}>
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

export const Container = ({ children, className = '' }) => (
  <div className={`page py-8 sm:py-10 ${className}`}>{children}</div>
);

export function CategorySelect({ value, onChange, options, label = 'Category' }) {
  return (
    <div className="relative w-full sm:w-60">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="input h-10 w-full cursor-pointer appearance-none pr-10"
      >
        <option value="all">All categories</option>
        {options.map((option) => (
          <option key={option.key} value={option.key}>
            {option.label} ({option.count})
          </option>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-subtle" aria-hidden="true" />
    </div>
  );
}

function pageItems(page, pageCount) {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const visible = [1, pageCount, page - 2, page - 1, page, page + 1, page + 2].filter((n) => n >= 1 && n <= pageCount);
  const sorted = [...new Set(visible)].sort((a, b) => a - b);
  const items = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) items.push(`gap-${n}`);
    items.push(n);
  });
  return items;
}

export function Pagination({ page, pageCount, onPage }) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-1">
      <button type="button" className="btn-ghost h-9 px-2.5" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft size={16} aria-hidden="true" />
        Previous
      </button>
      <ul className="flex items-center gap-1">
        {pageItems(page, pageCount).map((item) =>
          typeof item === 'string' ? (
            <li key={item} className="px-1 text-subtle" aria-hidden="true">…</li>
          ) : (
            <li key={item}>
              <button
                type="button"
                aria-current={item === page ? 'page' : undefined}
                onClick={() => onPage(item)}
                className={`grid h-9 min-w-9 place-items-center rounded-lg px-2 text-sm ${
                  item === page ? 'bg-accent font-medium text-on-accent' : 'text-muted hover:bg-raised hover:text-fg'
                }`}
              >
                {item}
              </button>
            </li>
          ),
        )}
      </ul>
      <button type="button" className="btn-ghost h-9 px-2.5" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>
        Next
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}
