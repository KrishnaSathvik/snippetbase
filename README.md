# SnippetBase

**The practical code reference. Find it. Understand it. Use it.**

Live at [snippetbase.dev](https://snippetbase.dev).

SnippetBase is a fast, searchable reference of copy-ready code snippets and cheat sheets for SQL, Python, PySpark, dbt, Airflow, Databricks, Kafka and Docker. Every snippet has a permanent URL and its own pre-rendered page, and you can keep a private library of saved items and your own snippets in the browser, with no account.

## Sections

| Section | Path | Status |
| --- | --- | --- |
| Snippets | `/snippets`, `/snippets/<technology>`, `/snippets/<technology>/<slug>` | Live: 145 snippets |
| Cheat Sheets | `/cheat-sheets`, `/cheat-sheets/<slug>` | Live: 27 sheets |
| Fixes | `/fixes` | Coming soon |
| Comparisons | `/comparisons` | Coming soon |
| Playground | `/playground` | Coming soon |
| My Library | `/library` | Live: saved items, personal snippets, import/export |

Press <kbd>⌘K</kbd> / <kbd>Ctrl K</kbd> or <kbd>/</kbd> anywhere to search.

## Development

```bash
npm install
npm run dev      # http://localhost:3001 (client-rendered)
npm test         # Vitest: content integrity, migration, import safety, rendering
npm run build    # client build → SSR build → pre-render every page into dist/
```

`npm run build` runs three steps:

1. `vite build` builds the client bundle.
2. `vite build --ssr src/entry-server.jsx` builds a server renderer.
3. `scripts/prerender.mjs` renders every public route to `dist/<path>.html` with its own title, description, canonical URL and JSON-LD, then writes `404.html`, `sitemap.xml` and `robots.txt`.

In the browser, React hydrates the pre-rendered HTML. On Vercel, `cleanUrls` serves `/snippets/sql/x` from `snippets/sql/x.html`, and unknown paths get `404.html` with a real 404 status.

## Project layout

```
src/
  data/            seedSnippets.js, cheatSheets.js: the content, with permanent ids and slugs
  content/         normalised, read-only content API, technology metadata, navigation
  lib/             userData (migration, import/export validation), storage (IndexedDB),
                   highlight (Prism, SSR-safe), search (MiniSearch), seo (head + JSON-LD)
  state/           UserDataProvider: the single source of user state
  components/      Layout, SearchDialog, CodeBlock, Markdown, SnippetRow, ui
  pages/           Home, SnippetsIndex, SnippetPage, CheatSheetsIndex, CheatSheetPage,
                   Library, ComingSoon, LegacyRedirect, NotFound
  entry-server.jsx render(url) for pre-rendering
scripts/prerender.mjs
tests/
```

## Content

Each snippet in `src/data/seedSnippets.js` has a permanent `id` (`<technology>-<slug>`) and `slug`. Never change an id once it is published: user libraries refer to content by id.

Optional fields that make a richer page:

```js
{
  explanation: 'Paragraphs separated by blank lines',
  example: { setup: 'CREATE TABLE …; INSERT …;', output: { columns: [...], rows: [[...]] } },
  gotchas: ['…'],
  compatibility: ['PostgreSQL', 'SQLite 3.25+'],
  status: 'verified',
  verified: { engine: 'SQLite 3.53', date: 'YYYY-MM-DD' },
}
```

A SQL snippet marked `verified` with an `example` is executed by the test suite against SQLite, and its output must match `example.output` exactly. Every Python-family snippet is syntax-checked. Unverified snippets show a note asking readers to check them against their own versions.

## User data and privacy

Public content is never written to the browser. The user's library (favourites, copy and view counts, personal snippets) is one record in the IndexedDB database `snippetbase-v2`. On first visit, data from v1 (`snippetbase-db` / `localStorage`) is migrated:

- seed records are matched to permanent ids by title;
- favourites and copy counts that only came from the v1 seed defaults are dropped;
- snippets the user created become personal snippets;
- old random-id links (`/snippet/<id>`, `/cheat-sheet/<id>`) redirect to the new pages.

The v1 data is read but never modified or deleted. Imports are size-limited, schema-validated and coerced to plain text, and code is always HTML-escaped before it is highlighted.

## Stack

React 18, React Router 7, Vite 7, Tailwind CSS 3, Prism.js, MiniSearch, cmdk, marked (lexer only; rendered as React elements), idb, vite-plugin-pwa, Vitest. Fonts: Inter and JetBrains Mono (self-hosted via Fontsource). Hosted on Vercel.

## License

MIT
