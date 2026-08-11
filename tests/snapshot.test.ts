import { describe, expect, it } from 'vitest';
import { parseSnapshot, parseSnapshotText, toSnapshot, type Snapshot } from '../src/core/snapshot';
import { SAMPLE_CATALOG } from '../src/data/catalog';

/** A valid one-course snapshot that tests can break in one place. */
function snapshot(edit: (s: Snapshot) => void = () => {}): Snapshot {
  const value: Snapshot = {
    term: { name: 'Fall 2026', start: '2026-09-01', end: '2026-12-08', noClasses: [] },
    courses: [
      {
        code: 'cmput  302',
        title: 'HCI',
        units: 3,
        sections: [
          {
            id: 'LEC A1',
            meetings: [{ days: 'TR', start: '11:00', end: '12:20', building: 'HC', room: 'L-1' }],
            capacity: 60,
            enrolled: 60,
          },
        ],
      },
    ],
  };
  edit(value);
  return value;
}

describe('snapshot import', () => {
  it('round-trips the sample catalogue', () => {
    expect(parseSnapshotText(JSON.stringify(toSnapshot(SAMPLE_CATALOG)))).toEqual(SAMPLE_CATALOG);
  });

  it('normalizes course and building codes', () => {
    const course = parseSnapshot(snapshot()).courses[0]!;
    expect(course.code).toBe('CMPUT 302');
    expect(course.sections[0]!.meetings[0]!.building).toBe('HUM');
  });

  it('accepts sections with no set time', () => {
    const parsed = parseSnapshot(snapshot((s) => (s.courses[0]!.sections[0]!.meetings = [])));
    expect(parsed.courses[0]!.sections[0]!.meetings).toEqual([]);
  });

  it.each<[string, RegExp, (s: Snapshot) => void]>([
    ['a bad time', /meetings\[0\]\.start: Invalid time/, (s) => (s.courses[0]!.sections[0]!.meetings[0]!.start = '11')],
    ['bad days', /meetings\[0\]\.days: Invalid days/, (s) => (s.courses[0]!.sections[0]!.meetings[0]!.days = 'Tue')],
    ['a backwards meeting', /ends before it starts/, (s) => (s.courses[0]!.sections[0]!.meetings[0]!.end = '10:00')],
    ['an unknown component', /should start with LEC, LAB or SEM/, (s) => (s.courses[0]!.sections[0]!.id = 'TUT 1')],
    ['negative seats', /enrolled: expected a whole number/, (s) => (s.courses[0]!.sections[0]!.enrolled = -1)],
    ['a dangling link', /linked to missing "LEC Z9"/, (s) => (s.courses[0]!.sections[0]!.linkedTo = ['LEC Z9'])],
    ['a repeated course', /"CMPUT 302" appears twice/, (s) => s.courses.push(s.courses[0]!)],
    ['an impossible date', /term\.end: "2026-02-31"/, (s) => (s.term.end = '2026-02-31')],
  ])('explains %s', (_, message, edit) => {
    expect(() => parseSnapshot(snapshot(edit))).toThrow(message);
  });

  it('rejects things that are not snapshots', () => {
    expect(() => parseSnapshotText('{oops')).toThrow(/not valid JSON/);
    expect(() => parseSnapshot([])).toThrow(/snapshot: expected an object/);
    expect(() => parseSnapshot({ term: null })).toThrow(/term: expected an object/);
  });
});
