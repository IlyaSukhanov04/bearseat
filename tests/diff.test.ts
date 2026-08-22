import { describe, expect, it } from 'vitest';
import { diffSeats, type StoredWatch } from '../aws/src/diff';
import type { Catalog } from '../src/core/types';
import { FALL_2026 } from '../src/data/catalog';
import { makeCourse } from './helpers';

const catalog = (enrolled: number): Catalog => ({
  term: FALL_2026,
  courses: [makeCourse('CMPUT 302', `LEC A1 | TR 11:00-12:20 | CSC B-10 | ${enrolled}/60`)],
});
const watch = (lastOpen?: number): StoredWatch => ({
  term: 'Fall 2026',
  course: 'CMPUT 302',
  section: 'LEC A1',
  ...(lastOpen !== undefined && { lastOpen }),
});

describe('seat diff', () => {
  it('alerts when a full section opens', () => {
    const { alerts, updates } = diffSeats([watch(0)], catalog(59));
    expect(alerts).toMatchObject([{ open: 1, courseTitle: 'CMPUT 302', section: { id: 'LEC A1' } }]);
    expect(updates).toEqual([]);
  });

  it('alerts on the first check if there is already a seat', () => {
    expect(diffSeats([watch()], catalog(58)).alerts).toMatchObject([{ open: 2 }]);
  });

  it('records a full section on the first check without alerting', () => {
    expect(diffSeats([watch()], catalog(60))).toMatchObject({ alerts: [], updates: [{ open: 0 }] });
  });

  it('does not repeat itself while the section stays open', () => {
    expect(diffSeats([watch(1)], catalog(59))).toEqual({ alerts: [], updates: [], missing: [] });
    expect(diffSeats([watch(1)], catalog(57))).toMatchObject({ alerts: [], updates: [{ open: 3 }] });
  });

  it('alerts again after the section fills back up', () => {
    const filled = diffSeats([watch(1)], catalog(60));
    expect(filled).toMatchObject({ alerts: [], updates: [{ open: 0 }] });
    expect(diffSeats([watch(filled.updates[0]!.open)], catalog(59)).alerts).toHaveLength(1);
  });

  it('treats an over-enrolled section as full', () => {
    expect(diffSeats([watch(0)], catalog(63))).toEqual({ alerts: [], updates: [], missing: [] });
  });

  it('reports sections and terms the snapshot does not have', () => {
    const watches = [
      { ...watch(0), section: 'LEC Z9' },
      { ...watch(0), course: 'CMPUT 999' },
      { ...watch(0), term: 'Winter 2027' },
    ];
    expect(diffSeats(watches, catalog(10))).toEqual({ alerts: [], updates: [], missing: watches });
  });
});
