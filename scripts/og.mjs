// Social cards (Open Graph / Twitter) rendered at build time: satori lays out
// plain element objects into an SVG and resvg rasterises it to a 1200x630 PNG.
// One visual system for every page type: white, black and one blue,
// with the SnippetBase mark, the technology and a short code or contents preview.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const require = createRequire(import.meta.url);
const font = (pkg, file) => fs.readFileSync(path.join(path.dirname(require.resolve(`${pkg}/package.json`)), 'files', file));

const FONTS = [
  { name: 'Inter', weight: 400, style: 'normal', data: font('@fontsource/inter', 'inter-latin-400-normal.woff') },
  { name: 'Inter', weight: 600, style: 'normal', data: font('@fontsource/inter', 'inter-latin-600-normal.woff') },
  { name: 'Inter', weight: 700, style: 'normal', data: font('@fontsource/inter', 'inter-latin-700-normal.woff') },
  { name: 'Mono', weight: 400, style: 'normal', data: font('@fontsource/jetbrains-mono', 'jetbrains-mono-latin-400-normal.woff') },
];

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

// The site's light theme.
const C = {
  bg: '#FFFFFF',
  surface: '#FFFFFF',
  line: '#E2E2E6',
  fg: '#0A0A0C',
  muted: '#4E4E56',
  subtle: '#686871',
  accent: '#1D4ED8',
  codeBg: '#F7F7F8',
  codeLine: '#E2E2E6',
  code: '#18181B',
};

// Minimal element helper: satori takes React-like { type, props } objects.
const h = (type, style, ...children) => ({
  type,
  props: { style: type === 'div' ? { display: 'flex', ...style } : style, children: children.flat().filter((c) => c !== null && c !== false && c !== undefined) },
});

const LOGO = `data:image/svg+xml;base64,${Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#1D4ED8"/><path d="M12.5 9.5c-2 0-3 1-3 3v1.5c0 1-.6 1.6-1.6 1.6v.8c1 0 1.6.6 1.6 1.6v1.5c0 2 1 3 3 3M19.5 9.5c2 0 3 1 3 3v1.5c0 1 .6 1.6 1.6 1.6v.8c-1 0-1.6.6-1.6 1.6v1.5c0 2-1 3-3 3" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
).toString('base64')}`;

const clip = (s, n) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length <= n ? t : t.slice(0, t.lastIndexOf(' ', n - 1)).replace(/[,;:.\s]+$/, '') + '…';
};

const brand = (right) =>
  h(
    'div',
    { alignItems: 'center', justifyContent: 'space-between', width: '100%' },
    h('div', { alignItems: 'center', gap: 16 }, { type: 'img', props: { src: LOGO, width: 48, height: 48 } }, h('div', { fontSize: 30, fontWeight: 700, color: C.fg }, 'SnippetBase')),
    right || null,
  );

const pill = (label, size = 24) =>
  h('div', { padding: '8px 20px', border: `2px solid ${C.line}`, borderRadius: 14, fontSize: size, fontWeight: 600, color: C.fg }, label);

const footer = () => h('div', { width: '100%', fontSize: 24, color: C.subtle }, 'snippetbase.dev');

const frame = (...children) =>
  h(
    'div',
    {
      width: OG_WIDTH,
      height: OG_HEIGHT,
      boxSizing: 'border-box',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '56px 72px',
      backgroundColor: C.bg,
      fontFamily: 'Inter',
      color: C.fg,
    },
    ...children,
  );

const titleSize = (t) => (t.length > 56 ? 46 : t.length > 30 ? 54 : 64);

const heading = (title, description) =>
  h(
    'div',
    { flexDirection: 'column', gap: 14, maxWidth: 1040 },
    h('div', { fontSize: titleSize(title), fontWeight: 700, lineHeight: 1.1, letterSpacing: -1.5 }, clip(title, 90)),
    description ? h('div', { fontSize: 26, lineHeight: 1.4, color: C.muted }, clip(description, 110)) : null,
  );

const codePanel = (code) => {
  const lines = String(code || '')
    .replace(/\t/g, '  ')
    .split('\n')
    .filter((l) => l.trim())
    .slice(0, 3);
  return h(
    'div',
    { flexDirection: 'column', width: '100%', boxSizing: 'border-box', padding: '18px 24px', borderRadius: 16, border: `2px solid ${C.codeLine}`, backgroundColor: C.codeBg, fontFamily: 'Mono', fontSize: 21, lineHeight: 1.55, color: C.code, overflow: 'hidden' },
    lines.map((l) => {
      const text = l.length > 74 ? `${l.slice(0, 73)}…` : l;
      return h('div', { whiteSpace: 'pre' }, text);
    }),
  );
};

// --- Card types -----------------------------------------------------------

export const cards = {
  default: ({ technologies }) =>
    frame(
      brand(),
      h(
        'div',
        { flexDirection: 'column', gap: 20 },
        h('div', { fontSize: 84, fontWeight: 700, letterSpacing: -2.5, lineHeight: 1.05 }, 'Find the code you need.'),
        h('div', { fontSize: 34, color: C.muted }, 'Snippets and cheat sheets for SQL, Python, PySpark, and more.'),
      ),
      h('div', { gap: 14, flexWrap: 'wrap' }, technologies.slice(0, 6).map((t) => pill(t.label, 22))),
    ),

  snippet: ({ title, description, language, code }) =>
    frame(brand(pill(language)), heading(title, description), codePanel(code), footer()),

  cheatSheet: ({ title, description, category, sections }) =>
    frame(
      brand(pill(`${category} cheat sheet`)),
      heading(title, description),
      h(
        'div',
        { gap: 12, flexWrap: 'wrap', maxHeight: 112, overflow: 'hidden' },
        sections.slice(0, 6).map((s) => h('div', { padding: '8px 16px', borderRadius: 10, backgroundColor: C.surface, border: `2px solid ${C.line}`, fontSize: 21, color: C.muted }, clip(s, 34))),
      ),
      footer(),
    ),

  technology: ({ label, blurb, examples }) =>
    frame(
      brand(),
      h(
        'div',
        { flexDirection: 'column', gap: 20 },
        h('div', { fontSize: 92, fontWeight: 700, letterSpacing: -2.5 }, `${label} snippets`),
        h('div', { fontSize: 32, color: C.muted, maxWidth: 1000, lineHeight: 1.35 }, blurb),
      ),
      h('div', { flexDirection: 'column', gap: 10, fontSize: 26, color: C.muted }, examples.slice(0, 3).map((e) => h('div', {}, clip(e, 70)))),
      footer(),
    ),

  page: ({ title, description }) => frame(brand(), heading(title, description), footer()),
};

export async function renderCard(kind, data) {
  const svg = await satori(cards[kind](data), { width: OG_WIDTH, height: OG_HEIGHT, fonts: FONTS });
  return new Resvg(svg, { fitTo: { mode: 'width', value: OG_WIDTH } }).render().asPng();
}
