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

export const HOME_TITLE = `${SITE_NAME}: data engineering snippets and cheat sheets`;

// Social card for a page: scripts/prerender.mjs writes one 1200x630 PNG per
// indexable route at /og/<route>.png; the home page and noindex pages use the
// site-wide card.
export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
export const ogImagePath = (path, noindex = false) => (noindex || path === '/' ? '/og/default.png' : `/og${path}.png`);

export const buildHead = ({ title, description = DEFAULT_DESCRIPTION, path = '/', noindex = false, type = 'website', jsonLd, imageAlt }) => {
  description = clampDescription(description);
  // Google shows the site name next to the result, so a long title goes without it.
  const withName = `${title} | ${SITE_NAME}`;
  const fullTitle = !title ? HOME_TITLE : withName.length > 65 ? title : withName;
  return {
    title: fullTitle,
    description,
    canonical: SITE_URL + (path === '/' ? '/' : path),
    image: SITE_URL + ogImagePath(path, noindex),
    imageAlt: imageAlt || (title ? `${title} on ${SITE_NAME}` : HOME_TITLE),
    noindex,
    type,
    jsonLd: jsonLd || null,
  };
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
    `<meta property="og:image" content="${escapeAttr(h.image)}" />`,
    `<meta property="og:image:width" content="${OG_WIDTH}" />`,
    `<meta property="og:image:height" content="${OG_HEIGHT}" />`,
    `<meta property="og:image:alt" content="${escapeAttr(h.imageAlt)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${escapeAttr(h.title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(h.description)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(h.image)}" />`,
    `<meta name="twitter:image:alt" content="${escapeAttr(h.imageAlt)}" />`,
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
    setMeta('meta[property="og:type"]', 'property', 'og:type', head.type);
    setMeta('meta[property="og:image"]', 'property', 'og:image', head.image);
    setMeta('meta[property="og:image:alt"]', 'property', 'og:image:alt', head.imageAlt);
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', head.title);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', head.description);
    setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', head.image);
    setMeta('meta[name="twitter:image:alt"]', 'name', 'twitter:image:alt', head.imageAlt);
    document.head.querySelectorAll('script[type="application/ld+json"]').forEach((s) => s.remove());
    if (head.jsonLd) {
      const s = document.createElement('script');
      s.type = 'application/ld+json';
      s.textContent = JSON.stringify(head.jsonLd);
      document.head.appendChild(s);
    }
  }, [head.title, head.description, head.canonical, head.noindex, head.image, head.type, JSON.stringify(head.jsonLd)]);

  return null;
}

export const breadcrumbJsonLd = (items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: SITE_URL + it.path })),
});
