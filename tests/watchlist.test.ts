import { describe, expect, it } from 'vitest';
import { parseWatchlist } from '../src/core/watchlist';

describe('watchlist file', () => {
  const watch = { term: 'Fall 2026', course: 'CMPUT 302', section: 'LEC A1' };

  it('reads what the app exports, dropping anything extra', () => {
    expect(parseWatchlist(JSON.stringify([{ ...watch, note: 'please' }]))).toEqual([watch]);
    expect(parseWatchlist('[]')).toEqual([]);
  });

  it('says what is wrong', () => {
    expect(() => parseWatchlist('nope')).toThrow(/not valid JSON/);
    expect(() => parseWatchlist('{}')).toThrow(/expected a list/);
    expect(() => parseWatchlist(JSON.stringify([watch, { ...watch, section: 7 }]))).toThrow(/watchlist\[1\]\.section/);
    expect(() => parseWatchlist('[null]')).toThrow(/watchlist\[0\]\.term/);
  });
});
