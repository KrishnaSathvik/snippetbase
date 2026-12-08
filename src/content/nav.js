import { Bookmark, Code2, FileText, GitCompare, TerminalSquare, Wrench } from 'lucide-react';

export const NAV = [
  { to: '/snippets', label: 'Snippets', icon: Code2 },
  { to: '/cheat-sheets', label: 'Cheat Sheets', icon: FileText },
  { to: '/fixes', label: 'Fixes', icon: Wrench, soon: true },
  { to: '/comparisons', label: 'Comparisons', icon: GitCompare, soon: true },
  { to: '/playground', label: 'Playground', icon: TerminalSquare, soon: true },
  { to: '/library', label: 'My Library', icon: Bookmark },
];
