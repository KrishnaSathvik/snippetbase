import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { highlight, tidyCode } from '../lib/highlight';
import { languageLabel } from '../content/languages';

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export default function CodeBlock({ code, language, title, onCopy, lineNumbers = true, preview = false, maxLines = 8 }) {
  const [copied, setCopied] = useState(false);
  const full = tidyCode(code);
  const lines = full.split('\n');
  const shown = preview ? lines.slice(0, maxLines).join('\n') : full;
  const html = highlight(shown, language);

  if (preview) {
    return (
      <div className="code-surface relative overflow-hidden rounded-lg text-[12.5px]" aria-hidden="true">
        <pre className="code-pre px-4 py-3"><code dangerouslySetInnerHTML={{ __html: html }} /></pre>
        {lines.length > maxLines && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 code-fade" />}
      </div>
    );
  }

  const handleCopy = async () => {
    if (await copyText(full)) {
      setCopied(true);
      onCopy?.();
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <figure className="code-surface group overflow-hidden rounded-xl border border-code-border text-[13px]">
      <figcaption className="flex items-center justify-between gap-3 border-b border-code-border px-4 py-2">
        <span className="font-mono text-xs text-code-muted">{title || languageLabel(language)}</span>
        <button
          data-print="hide"
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-code-muted transition hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          aria-label={copied ? 'Copied' : 'Copy code'}
        >
          {copied ? <Check size={14} className="text-[#39C6B5]" /> : <Copy size={14} />}
          <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </figcaption>
      <div className="flex overflow-x-auto" tabIndex={0}>
        {lineNumbers && lines.length > 1 && (
          <pre className="code-pre select-none py-4 pl-4 pr-3 text-right text-code-muted/80" aria-hidden="true">
            {lines.map((_, i) => i + 1).join('\n')}
          </pre>
        )}
        <pre className={`code-pre flex-1 py-4 pr-4 ${lineNumbers && lines.length > 1 ? 'pl-1' : 'pl-4'}`}>
          <code dangerouslySetInnerHTML={{ __html: html }} />
        </pre>
      </div>
    </figure>
  );
}
