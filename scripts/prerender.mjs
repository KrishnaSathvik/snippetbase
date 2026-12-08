// Renders every public route to static HTML after `vite build`, so each page
// has its own title, description, canonical URL, structured data and real
// content for crawlers, and returns a real 404 for unknown URLs.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const ssrEntry = path.join(root, 'dist-ssr', 'entry-server.js');

const { render, snippets, cheatSheets, languageList, snippetPath, cheatSheetPath, SITE_URL } = await import(pathToFileURL(ssrEntry).href);

const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
if (!template.includes('<!--app-html-->') || !template.includes('<!--app-head-->')) {
  throw new Error('dist/index.html is missing the prerender markers');
}

const fill = (url) => {
  const { html, head, headHtml } = render(url);
  const page = template
    .replace(/<!--app-head-->[\s\S]*?<!--\/app-head-->/, headHtml)
    .replace('<!--app-html-->', html);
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
  ['/fixes'],
  ['/comparisons'],
  ['/playground'],
  ['/library'],
];

const sitemap = [];
const seen = new Set();
for (const [url, lastmod] of routes) {
  if (seen.has(url)) throw new Error(`Duplicate route ${url}`);
  seen.add(url);
  const { page, head } = fill(url);
  if (head.canonical !== SITE_URL + url) throw new Error(`${url}: canonical is ${head.canonical} (page rendered as 404?)`);
  write(url === '/' ? 'index.html' : `${url.slice(1)}.html`, page);
  if (!head.noindex) sitemap.push({ loc: SITE_URL + url, lastmod });
}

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
write('robots.txt', `User-agent: *\nAllow: /\nDisallow: /library\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);

fs.rmSync(path.join(root, 'dist-ssr'), { recursive: true, force: true });
console.log(`Pre-rendered ${routes.length} pages (+404, legacy); sitemap has ${sitemap.length} URLs.`);
