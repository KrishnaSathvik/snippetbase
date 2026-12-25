import { useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Moon, Search, Sun } from 'lucide-react';
import { NAV } from '../content/nav';
import { useTheme } from '../hooks/useTheme';
import { useSearchDialog } from './SearchDialog';

function Logo() {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight text-fg" aria-label="SnippetBase home">
      <span className="grid h-7 w-7 place-items-center rounded-md bg-accent font-mono text-[13px] font-bold text-on-accent" aria-hidden="true">
        {'{}'}
      </span>
      SnippetBase
    </Link>
  );
}

function ThemeToggle() {
  const { dark, toggle } = useTheme();
  const Icon = dark ? Sun : Moon;
  const label = dark ? 'Use light colors' : 'Use dark colors';
  return (
    <button type="button" onClick={toggle} className="icon-btn" aria-label={label} title={label}>
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}

function Nav({ className = '' }) {
  return (
    <nav aria-label="Main" className={className}>
      <ul className="flex items-center gap-5 sm:gap-6">
        {NAV.map(({ to, label }) => (
          <li key={to}>
            <NavLink
              to={to}
              className={({ isActive }) =>
                `block whitespace-nowrap py-2.5 text-sm transition-colors ${isActive ? 'font-medium text-fg' : 'text-muted hover:text-fg'}`
              }
            >
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function Layout({ children }) {
  const { pathname, hash } = useLocation();
  const { open } = useSearchDialog();
  // The home page has its own large search box.
  const isHome = pathname === '/';

  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="min-h-screen pb-16">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:shadow">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-bg print:hidden">
        <div className="page flex h-14 items-center gap-6 sm:gap-8">
          <Logo />
          <Nav className="hidden sm:block" />
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {!isHome && (
              <>
                <button type="button" onClick={open} className="search-box hidden h-9 w-48 text-sm sm:flex lg:w-64">
                  <Search size={16} aria-hidden="true" />
                  Search
                </button>
                <button type="button" onClick={open} className="icon-btn sm:hidden" aria-label="Search">
                  <Search size={18} aria-hidden="true" />
                </button>
              </>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>
      <div className="border-b border-line print:hidden sm:hidden">
        <Nav className="page" />
      </div>
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
    </div>
  );
}
