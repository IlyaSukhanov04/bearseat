import type { Catalog, TermInfo } from '../../core/types';
import { CMPUT } from './cmput';
import { ECON, ENGG, MATH, STAT } from './electives';

/** From the U of A academic schedule. */
export const FALL_2026: TermInfo = {
  name: 'Fall 2026',
  start: '2026-09-01',
  end: '2026-12-08',
  noClasses: [
    '2026-09-07', // Labour Day
    '2026-09-30', // National Day for Truth and Reconciliation
    '2026-10-12', // Thanksgiving
    '2026-11-09', // Reading week, through the 13th
    '2026-11-10',
    '2026-11-11',
    '2026-11-12',
    '2026-11-13',
  ],
};

/**
 * Sample data. Titles, units and lecture/lab structure follow the U of A
 * catalogue; section times, rooms and enrolment are made up so the app has
 * something realistic to schedule. Import a snapshot for real sections.
 */
export const SAMPLE_CATALOG: Catalog = {
  term: FALL_2026,
  courses: [...CMPUT, ...ECON, ...MATH, ...STAT, ...ENGG],
};
