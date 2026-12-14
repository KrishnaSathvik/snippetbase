import { Link } from 'react-router-dom';
import { snippetPath } from '../content';
import { FavoriteButton, LanguageBadge } from './ui';

// Rows look the same on every list: full title, technology chip, and a save
// star that is always visible (touch and keyboard users can't hover).
export default function SnippetRow({ snippet, headingLevel = 2 }) {
  const Heading = `h${headingLevel}`;
  return (
    <li className="group relative flex items-start gap-3 px-3 py-3.5 transition-colors hover:bg-surface sm:px-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Heading className="text-[15px] font-medium text-fg">
            <Link to={snippetPath(snippet)} className="after:absolute after:inset-0 group-hover:text-accent focus-visible:outline-none group-focus-within:underline">
              {snippet.title}
            </Link>
          </Heading>
        </div>
        {snippet.description && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{snippet.description}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <LanguageBadge language={snippet.language} />
          {snippet.tags.slice(0, 3).map((t) => (
            <span key={t} className="font-mono text-[11px] text-subtle">#{t}</span>
          ))}
        </div>
      </div>
      <div className="relative z-10">
        <FavoriteButton id={snippet.id} title={snippet.title} size="sm" />
      </div>
    </li>
  );
}
