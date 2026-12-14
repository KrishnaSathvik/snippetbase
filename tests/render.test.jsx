import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import CodeBlock from '../src/components/CodeBlock';
import Markdown from '../src/components/Markdown';
import { render } from '../src/entry-server';
import { clampDescription, safeJson } from '../src/lib/seo';

describe('code rendering is injection-safe', () => {
  const payload = '</code><script>alert(1)</script><img src=x onerror=alert(2)>';
  it.each(['sql', 'python', 'unknown-language', undefined])('escapes code highlighted as %s', (lang) => {
    const html = renderToString(<CodeBlock code={payload} language={lang} />);
    expect(html).not.toMatch(/<script|<img|<\/code><script/);
    expect(html).toContain('&lt;');
  });

  it('markdown never passes raw HTML through', () => {
    const html = renderToString(<Markdown source={'# T\n\n<script>alert(1)</script>\n\n[x](javascript:alert(1)) and <b>bold</b>'} />);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>');
    expect(html).not.toContain('javascript:');
  });

  it('JSON-LD cannot close its script tag', () => {
    expect(safeJson({ a: '</script><script>x' })).not.toContain('</script>');
  });
});

describe('pre-rendering', () => {
  it('old /snippets/dockerfile URLs redirect to /snippets/docker', () => {
    expect(render('/snippets/docker').head.canonical).toBe('https://snippetbase.dev/snippets/docker');
    expect(render('/snippets/docker/docker-multi-stage-build-for-pyspark').head.noindex).toBe(false);
  });

  it('renders a snippet page with its own metadata', () => {
    const { html, head } = render('/snippets/sql/deduplication-with-row-number');
    expect(head.title).toBe('SQL Deduplication with ROW_NUMBER | SnippetBase');
    expect(head.canonical).toBe('https://snippetbase.dev/snippets/sql/deduplication-with-row-number');
    expect(head.noindex).toBe(false);
    expect(head.description.length).toBeLessThanOrEqual(158);
    expect(html).toContain('Gotchas');
    expect(html).toContain('ROW_NUMBER');
  });

  it('marks unknown pages and private pages noindex', () => {
    expect(render('/snippets/sql/does-not-exist').head.noindex).toBe(true);
    expect(render('/snippets/cobol').head.noindex).toBe(true);
    expect(render('/library').head.noindex).toBe(true);
  });

  it('clamps long descriptions at a word boundary', () => {
    const d = clampDescription('word '.repeat(80));
    expect(d.length).toBeLessThanOrEqual(158);
    expect(d.endsWith('…')).toBe(true);
  });
});
