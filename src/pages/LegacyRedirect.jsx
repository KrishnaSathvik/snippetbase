import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { cheatSheetPath, getCheatSheetById, getSnippetById, snippetPath } from '../content';
import { useUserData } from '../state/UserData';
import NotFound from './NotFound';

// v1 URLs (/snippet/<random-id>, /cheat-sheet/<random-id>) only ever existed in
// the browser that generated them. Resolve them through the id map saved
// during migration; anything else is a 404.
export default function LegacyRedirect() {
  const { id } = useParams();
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
    return <NotFound title="This link is from the old SnippetBase">Links from the previous version used temporary IDs, so we can’t tell which page this was. Search for it instead; every snippet now has a permanent address.</NotFound>;
  }
  return <div className="min-h-[50vh]" aria-busy="true" />;
}
