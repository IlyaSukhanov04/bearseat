import { describe, expect, it } from 'vitest';
import { scheduleToIcs } from '../src/core/calendar';
import { toIcs, type CalendarEntry } from '../src/core/ics';
import type { Day } from '../src/core/types';
import { FALL_2026, SAMPLE_CATALOG } from '../src/data/catalog';
import { DEFAULT_PREFERENCES } from '../src/solver/score';
import { solve } from '../src/solver/solve';

const NOW = new Date('2026-08-20T12:00:00Z');

const entry = (days: Day[], start: number, end: number): CalendarEntry => ({
  id: 'CMPUT 302 LEC A1 0',
  title: 'CMPUT 302 LEC A1',
  location: 'CSC B-10, Computing Science Centre',
  meeting: { days, start, end, building: 'CSC', room: 'B-10' },
});

const unfold = (ics: string) => ics.replace(/\r\n /g, '');
const values = (ics: string, name: string) =>
  unfold(ics)
    .split('\r\n')
    .filter((line) => line.startsWith(`${name}:`))
    .map((line) => line.slice(name.length + 1));

/** Expands events the way a calendar app would, into Edmonton wall-clock starts. */
function occurrences(ics: string): string[] {
  return unfold(ics)
    .split('BEGIN:VEVENT')
    .slice(1)
    .flatMap((event) => {
      const parse = (s: string) =>
        Date.parse(s.replace(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/, '$1-$2-$3T$4:$5:$6Z'));
      const start = parse(/DTSTART:(\S+)/.exec(event)![1]!);
      const count = Number(/COUNT=(\d+)/.exec(event)![1]);
      const skipped = new Set((/EXDATE:(\S+)/.exec(event)?.[1] ?? '').split(',').filter(Boolean).map(parse));
      return Array.from({ length: count }, (_, week) => start + week * 7 * 86_400_000)
        .filter((time) => !skipped.has(time))
        .map((time) => new Date(time - 6 * 3_600_000).toISOString().slice(0, 16));
    })
    .sort();
}

describe('ICS export', () => {
  it('meets on every class day of the term and no others', () => {
    const dates = occurrences(toIcs([entry(['T', 'R'], 660, 740)], FALL_2026, NOW));
    expect(dates[0]).toBe('2026-09-01T11:00');
    expect(dates.at(-1)).toBe('2026-12-08T11:00');
    // 15 Tuesdays and 14 Thursdays, less two in reading week.
    expect(dates).toHaveLength(15 + 14 - 2);
    for (const off of FALL_2026.noClasses) expect(dates.some((d) => d.startsWith(off))).toBe(false);
  });

  it('keeps the same clock time after November 1, when Alberta no longer falls back', () => {
    const starts = occurrences(toIcs([entry(['M', 'W', 'F'], 540, 590)], FALL_2026, NOW));
    expect(starts).toContain('2026-10-30T09:00');
    expect(starts).toContain('2026-11-02T09:00');
    expect(new Set(starts.map((s) => s.slice(11)))).toEqual(new Set(['09:00']));
  });

  it('gets the weekday right for evening classes, which are the next day in UTC', () => {
    const ics = toIcs([entry(['T'], 1080, 1250)], FALL_2026, NOW);
    expect(values(ics, 'DTSTART')).toEqual(['20260902T000000Z']);
    expect(occurrences(ics)[0]).toBe('2026-09-01T18:00');
  });

  it('starts on the first real class when the first week is a holiday', () => {
    const ics = toIcs([entry(['M'], 540, 590)], { ...FALL_2026, start: '2026-09-07' }, NOW);
    expect(occurrences(ics)[0]).toBe('2026-09-14T09:00');
  });

  it('escapes text and folds long lines at 75 bytes', () => {
    const odd = { ...entry(['M'], 540, 590), title: 'Économie; avancée, '.repeat(8) };
    const ics = toIcs([odd], FALL_2026, NOW);
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(values(ics, 'SUMMARY')).toEqual(['Économie\\; avancée\\, '.repeat(8)]);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });

  it('gives events ids that are unique, and stable between exports', () => {
    const courses = SAMPLE_CATALOG.courses.filter((c) => ['CMPUT 174', 'ECON 101'].includes(c.code));
    const { picks } = solve(courses, DEFAULT_PREFERENCES).schedules[0]!;
    const uids = values(scheduleToIcs(picks, FALL_2026, NOW), 'UID');
    expect(uids).toHaveLength(picks.flatMap((p) => p.section.meetings.flatMap((m) => m.days)).length);
    expect(new Set(uids).size).toBe(uids.length);
    expect(values(scheduleToIcs(picks, FALL_2026, new Date()), 'UID')).toEqual(uids);
  });
});
