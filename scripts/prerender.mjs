// Renders every public route to static HTML after `vite build`, so each page
// has its own title, description, canonical URL, structured data and real
// content for crawlers, and returns a real 404 for unknown URLs.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { renderCard } from './og.mjs';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const ssrEntry = path.join(root, 'dist-ssr', 'entry-server.js');

const { render, snippets, cheatSheets, languageList, snippetPath, cheatSheetPath, SITE_URL, languageLabel } = await import(pathToFileURL(ssrEntry).href);

const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
if (!template.includes('<!--app-html-->') || !template.includes('<!--app-head-->')) {
  throw new Error('dist/index.html is missing the prerender markers');
}

// The replacements are functions because code on the page can hold "$'" or
// "$&", which replace() would otherwise expand.
const fill = (url) => {
  const { html, head, headHtml } = render(url);
  const page = template
    .replace(/<!--app-head-->[\s\S]*?<!--\/app-head-->/, () => headHtml)
    .replace('<!--app-html-->', () => html);
  return { page, head };
};

const write = (file, content) => {
  const out = path.join(dist, file);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, content);
};

const latest = (items) => items.map((i) => i.updatedAt || i.createdAt).filter(Boolean).sort().at(-1);

// [url, lastmod]
const routes = [
  ['/', latest(snippets)],
  ['/snippets', latest(snippets)],
  ...languageList.map((l) => [`/snippets/${l.key}`, latest(snippets.filter((s) => s.language === l.key))]),
  ...snippets.map((s) => [snippetPath(s), s.updatedAt]),
  ['/cheat-sheets', latest(cheatSheets)],
  ...cheatSheets.map((c) => [cheatSheetPath(c), c.updatedAt]),
  ['/library'],
];

const sitemap = [];
const seen = new Set();
const heads = [];
for (const [url, lastmod] of routes) {
  if (seen.has(url)) throw new Error(`Duplicate route ${url}`);
  seen.add(url);
  const { page, head } = fill(url);
  if (head.canonical !== SITE_URL + url) throw new Error(`${url}: canonical is ${head.canonical} (page rendered as 404?)`);
  write(url === '/' ? 'index.html' : `${url.slice(1)}.html`, page);
  heads.push({ url, head });
  if (!head.noindex) sitemap.push({ loc: SITE_URL + url, lastmod });
}

// Every indexable page needs its own title and description.
const indexable = heads.filter((p) => !p.head.noindex);
for (const field of ['title', 'description']) {
  const byValue = new Map();
  for (const { url, head } of indexable) {
    if (!head[field] || head[field].length < 20) throw new Error(`${url}: ${field} is missing or too short`);
    if (byValue.has(head[field])) throw new Error(`Duplicate ${field} on ${url} and ${byValue.get(head[field])}: ${head[field]}`);
    byValue.set(head[field], url);
  }
}

// --- Social cards (1200x630), one per indexable page -----------------------
const t0 = Date.now();
const language = Object.fromEntries(languageList.map((l) => [l.key, l]));
const card = async (url, kind, data) => {
  const out = url === '/' ? 'og/default.png' : `og${url}.png`;
  write(out, await renderCard(kind, data));
};
const sectionsOf = (md) => [...String(md).matchAll(/^## +(.+)$/gm)].map((m) => m[1].replace(/[*`_]/g, '').trim());
const pageCopy = Object.fromEntries(heads.map(({ url, head }) => [url, head]));
const titleOnly = (t) => t.replace(/ \| SnippetBase$/, '');

await card('/', 'default', { technologies: languageList });
for (const url of ['/snippets', '/cheat-sheets']) {
  await card(url, 'page', { title: titleOnly(pageCopy[url].title), description: pageCopy[url].description });
}
for (const l of languageList) {
  const list = snippets.filter((s) => s.language === l.key);
  await card(`/snippets/${l.key}`, 'technology', { ...l, examples: list.slice(0, 3).map((s) => s.title) });
}
for (const s of snippets) {
  const l = language[s.language];
  await card(snippetPath(s), 'snippet', { title: s.title, description: s.description, language: l.label, code: s.code });
}
for (const c of cheatSheets) {
  await card(cheatSheetPath(c), 'cheatSheet', { title: c.title, description: c.description, category: languageLabel(c.category), sections: sectionsOf(c.content) });
}
for (const { url, head } of heads) {
  const file = path.join(dist, new URL(head.image).pathname);
  if (!fs.existsSync(file)) throw new Error(`${url}: social image ${head.image} was not generated`);
}
const ogMs = Date.now() - t0;

// Every page in the sitemap must be reachable from the home page by plain
// links in the HTML, because search engines don't press buttons.
const linksOf = (url) => {
  const file = path.join(dist, url === '/' ? 'index.html' : `${url.slice(1)}.html`);
  if (!fs.existsSync(file)) throw new Error(`Link to a page that doesn't exist: ${url}`);
  return [...fs.readFileSync(file, 'utf8').matchAll(/<a [^>]*href="(\/[^"#?]*)/g)].map((m) => m[1]);
};
const reached = new Set(['/']);
for (const url of reached) for (const link of linksOf(url)) reached.add(link);
const orphans = indexable.map((p) => p.url).filter((url) => !reached.has(url));
if (orphans.length) throw new Error(`No link leads to: ${orphans.join(', ')}`);

// Unknown URLs: Vercel serves 404.html with a 404 status.
write('404.html', fill('/__not-found__').page);
// Old random-id links are rewritten to this shell, which resolves them in the browser.
write('legacy.html', fill('/snippet/legacy').page);

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.map((u) => `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`;
write('sitemap.xml', xml);
// Search engines and AI assistants are welcome. Crawlers that match a named
// group ignore the * group, so the named group repeats the /library rule.
// To opt out of AI *training* while staying in AI search, move GPTBot and
// ClaudeBot (and Google-Extended, Applebot-Extended) into a group with
// "Disallow: /". OAI-SearchBot, Claude-SearchBot and PerplexityBot are the
// search crawlers; ChatGPT-User and Claude-User fetch pages a person asked for.
write(
  'robots.txt',
  `User-agent: *
Allow: /
Disallow: /library

User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: GPTBot
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: ClaudeBot
User-agent: PerplexityBot
Allow: /
Disallow: /library

Sitemap: ${SITE_URL}/sitemap.xml
`,
);

// llms.txt (https://llmstxt.org): a plain Markdown map of the site for AI tools.
const md = (s) => String(s).replace(/\s+/g, ' ').trim();
const sentence = (s) => (/[.!?]$/.test(md(s)) ? md(s) : `${md(s)}.`);
write(
  'llms.txt',
  `# SnippetBase

> Copy-ready code snippets and cheat sheets for data engineering work: SQL, Python, PySpark, dbt, Airflow, Databricks, Kafka and Docker. Each of the ${snippets.length} snippet pages has the code, how it works, what it needs and what to watch out for, and many include a sample input and the output it produces.

All pages are static HTML. Snippet URLs follow ${SITE_URL}/snippets/<technology>/<slug>.

## Technologies

${languageList.map((l) => `- [${l.label} snippets](${SITE_URL}/snippets/${l.key}): ${sentence(l.blurb)}`).join('\n')}

## Cheat sheets

${cheatSheets.map((c) => `- [${md(c.title)}](${SITE_URL}${cheatSheetPath(c)}): ${sentence(c.description)}`).join('\n')}

## Snippets

${languageList
  .map((l) => `### ${l.label}\n\n${snippets.filter((s) => s.language === l.key).map((s) => `- [${md(s.title)}](${SITE_URL}${snippetPath(s)}): ${sentence(s.description)}`).join('\n')}`)
  .join('\n\n')}

## Optional

- [Sitemap](${SITE_URL}/sitemap.xml)
`,
);

fs.rmSync(path.join(root, 'dist-ssr'), { recursive: true, force: true });
console.log(`Pre-rendered ${routes.length} pages (+404, legacy); sitemap has ${sitemap.length} URLs; ${indexable.length} social cards in ${(ogMs / 1000).toFixed(1)}s.`);
