import { useEffect, useState } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { cheatSheetPath, getCheatSheetById, getSnippetById, snippetPath } from '../content';
import { Seo } from '../lib/seo';
import { useUserData } from '../state/UserData';
import NotFound from './NotFound';

// v1 URLs (/snippet/<random-id>, /cheat-sheet/<random-id>) only ever existed in
// the browser that generated them. Resolve them through the id map saved
// during migration; anything else is a 404.
export default function LegacyRedirect() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const { ready, state } = useUserData();
  const [target, setTarget] = useState(undefined);

  useEffect(() => {
    if (!ready) return;
    const hit = state.legacyIds[id];
    let path = null;
    if (hit?.kind === 'snippet') path = getSnippetById(hit.id) && snippetPath(getSnippetById(hit.id));
    else if (hit?.kind === 'cheatsheet') path = getCheatSheetById(hit.id) && cheatSheetPath(getCheatSheetById(hit.id));
    else if (hit?.kind === 'personal') path = `/library?snippet=${hit.id}`;
    setTarget(path || null);
  }, [ready, id, state.legacyIds]);

  if (target) return <Navigate to={target} replace />;
  if (target === null) {
    return <NotFound title="This is an old link">We can’t tell which page it pointed to. Search for it, or start from one of these lists.</NotFound>;
  }
  return (
    <div className="min-h-[50vh]" aria-busy="true">
      <Seo title="Old link" path={pathname} noindex />
    </div>
  );
}
