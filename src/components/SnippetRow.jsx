import { Link } from 'react-router-dom';
import { snippetPath } from '../content';
import { FavoriteButton } from './ui';

// A row in a list: what it is and what it does. The whole row is the link.
export default function SnippetRow({ snippet, headingLevel = 2, removable = false }) {
  return <Row to={snippetPath(snippet)} title={snippet.title} text={snippet.description} id={removable ? snippet.id : null} headingLevel={headingLevel} />;
}

export function Row({ to, title, text, id = null, headingLevel = 2 }) {
  const Heading = `h${headingLevel}`;
  return (
    <li className="group relative flex items-start gap-3 py-4">
      <div className="min-w-0 flex-1">
        <Heading className="font-medium text-fg">
          <Link to={to} className="after:absolute after:inset-0 group-hover:text-accent group-hover:underline">{title}</Link>
        </Heading>
        {text && <p className="mt-0.5 text-[15px] leading-relaxed text-muted">{text}</p>}
      </div>
      {id && (
        <div className="relative z-10">
          <FavoriteButton id={id} title={title} compact />
        </div>
      )}
    </li>
  );
}
