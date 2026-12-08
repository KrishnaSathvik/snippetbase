import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Command } from 'cmdk';
import { ArrowRight, Bookmark, Code2, FileText, Search, ShieldCheck, User } from 'lucide-react';
import { createIndex, runSearch, SUGGESTED_QUERIES } from '../lib/search';
import { languageLabel } from '../content/languages';
import { useUserData } from '../state/UserData';
import { NAV } from '../content/nav';

const SearchContext = createContext({ open: () => {} });
export const useSearchDialog = () => useContext(SearchContext);

const KIND_ICON = { snippet: Code2, cheatsheet: FileText, personal: User };
const KIND_LABEL = { snippet: 'Snippet', cheatsheet: 'Cheat sheet', personal: 'My snippet' };

function Dialog({ onClose }) {
  const navigate = useNavigate();
  const { state } = useUserData();
  const [query, setQuery] = useState('');
  const index = useMemo(() => createIndex(state.personal), [state.personal]);
  const results = useMemo(() => runSearch(index, query, { limit: 30 }), [index, query]);
  const listRef = useRef(null);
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
    { key: 'code', heading: 'Also mentioned in code', items: results.filter((r) => r.tier === 'code').slice(0, 5) },
  ].filter((g) => g.items.length);

  // Every new query starts at the top, with the best result selected.
  const firstValue = groups[0] ? `${groups[0].items[0].kind}:${groups[0].items[0].id}` : '';
  useEffect(() => {
    setSelected(query.trim() ? firstValue : '');
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [query, firstValue]);

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]" role="presentation">
      <div className="absolute inset-0 animate-fade-in bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <Command
        label="Search SnippetBase"
        shouldFilter={false}
        loop
        value={selected}
        onValueChange={setSelected}
        className="relative w-full max-w-xl animate-pop-in overflow-hidden rounded-xl border border-line bg-surface shadow-2xl shadow-black/30"
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
      >
        <div className="flex items-center gap-2 border-b border-line px-4">
          <Search size={17} className="shrink-0 text-subtle" />
          <Command.Input
            autoFocus
            value={query}
            onValueChange={setQuery}
            placeholder="Search snippets, commands, and examples…"
            className="h-12 w-full bg-transparent text-[15px] text-fg placeholder:text-subtle focus:outline-none"
          />
          <kbd className="kbd">Esc</kbd>
        </div>
        <Command.List ref={listRef} className="max-h-[min(60vh,440px)] overflow-y-auto p-2">
          {query.trim() && (
            <Command.Empty className="px-3 py-8 text-center text-sm">
              <p className="font-medium text-fg">No results for “{query}”</p>
              <p className="mt-1 text-subtle">Check the spelling, use fewer words, or try one of these:</p>
              <p className="mt-3 flex flex-wrap justify-center gap-1.5">
                {SUGGESTED_QUERIES.slice(0, 4).map((s) => (
                  <button key={s} type="button" onClick={() => setQuery(s)} className="chip hover:border-accent/50 hover:text-fg">{s}</button>
                ))}
              </p>
            </Command.Empty>
          )}
          {!query.trim() && (
            <Command.Group heading="Try searching for" className="sb-cmd-group">
              {SUGGESTED_QUERIES.map((s) => (
                <Command.Item key={s} value={`suggest:${s}`} onSelect={() => setQuery(s)} className="sb-cmd-item">
                  <Search size={16} className="text-subtle" />
                  <span className="flex-1">{s}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
          {!query.trim() && (
            <Command.Group heading="Go to" className="sb-cmd-group">
              {NAV.map((n) => (
                <Command.Item key={n.to} value={n.to} onSelect={() => go(n.to)} className="sb-cmd-item">
                  <n.icon size={16} className="text-subtle" />
                  <span className="flex-1">{n.label}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
          {groups.map((g) => (
            <Command.Group key={g.key} heading={g.heading} className="sb-cmd-group">
              {g.items.map((r) => {
                const Icon = KIND_ICON[r.kind] || Bookmark;
                return (
                  <Command.Item key={`${r.kind}:${r.id}`} value={`${r.kind}:${r.id}`} onSelect={() => go(r.path)} className="sb-cmd-item">
                    <Icon size={16} className="shrink-0 text-subtle" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate">{r.title}</span>
                        {r.tested && <ShieldCheck size={13} className="shrink-0 text-accent" aria-label="Tested" />}
                      </span>
                      {r.description && <span className="block truncate text-xs text-subtle">{r.description}</span>}
                      {r.matchedIn?.length > 0 && (
                        <span className="block truncate text-[11px] text-subtle/80">Matched in {r.matchedIn.join(', ')}</span>
                      )}
                    </span>
                    <span className="shrink-0 rounded bg-raised px-1.5 py-0.5 text-[11px] text-muted">{languageLabel(r.language)}</span>
                  </Command.Item>
                );
              })}
            </Command.Group>
          ))}
          {query.trim() && results.length > 0 && (
            <Command.Item value="__all" onSelect={() => go(`/snippets?q=${encodeURIComponent(query)}`)} className="sb-cmd-item text-muted">
              <ArrowRight size={16} className="text-subtle" />
              See all matching snippets
            </Command.Item>
          )}
        </Command.List>
        <div className="flex items-center gap-4 border-t border-line px-4 py-2 text-xs text-subtle">
          <span className="flex items-center gap-1"><kbd className="kbd">↑</kbd><kbd className="kbd">↓</kbd> navigate</span>
          <span className="flex items-center gap-1"><kbd className="kbd">↵</kbd> open</span>
          <span className="ml-auto hidden sm:inline">Tip: press <kbd className="kbd">/</kbd> anywhere to search</span>
        </div>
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
