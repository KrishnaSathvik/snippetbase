// Synchronous, SSR-safe syntax highlighting. Grammars are bundled statically so
// pre-rendered pages ship highlighted code and the browser does not need to
// re-highlight before the page is usable.
import Prism from 'prismjs';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-sql';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-yaml';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-docker';
import 'prismjs/components/prism-markdown';
import 'prismjs/components/prism-regex';
import { LANGUAGES } from '../content/languages';

const ALIASES = {
  js: 'javascript', javascript: 'javascript', ts: 'javascript', typescript: 'javascript', jsx: 'javascript',
  py: 'python', python: 'python', sql: 'sql', postgresql: 'sql', mysql: 'sql', jinja: 'sql',
  sh: 'bash', shell: 'bash', bash: 'bash', zsh: 'bash', console: 'bash',
  yml: 'yaml', yaml: 'yaml', json: 'json', docker: 'docker', dockerfile: 'docker',
  md: 'markdown', markdown: 'markdown', css: 'css', html: 'markup', xml: 'markup', regex: 'regex',
};

export const prismLanguage = (lang) => {
  const key = String(lang || '').toLowerCase();
  return LANGUAGES[key]?.prism || ALIASES[key] || 'text';
};

export const escapeHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// Always returns HTML-escaped markup: Prism encodes every token it emits, and
// unknown languages fall back to plain escaping. Raw code never reaches the DOM
// as HTML (v1 injected it unescaped while a grammar was still loading).
export const highlight = (code, lang) => {
  const grammar = Prism.languages[prismLanguage(lang)];
  return grammar ? Prism.highlight(code, grammar, prismLanguage(lang)) : escapeHtml(code);
};

export const tidyCode = (code) => {
  const lines = String(code || '').split('\n').map((l) => l.trimEnd());
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  return lines.join('\n');
};
