import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Command } from 'cmdk';
import { Search, X } from 'lucide-react';
import { createIndex, runSearch, SUGGESTED_QUERIES } from '../lib/search';
import { languageLabel } from '../content/languages';
import { useUserData } from '../state/UserData';

const SearchContext = createContext({ open: () => {} });
export const useSearchDialog = () => useContext(SearchContext);

const KIND_LABEL = { snippet: 'Snippet', cheatsheet: 'Cheat sheet', personal: 'Your snippet' };

function Dialog({ onClose }) {
  const navigate = useNavigate();
  const { state } = useUserData();
  const [query, setQuery] = useState('');
  const index = useMemo(() => createIndex(state.personal), [state.personal]);
  const results = useMemo(() => runSearch(index, query, { limit: 30 }), [index, query]);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const suggest = (s) => {
    setQuery(s);
    requestAnimationFrame(() => inputRef.current?.focus());
  };
  const [selected, setSelected] = useState('');

  const go = (path) => {
    onClose();
    navigate(path);
  };

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  // Strong matches (title, tags, description) grouped by type; entries that
  // only mention the words in their code come last, in their own group.
  const groups = [
    ...['snippet', 'cheatsheet', 'personal'].map((kind) => ({
      key: kind,
      heading: `${KIND_LABEL[kind]}s`,
      items: results.filter((r) => r.kind === kind && r.tier !== 'code'),
    })),
    { key: 'code', heading: 'Mentioned in the code', items: results.filter((r) => r.tier === 'code').slice(0, 5) },
  ].filter((g) => g.items.length);

  // Every new query starts at the top, with the best result selected.
  const firstValue = groups[0] ? `${groups[0].items[0].kind}:${groups[0].items[0].id}` : '';
  useEffect(() => {
    setSelected(query.trim() ? firstValue : '');
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [query, firstValue]);

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-3 pt-3 sm:px-4 sm:pt-[12vh]" role="presentation">
      <div className="absolute inset-0 animate-fade-in bg-black/60" onClick={onClose} />
      <Command
        label="Search SnippetBase"
        shouldFilter={false}
        loop
        value={selected}
        onValueChange={setSelected}
        className="relative w-full max-w-xl animate-pop-in overflow-hidden rounded-xl border border-line bg-surface shadow-2xl shadow-black/20"
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
      >
        <div className="flex items-center gap-2 border-b border-line pl-4 pr-2">
          <Search size={17} className="shrink-0 text-subtle" />
          <Command.Input
            ref={inputRef}
            autoFocus
            value={query}
            onValueChange={setQuery}
            placeholder="Search snippets and cheat sheets"
            className="h-14 w-full bg-transparent text-base text-fg placeholder:text-subtle focus:outline-none"
          />
          <button type="button" onClick={onClose} className="icon-btn" aria-label="Close search"><X size={18} aria-hidden="true" /></button>
        </div>
        <Command.List ref={listRef} className="max-h-[min(70vh,480px)] overflow-y-auto p-2">
          {query.trim() && (
            <Command.Empty className="px-3 py-8 text-center text-sm">
              <p className="font-medium text-fg">No results for “{query}”</p>
              <p className="mt-1 text-muted">Try fewer words, or one of these:</p>
              <p className="mt-4 flex flex-wrap justify-center gap-2">
                {SUGGESTED_QUERIES.slice(0, 4).map((s) => (
                  <button key={s} type="button" onClick={() => suggest(s)} className="pill">{s}</button>
                ))}
              </p>
            </Command.Empty>
          )}
          {!query.trim() && (
            <Command.Group heading="Popular searches" className="sb-cmd-group">
              {SUGGESTED_QUERIES.map((s) => (
                <Command.Item key={s} value={`suggest:${s}`} onSelect={() => suggest(s)} className="sb-cmd-item">
                  {s}
                </Command.Item>
              ))}
            </Command.Group>
          )}
          {groups.map((g) => (
            <Command.Group key={g.key} heading={g.heading} className="sb-cmd-group">
              {g.items.map((r) => {
                return (
                  <Command.Item key={`${r.kind}:${r.id}`} value={`${r.kind}:${r.id}`} onSelect={() => go(r.path)} className="sb-cmd-item">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{r.title}</span>
                      {r.description && <span className="block truncate text-[13px] text-muted">{r.description}</span>}
                    </span>
                    <span className="shrink-0 text-[13px] text-muted">{languageLabel(r.language)}</span>
                  </Command.Item>
                );
              })}
            </Command.Group>
          ))}
          {query.trim() && results.length >= 30 && (
            <Command.Item value="__all" onSelect={() => go(`/snippets?q=${encodeURIComponent(query)}`)} className="sb-cmd-item text-accent">
              See all results
            </Command.Item>
          )}
        </Command.List>
      </Command>
    </div>
  );
}

export function SearchProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    const onKey = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen((v) => !v);
      } else if (e.key === '/' && !typing) {
        e.preventDefault();
        setIsOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const value = useMemo(() => ({ open }), [open]);
  return (
    <SearchContext.Provider value={value}>
      {children}
      {isOpen && <Dialog onClose={close} />}
    </SearchContext.Provider>
  );
}
