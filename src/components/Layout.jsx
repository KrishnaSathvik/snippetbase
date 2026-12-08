import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, Monitor, Moon, Search, Sun, X } from 'lucide-react';
import { NAV } from '../content/nav';
import { useTheme } from '../hooks/useTheme';
import { useSearchDialog } from './SearchDialog';
import { languageList } from '../content';


export function Logo({ className = '' }) {
  return (
    <Link to="/" className={`flex items-center gap-2 font-semibold tracking-tight text-fg ${className}`} aria-label="SnippetBase home">
      <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent font-mono text-[13px] font-bold text-on-accent" aria-hidden="true">
        {'{}'}
      </span>
      <span>SnippetBase</span>
    </Link>
  );
}

function ThemeToggle() {
  const { pref, cycle } = useTheme();
  const Icon = pref === 'dark' ? Moon : pref === 'light' ? Sun : Monitor;
  const label = pref ? `Theme: ${pref}. Change theme` : 'Change theme';
  return (
    <button type="button" onClick={cycle} className="btn-ghost h-9 w-9 p-0" aria-label={label} title={label}>
      <Icon size={17} />
    </button>
  );
}

// Full search field on wide screens; an icon on phones and on the home page,
// where the hero search is the main entry point.
function SearchField() {
  const { open } = useSearchDialog();
  return (
    <button
      type="button"
      onClick={open}
      className="group ml-4 hidden h-9 w-full max-w-sm items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-subtle transition hover:border-subtle/50 hover:text-muted sm:flex"
    >
      <Search size={15} className="shrink-0" />
      <span className="flex-1 truncate whitespace-nowrap text-left">Search snippets, commands, and examples…</span>
      <span className="flex items-center gap-0.5">
        <kbd className="kbd">⌘</kbd>
        <kbd className="kbd">K</kbd>
      </span>
    </button>
  );
}

function SearchIcon({ className = '' }) {
  const { open } = useSearchDialog();
  return (
    <button type="button" onClick={open} className={`btn-ghost h-9 w-9 p-0 ${className}`} aria-label="Search">
      <Search size={17} />
    </button>
  );
}

function NavItems({ onNavigate }) {
  return (
    <ul className="space-y-0.5">
      {NAV.map(({ to, label, icon: Icon }) => (
        <li key={to}>
          <NavLink
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
                isActive ? 'bg-accent/10 font-medium text-accent-strong dark:text-accent' : 'text-muted hover:bg-raised hover:text-fg'
              }`
            }
          >
            <Icon size={16} aria-hidden="true" />
            <span className="flex-1">{label}</span>
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

function SidebarContent({ onNavigate }) {
  return (
    <nav aria-label="Main" className="space-y-8">
      <div>
        <p className="eyebrow mb-2 px-2.5">Explore</p>
        <NavItems onNavigate={onNavigate} />
      </div>
      <div>
        <p className="eyebrow mb-2 px-2.5">Technologies</p>
        <ul className="space-y-0.5">
          {languageList.map((l) => (
            <li key={l.key}>
              <NavLink
                to={`/snippets/${l.key}`}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
                    isActive ? 'bg-raised font-medium text-fg' : 'text-muted hover:bg-raised hover:text-fg'
                  }`
                }
              >
                <span className="h-2 w-2 rounded-full" style={{ background: l.color }} aria-hidden="true" />
                <span className="flex-1">{l.label}</span>
                <span className="font-mono text-xs text-muted">{l.count}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

function MobileNav({ open, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
      <div className="absolute inset-0 animate-fade-in bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-slide-in flex-col overflow-y-auto border-r border-line bg-bg p-4">
        <div className="mb-6 flex items-center justify-between">
          <Logo />
          <button type="button" onClick={onClose} className="btn-ghost h-9 w-9 p-0" aria-label="Close navigation">
            <X size={18} />
          </button>
        </div>
        <SidebarContent onNavigate={onClose} />
      </div>
    </div>
  );
}

function Footer() {
  return (
    <footer className="mt-24 border-t border-line print:hidden">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-subtle sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>SnippetBase. Code snippets and cheat sheets.</p>
        <nav aria-label="Footer" className="flex gap-4">
          <Link to="/snippets" className="hover:text-fg">Snippets</Link>
          <Link to="/cheat-sheets" className="hover:text-fg">Cheat Sheets</Link>
          <Link to="/library" className="hover:text-fg">My Library</Link>
          <Link to="/about" className="hover:text-fg">About</Link>
          <a href="https://github.com/KrishnaSathvik/snippetbase" className="hover:text-fg" rel="noopener noreferrer" target="_blank">GitHub</a>
        </nav>
      </div>
    </footer>
  );
}

export default function Layout({ children }) {
  const [navOpen, setNavOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:shadow">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 print:hidden border-b border-line bg-bg/85 backdrop-blur supports-[backdrop-filter]:bg-bg/70">
        <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
          <button type="button" className="btn-ghost -ml-2 h-9 w-9 p-0 lg:hidden" onClick={() => setNavOpen(true)} aria-label="Open navigation">
            <Menu size={18} />
          </button>
          <Logo className="shrink-0 lg:w-[216px]" />
          {pathname !== '/' && <SearchField />}
          <div className="ml-auto flex items-center gap-1">
            <SearchIcon className={pathname === '/' ? '' : 'sm:hidden'} />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <MobileNav open={navOpen} onClose={() => setNavOpen(false)} />
      <div className="flex">
        <aside aria-label="Sections" className="sticky top-14 hidden print:!hidden h-[calc(100vh-3.5rem)] w-60 shrink-0 overflow-y-auto border-r border-line px-3 py-6 lg:block">
          <SidebarContent />
        </aside>
        <div className="min-w-0 flex-1">
          <main id="main" tabIndex={-1} className="outline-none">
            {children}
          </main>
          <Footer />
        </div>
      </div>
    </div>
  );
}
