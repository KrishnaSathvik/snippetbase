import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { highlight, tidyCode } from '../lib/highlight';
import { codeLabel } from '../content/languages';

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export default function CodeBlock({ code, language, title, onCopy }) {
  const [copied, setCopied] = useState(false);
  const full = tidyCode(code);

  const handleCopy = async () => {
    if (await copyText(full)) {
      setCopied(true);
      onCopy?.();
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <figure className="code-surface overflow-hidden rounded-xl border border-code-line">
      <figcaption className="flex h-11 items-center justify-between gap-3 border-b border-code-line pl-4 pr-1.5">
        <span className="truncate text-[13px] text-code-muted">{title || codeLabel(language, code)}</span>
        <button data-print="hide" type="button" onClick={handleCopy} className="copy-btn" aria-label={copied ? 'Copied' : 'Copy code'}>
          {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </figcaption>
      <div className="overflow-x-auto" tabIndex={0} role="group" aria-label={`${title || codeLabel(language, code)} code`}>
        <pre className="code-pre w-max min-w-full p-4"><code dangerouslySetInnerHTML={{ __html: highlight(full, language) }} /></pre>
      </div>
    </figure>
  );
}
