import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// Reads the color tokens from src/index.css and checks that text is readable
// on every background it is used on (WCAG AA: 4.5 to 1).
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const tokens = (selector) => {
  const block = css.slice(css.indexOf(`${selector} {`)).split('}')[0];
  return Object.fromEntries([...block.matchAll(/--([\w-]+): (\d+) (\d+) (\d+);/g)].map((m) => [m[1], m.slice(2, 5).map(Number)]));
};
const luminance = (rgb) => {
  const [r, g, b] = rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe.each([['light', ':root'], ['dark', '.dark']])('%s colors', (_name, selector) => {
  const t = tokens(selector);
  const pairs = [
    ...['fg', 'muted', 'subtle', 'accent', 'danger'].flatMap((text) => ['bg', 'surface', 'raised'].map((back) => [text, back])),
    ['on-accent', 'accent'],
    ['on-accent', 'accent-strong'],
    ...['fg', 'muted', 'comment', 'punct', 'keyword', 'function', 'string', 'number'].map((c) => [`code-${c}`, 'code-bg']),
    ['accent', 'code-bg'],
  ];
  it.each(pairs)('%s is readable on %s', (text, back) => {
    expect(contrast(t[text], t[back])).toBeGreaterThanOrEqual(4.5);
  });
});
