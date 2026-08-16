import { describe, expect, it } from 'vitest';
import { walkBetween } from '../src/data/campus';
import { evaluate, type Preferences, type Rule, type Schedule } from '../src/solver/score';
import { buildSlots } from '../src/solver/slots';
import { makeCourse, NO_PREFERENCES } from './helpers';

/** Scores courses that have exactly one section per component. */
function score(rows: Record<string, string>, prefs: Partial<Preferences> = {}): Schedule {
  const courses = Object.entries(rows).map(([code, text]) => makeCourse(code, text));
  const picks = buildSlots(courses).map((slot) => slot.options[0]!);
  return evaluate(picks, { ...NO_PREFERENCES, ...prefs });
}
const points = (schedule: Schedule, rule: Rule) =>
  schedule.penalties.find((p) => p.rule === rule)?.points ?? 0;

const MORNING = { 'A 1': 'LEC A1 | MWF 9:00-9:50 | CAB 1 | 1/9' };

describe('section rules', () => {
  it('charges early starts by how early and how often', () => {
    const at = (minutes: number) =>
      points(score(MORNING, { earliestStart: { mode: 'prefer', minutes } }), 'early');
    expect(at(9 * 60)).toBe(0);
    expect(at(10 * 60)).toBe(2 * 3);
    expect(at(11 * 60)).toBe(4 * 3);
  });

  it('forbids early starts when required', () => {
    expect(score(MORNING, { earliestStart: { mode: 'require', minutes: 660 } }).cost).toBe(Infinity);
  });

  it('only counts labs for the Friday rule', () => {
    const friday = { 'A 1': 'LEC A1 | F 9:00-9:50 | CAB 1 | 1/9\nLAB D1 | F 14:00-16:50 | CAB 1 | 1/9' };
    expect(points(score(friday, { fridayLabs: 'prefer' }), 'fridayLab')).toBe(10);
    expect(points(score(MORNING, { fridayLabs: 'prefer' }), 'fridayLab')).toBe(0);
  });

  it('allows full sections only when asked', () => {
    const full = { 'A 1': 'LEC A1 | MWF 9:00-9:50 | CAB 1 | 9/9' };
    expect(score(full, { includeFull: false }).cost).toBe(Infinity);
    expect(points(score(full), 'full')).toBe(5);
  });
});

describe('walking rules', () => {
  const dash = {
    'A 1': 'LEC A1 | TR 9:30-10:50 | TORY 1 | 1/9',
    'B 1': 'LEC A1 | TR 11:00-12:20 | ECHA 1 | 1/9',
  };
  const minutes = walkBetween('TORY', 'ECHA', { winter: false })!.minutes;

  it('counts a back-to-back walk once per day it happens', () => {
    const schedule = score(dash);
    expect(schedule.transitions.map((t) => [t.day, t.gap, t.backToBack])).toEqual([
      ['T', 10, true],
      ['R', 10, true],
    ]);
    expect(schedule.walkMinutes).toBe(2 * minutes);
    expect(points(schedule, 'walk')).toBe(2 * minutes * 0.25);
  });

  it('flags walks longer than the gap', () => {
    expect(minutes).toBeGreaterThan(10);
    expect(points(score(dash), 'late')).toBe(2 * 3);
  });

  it('applies the walk limit, softly or strictly', () => {
    expect(points(score(dash, { maxWalk: { mode: 'prefer', minutes: 10 } }), 'longWalk')).toBe(2 * 4);
    expect(points(score(dash, { maxWalk: { mode: 'prefer', minutes: 15 } }), 'longWalk')).toBe(0);
    expect(score(dash, { maxWalk: { mode: 'require', minutes: 10 } }).cost).toBe(Infinity);
  });

  it('ignores walks when there is a real break', () => {
    const relaxed = { ...dash, 'B 1': 'LEC A1 | TR 12:30-13:50 | ECHA 1 | 1/9' };
    expect(score(relaxed, { maxWalk: { mode: 'require', minutes: 10 } }).cost).toBe(0);
  });

  it('charges winter minutes outside, and nothing for a pedway', () => {
    const between = (from: string, to: string) =>
      score(
        { 'A 1': `LEC A1 | M 9:00-9:50 | ${from} 1 | 1/9`, 'B 1': `LEC A1 | M 10:00-10:50 | ${to} 1 | 1/9` },
        { winter: true },
      );
    expect(points(between('CAB', 'CCIS'), 'outdoor')).toBe(0);
    expect(points(between('CSC', 'CAB'), 'outdoor')).toBeGreaterThan(0);
  });

  it('copes with buildings that are not on the map', () => {
    const schedule = score({ ...dash, 'B 1': 'LEC A1 | TR 11:00-12:20 | VVC 1 | 1/9' });
    expect(schedule.transitions[0]!.walk).toBeNull();
    expect(schedule.cost).toBe(0);
  });
});

describe('compact weeks', () => {
  it('counts campus days and gaps', () => {
    const schedule = score(
      { 'A 1': 'LEC A1 | MW 9:00-9:50 | CAB 1 | 1/9', 'B 1': 'LEC A1 | M 12:50-13:50 | CAB 1 | 1/9' },
      { compact: true },
    );
    expect(schedule.campusDays).toBe(2);
    expect(schedule.gapMinutes).toBe(180);
    expect(schedule.cost).toBe(2 * 3 + 3);
    expect(schedule.score).toBe(91);
  });
});
