import { describe, expect, it } from 'vitest';
import { createIndex, runSearch } from '../src/lib/search';
import { BENCHMARK } from './searchBenchmark';

const index = createIndex();
const keys = (q) => runSearch(index, q, { limit: 50 }).map((r) => `${r.kind}:${r.id}`);

describe('search relevance benchmark', () => {
  it(`has at least 30 realistic queries (${BENCHMARK.length})`, () => {
    expect(BENCHMARK.length).toBeGreaterThanOrEqual(30);
  });

  it.each(BENCHMARK.map((c) => [c.q, c]))('“%s”', (_q, c) => {
    const results = keys(c.q);
    if (c.empty) {
      expect(results).toEqual([]);
      return;
    }
    const top = results.slice(0, c.top || 5);
    for (const want of c.expect) expect(top, `${want} in top ${c.top || 5}`).toContain(want);
    for (const bad of c.notTop || []) expect(results.slice(0, 5), `${bad} not in top 5`).not.toContain(bad);
  });
});

describe('search behaviour', () => {
  it('returns nothing for an empty query', () => {
    expect(runSearch(index, '   ')).toEqual([]);
  });

  it('explains why each result matched', () => {
    const [first] = runSearch(index, 'running total');
    expect(first.matchedIn.length).toBeGreaterThan(0);
    expect(first.matchedIn).toContain('title');
  });

  it('filters by kind and technology', () => {
    const res = runSearch(index, 'window', { kind: 'snippet', language: 'pyspark' });
    expect(res.length).toBeGreaterThan(0);
    expect(res.every((r) => r.kind === 'snippet' && r.language === 'pyspark')).toBe(true);
  });
});
