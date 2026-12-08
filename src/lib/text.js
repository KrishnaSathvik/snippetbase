export const slugify = (s) =>
  String(s)
    .toLowerCase()
    .replace(/&[a-z#0-9]+;/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
