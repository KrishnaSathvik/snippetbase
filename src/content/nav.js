import { Bookmark, Code2, FileText } from 'lucide-react';

// Only sections with real content appear in navigation. Fixes, Comparisons
// and Playground are on the roadmap (see README) and get added here when they
// have something useful to show.
export const NAV = [
  { to: '/snippets', label: 'Snippets', icon: Code2 },
  { to: '/cheat-sheets', label: 'Cheat Sheets', icon: FileText },
  { to: '/library', label: 'My Library', icon: Bookmark },
];
