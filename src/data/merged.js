// Snippets that were merged into another one: old id → the one that stayed.
// Saved items, old titles and old addresses all lead to the remaining page.
// The address also has a permanent redirect in vercel.json.
export const mergedSnippets = {
  'python-pandas-profiling-for-eda': {
    into: 'python-data-profiling-with-pandas-profiling',
    title: 'pandas Profiling for EDA',
    path: '/snippets/python/pandas-profiling-for-eda',
  },
};

export const currentId = (id) => mergedSnippets[id]?.into || id;
