import { createContext, useContext, useEffect } from 'react';
import { SITE_NAME, SITE_URL } from '../content';

// During pre-rendering a collector is provided and <Seo> records the page's
// metadata into it; scripts/prerender.mjs writes that into the HTML <head>.
// In the browser <Seo> updates the document head after client navigation.
export const HeadContext = createContext(null);

const DEFAULT_DESCRIPTION =
  'Practical, copy-ready code snippets and cheat sheets for SQL, Python, PySpark, dbt, Airflow, Kafka and Docker.';

// Search results show ~155 characters; cut at a word boundary.
export const clampDescription = (s, max = 158) => {
  const text = String(s).replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.\s]+$/, '') + '…';
};

export const buildHead = ({ title, description = DEFAULT_DESCRIPTION, path = '/', noindex = false, type = 'website', jsonLd }) => {
  description = clampDescription(description);
  const fullTitle = title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} — Practical code snippets and cheat sheets for developers`;
  return { title: fullTitle, description, canonical: SITE_URL + (path === '/' ? '/' : path), noindex, type, jsonLd: jsonLd || null };
};

const escapeAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// JSON inside <script> must not be able to close the tag.
export const safeJson = (data) => JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

export const headToHtml = (h) =>
  [
    `<title>${escapeAttr(h.title)}</title>`,
    `<meta name="description" content="${escapeAttr(h.description)}" />`,
    `<link rel="canonical" href="${escapeAttr(h.canonical)}" />`,
    h.noindex ? '<meta name="robots" content="noindex, follow" />' : '',
    `<meta property="og:type" content="${escapeAttr(h.type)}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:url" content="${escapeAttr(h.canonical)}" />`,
    `<meta property="og:title" content="${escapeAttr(h.title)}" />`,
    `<meta property="og:description" content="${escapeAttr(h.description)}" />`,
    '<meta name="twitter:card" content="summary" />',
    `<meta name="twitter:title" content="${escapeAttr(h.title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(h.description)}" />`,
    h.jsonLd ? `<script type="application/ld+json">${safeJson(h.jsonLd)}</script>` : '',
  ]
    .filter(Boolean)
    .join('\n    ');

const setMeta = (selector, attr, key, content) => {
  let el = document.head.querySelector(selector);
  if (content == null) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement(selector.startsWith('link') ? 'link' : 'meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute(selector.startsWith('link') ? 'href' : 'content', content);
};

export function Seo(props) {
  const collector = useContext(HeadContext);
  const head = buildHead(props);
  if (collector) collector.head = head;

  useEffect(() => {
    document.title = head.title;
    setMeta('meta[name="description"]', 'name', 'description', head.description);
    setMeta('link[rel="canonical"]', 'rel', 'canonical', head.canonical);
    setMeta('meta[name="robots"]', 'name', 'robots', head.noindex ? 'noindex, follow' : null);
    setMeta('meta[property="og:title"]', 'property', 'og:title', head.title);
    setMeta('meta[property="og:description"]', 'property', 'og:description', head.description);
    setMeta('meta[property="og:url"]', 'property', 'og:url', head.canonical);
    document.head.querySelectorAll('script[type="application/ld+json"]').forEach((s) => s.remove());
    if (head.jsonLd) {
      const s = document.createElement('script');
      s.type = 'application/ld+json';
      s.textContent = JSON.stringify(head.jsonLd);
      document.head.appendChild(s);
    }
  }, [head.title, head.description, head.canonical, head.noindex, JSON.stringify(head.jsonLd)]);

  return null;
}

export const breadcrumbJsonLd = (items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: SITE_URL + it.path })),
});
