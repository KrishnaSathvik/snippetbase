import { useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Monitor, Moon, Sun } from 'lucide-react';
import { NAV } from '../content/nav';
import { useTheme } from '../hooks/useTheme';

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

function HeaderNav({ className = '' }) {
  return (
    <nav aria-label="Main" className={className}>
      <ul className="flex items-center gap-1">
        {NAV.map(({ to, label }) => (
          <li key={to}>
            <NavLink
              to={to}
              className={({ isActive }) =>
                `block whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm transition-colors sm:px-3 ${
                  isActive ? 'bg-accent/10 font-medium text-accent-strong dark:text-accent' : 'text-muted hover:bg-raised hover:text-fg'
                }`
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
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:shadow">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur print:hidden supports-[backdrop-filter]:bg-bg/70">
        <div className="page flex h-14 items-center gap-4 sm:gap-6">
          <Logo className="shrink-0" />
          <HeaderNav className="hidden sm:block" />
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>
        <HeaderNav className="page overflow-x-auto pb-3 sm:hidden" />
      </header>
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
    </div>
  );
}
