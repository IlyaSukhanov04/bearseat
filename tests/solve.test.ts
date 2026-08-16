import { describe, expect, it } from 'vitest';
import type { Course } from '../src/core/types';
import { SAMPLE_CATALOG } from '../src/data/catalog';
import { DEFAULT_PREFERENCES, evaluate, type Preferences } from '../src/solver/score';
import { buildSlots, compatible, type Pick } from '../src/solver/slots';
import { solve } from '../src/solver/solve';
import { makeCourse, NO_PREFERENCES } from './helpers';

const fromCatalog = (...codes: string[]): Course[] =>
  codes.map((code) => SAMPLE_CATALOG.courses.find((c) => c.code === code)!);

/** Every valid schedule's cost, by trying literally everything. */
function bruteForce(courses: Course[], prefs: Preferences): number[] {
  let partial: Pick[][] = [[]];
  for (const slot of buildSlots(courses)) {
    partial = partial.flatMap((picks) =>
      slot.options.filter((o) => picks.every((p) => compatible(p, o))).map((o) => [...picks, o]),
    );
  }
  return partial
    .map((picks) => evaluate(picks, prefs).cost)
    .filter((cost) => cost < Infinity)
    .sort((a, b) => a - b);
}

describe('solver matches brute force', () => {
  const mixes: [string, Course[]][] = [
    ['first year', fromCatalog('CMPUT 174', 'MATH 125', 'STAT 151', 'ECON 101')],
    ['second year', fromCatalog('CMPUT 201', 'CMPUT 204', 'MATH 225', 'ECON 281')],
    ['linked engineering labs', fromCatalog('ENGG 100', 'ENGG 130', 'ENGG 160', 'MATH 144')],
    ['lab heavy', fromCatalog('CMPUT 301', 'CMPUT 302', 'CMPUT 291')],
  ];
  const rules: [string, Preferences][] = [
    ['no rules', NO_PREFERENCES],
    ['defaults', DEFAULT_PREFERENCES],
    ['winter, compact, full allowed', { ...DEFAULT_PREFERENCES, winter: true, includeFull: true }],
    [
      'late starts and no Friday labs',
      {
        ...DEFAULT_PREFERENCES,
        earliestStart: { mode: 'prefer', minutes: 660 },
        fridayLabs: 'require',
        includeFull: true,
      },
    ],
    ['strict walks', { ...DEFAULT_PREFERENCES, maxWalk: { mode: 'require', minutes: 5 }, includeFull: true }],
  ];

  for (const [mix, courses] of mixes) {
    it.each(rules)(`${mix}: %s`, (_, prefs) => {
      const expected = bruteForce(courses, prefs);
      const { schedules, complete } = solve(courses, prefs, { limit: 25 });
      expect(complete).toBe(true);
      expect(schedules).toHaveLength(Math.min(25, expected.length));
      schedules.forEach((schedule, i) => expect(schedule.cost).toBeCloseTo(expected[i]!, 9));
    });
  }
});

describe('solver', () => {
  it('returns distinct, conflict-free schedules with every component', () => {
    const courses = fromCatalog('CMPUT 201', 'CMPUT 204', 'CMPUT 229', 'CMPUT 272', 'ECON 101');
    const { schedules } = solve(courses, DEFAULT_PREFERENCES);
    expect(schedules).toHaveLength(10);
    expect(new Set(schedules.map((s) => s.id)).size).toBe(10);
    for (const { picks } of schedules) {
      expect(picks).toHaveLength(buildSlots(courses).length);
      picks.forEach((a, i) => picks.slice(i + 1).forEach((b) => expect(compatible(a, b)).toBe(true)));
    }
  });

  it('honours must-have rules', () => {
    const prefs: Preferences = {
      ...DEFAULT_PREFERENCES,
      earliestStart: { mode: 'require', minutes: 660 },
      fridayLabs: 'require',
      includeFull: true,
    };
    const { schedules } = solve(fromCatalog('CMPUT 174', 'CMPUT 302', 'ECON 101'), prefs);
    expect(schedules.length).toBeGreaterThan(0);
    for (const { section } of schedules.flatMap((s) => s.picks)) {
      for (const meeting of section.meetings) {
        expect(meeting.start).toBeGreaterThanOrEqual(660);
        if (section.component === 'LAB') expect(meeting.days).not.toContain('F');
      }
    }
  });

  it('picks the pedway route in winter even when it is not the shortest walk', () => {
    const courses = [
      makeCourse('A 1', 'LEC A1 | M 9:00-9:50 | CAB 1 | 1/9'),
      // CSC is closer to CAB, CCIS is reachable without going outside.
      makeCourse('B 1', 'LEC A1 | M 10:00-10:50 | CSC 1 | 1/9\nLEC A2 | M 10:00-10:50 | CCIS 1 | 1/9'),
    ];
    const building = (winter: boolean) =>
      solve(courses, { ...NO_PREFERENCES, winter }).schedules[0]!.picks[1]!.section.meetings[0]!.building;
    expect(building(false)).toBe('CSC');
    expect(building(true)).toBe('CCIS');
  });

  it('handles nothing selected', () => {
    expect(solve([], DEFAULT_PREFERENCES)).toMatchObject({ schedules: [], complete: true, problems: [] });
  });

  it('admits when it stopped early', () => {
    const courses = fromCatalog('CMPUT 174', 'CMPUT 201', 'CMPUT 229');
    expect(solve(courses, DEFAULT_PREFERENCES, { maxSteps: 5 }).complete).toBe(false);
  });
});

describe('explaining an empty result', () => {
  const early = makeCourse('A 1', 'LEC A1 | MWF 9:00-9:50 | CAB 1 | 1/9');
  const full = makeCourse('B 1', 'LEC A1 | TR 9:30-10:50 | CAB 1 | 9/9');
  const clash = makeCourse('C 1', 'LEC A1 | F 9:30-10:50 | CAB 1 | 1/9');

  it.each<[string, Course[], Partial<Preferences>, RegExp]>([
    ['a full course', [early, full], { includeFull: false }, /^B 1: every LEC that fits your rules is full/],
    ['a must-have rule', [early], { earliestStart: { mode: 'require', minutes: 660 } }, /^A 1: every LEC breaks/],
    ['a clashing pair', [early, full, clash], {}, /^A 1 and C 1 can't fit/],
  ])('names %s', (_, courses, prefs, message) => {
    const { schedules, problems } = solve(courses, { ...NO_PREFERENCES, ...prefs });
    expect(schedules).toEqual([]);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(message);
  });

  it('spots three courses that only fit two at a time', () => {
    const either = (code: string) =>
      makeCourse(code, 'LEC A1 | M 9:00-9:50 | CAB 1 | 1/9\nLEC A2 | T 9:00-9:50 | CAB 1 | 1/9');
    const { problems } = solve([either('A 1'), either('B 1'), either('C 1')], NO_PREFERENCES);
    expect(problems).toEqual([expect.stringMatching(/not all of them at once/)]);
  });
});
