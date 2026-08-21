import { SnapshotError } from './snapshot';

/** A section someone is waiting on. */
export interface Watch {
  /** e.g. "Fall 2026" */
  term: string;
  course: string;
  section: string;
}

/** Reads the watchlist.json the app exports. */
export function parseWatchlist(json: string): Watch[] {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new SnapshotError('watchlist', 'not valid JSON');
  }
  if (!Array.isArray(value)) throw new SnapshotError('watchlist', 'expected a list');
  return value.map((item: Partial<Watch> | null, i) => {
    const { term, course, section } = item ?? {};
    for (const [name, field] of Object.entries({ term, course, section })) {
      if (typeof field !== 'string' || field === '') throw new SnapshotError(`watchlist[${i}].${name}`, 'expected text');
    }
    return { term: term!, course: course!, section: section! };
  });
}
