import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { snippetPath, shortTitle } from '../content';
import { FavoriteButton, LanguageBadge } from './ui';

export default function SnippetRow({ snippet, showLanguage = true }) {
  return (
    <li className="group relative flex items-start gap-3 rounded-xl border border-transparent px-4 py-3.5 transition-colors hover:border-line hover:bg-surface">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[15px] font-medium text-fg">
            <Link to={snippetPath(snippet)} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none group-focus-within:underline">
              {showLanguage ? snippet.title : shortTitle(snippet)}
            </Link>
          </h3>
          {snippet.status === 'verified' && (
            <ShieldCheck size={14} className="text-accent" aria-label="Verified" />
          )}
        </div>
        {snippet.description && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{snippet.description}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {showLanguage && <LanguageBadge language={snippet.language} />}
          {snippet.tags.slice(0, 3).map((t) => (
            <span key={t} className="font-mono text-[11px] text-subtle">#{t}</span>
          ))}
        </div>
      </div>
      <div className="relative z-10 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
        <FavoriteButton id={snippet.id} title={snippet.title} size="sm" />
      </div>
    </li>
  );
}
