import toast from 'react-hot-toast';
import { Fragment } from 'react';
import { Lexer } from 'marked';
import CodeBlock from './CodeBlock';
import { slugify } from '../lib/text';

// Renders Markdown by walking marked's token tree into React elements. No HTML
// string is ever injected (raw HTML tokens are shown as text), and it renders
// identically on the server and in the browser.

const decode = (s) =>
  String(s).replace(/&(amp|lt|gt|quot|#39);/g, (m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e]);

const safeHref = (href) => {
  const h = String(href || '').trim();
  return /^(https?:|mailto:|\/|#)/i.test(h) ? h : null;
};

function Inline({ tokens }) {
  if (!tokens) return null;
  return tokens.map((t, i) => {
    switch (t.type) {
      case 'strong':
        return <strong key={i}><Inline tokens={t.tokens} /></strong>;
      case 'em':
        return <em key={i}><Inline tokens={t.tokens} /></em>;
      case 'del':
        return <del key={i}><Inline tokens={t.tokens} /></del>;
      case 'codespan':
        return <code key={i} className="inline-code">{decode(t.text)}</code>;
      case 'br':
        return <br key={i} />;
      case 'link': {
        const href = safeHref(t.href);
        if (!href) return <Inline key={i} tokens={t.tokens} />;
        const external = /^https?:/i.test(href);
        return (
          <a key={i} href={href} className="link" {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
            <Inline tokens={t.tokens} />
          </a>
        );
      }
      case 'text':
        return t.tokens ? <Inline key={i} tokens={t.tokens} /> : <Fragment key={i}>{decode(t.text)}</Fragment>;
      default:
        return <Fragment key={i}>{decode(t.raw ?? t.text ?? '')}</Fragment>;
    }
  });
}

function Block({ token: t, onCopy }) {
  switch (t.type) {
    case 'heading': {
      const Tag = `h${Math.min(Math.max(t.depth, 2), 6)}`; // the page title is the only h1
      const id = slugify(t.text);
      return (
        <Tag id={id} className={`md-h${t.depth} group scroll-mt-24`}>
          <Inline tokens={t.tokens} />
          {t.depth <= 3 && <SectionLink id={id} />}
        </Tag>
      );
    }
    case 'paragraph':
      return <p><Inline tokens={t.tokens} /></p>;
    case 'code':
      return <CodeBlock code={t.text} language={t.lang || 'text'} onCopy={onCopy} />;
    case 'blockquote':
      return <blockquote>{t.tokens.map((b, i) => <Block key={i} token={b} onCopy={onCopy} />)}</blockquote>;
    case 'list': {
      const Tag = t.ordered ? 'ol' : 'ul';
      return (
        <Tag>
          {t.items.map((item, i) => (
            <li key={i}>
              {item.tokens.map((b, j) =>
                b.type === 'text' ? <Inline key={j} tokens={b.tokens || [b]} /> : <Block key={j} token={b} onCopy={onCopy} />,
              )}
            </li>
          ))}
        </Tag>
      );
    }
    case 'table':
      return (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>{t.header.map((c, i) => <th key={i} style={{ textAlign: t.align[i] || undefined }}><Inline tokens={c.tokens} /></th>)}</tr>
            </thead>
            <tbody>
              {t.rows.map((row, r) => (
                <tr key={r}>{row.map((c, i) => <td key={i} style={{ textAlign: t.align[i] || undefined }}><Inline tokens={c.tokens} /></td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'hr':
      return <hr />;
    case 'space':
      return null;
    case 'text':
      return <p><Inline tokens={t.tokens || [t]} /></p>;
    default:
      return t.raw?.trim() ? <p>{t.raw}</p> : null;
  }
}

export const lexMarkdown = (source) => Lexer.lex(String(source || ''));

// "#" next to a heading: copies a link straight to that section.
function SectionLink({ id }) {
  const onClick = async (e) => {
    e.preventDefault();
    const url = `${window.location.origin}${window.location.pathname}#${id}`;
    window.history.replaceState(null, '', `#${id}`);
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link to section copied');
    } catch {
      document.getElementById(id)?.scrollIntoView();
    }
  };
  return (
    <a
      href={`#${id}`}
      onClick={onClick}
      data-print="hide"
      aria-label="Copy link to this section"
      title="Copy link to this section"
      className="ml-2 inline-block align-middle text-[0.8em] font-normal text-subtle no-underline opacity-0 transition-opacity hover:text-accent focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-60"
    >
      #
    </a>
  );
}

export const headingsOf = (tokens, depth = 2) =>
  tokens.filter((t) => t.type === 'heading' && t.depth === depth).map((t) => ({ id: slugify(t.text), text: decode(t.text.replace(/`/g, '').replace(/\*\*|__/g, '')) }));

export default function Markdown({ tokens, source, onCopy }) {
  const list = tokens || lexMarkdown(source);
  return (
    <div className="prose-sb">
      {list.map((t, i) => <Block key={i} token={t} onCopy={onCopy} />)}
    </div>
  );
}
