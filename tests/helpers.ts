import type { Course } from '../src/core/types';
import { course } from '../src/data/catalog/parse';
import type { Preferences } from '../src/solver/score';

/** A course from catalogue rows, for tests that need exact control over times. */
export function makeCourse(code: string, rows: string): Course {
  return course(code, code, 3, rows);
}

/** Every rule switched off. */
export const NO_PREFERENCES: Preferences = {
  earliestStart: { mode: 'off', minutes: 0 },
  fridayLabs: 'off',
  maxWalk: { mode: 'off', minutes: 10 },
  compact: false,
  winter: false,
  includeFull: true,
};
