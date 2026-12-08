import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import App from './App.jsx';
import { HeadContext, headToHtml, buildHead } from './lib/seo';

export { snippets, cheatSheets, languageList, snippetPath, cheatSheetPath, SITE_URL } from './content';
export { languageLabel, languageColor } from './content/languages';

export function render(url) {
  const collector = { head: null };
  const html = renderToString(
    <HeadContext.Provider value={collector}>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </HeadContext.Provider>,
  );
  const head = collector.head || buildHead({ path: url });
  return { html, head, headHtml: headToHtml(head) };
}
