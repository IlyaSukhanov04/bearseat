import { describe, expect, it } from 'vitest';
import { overlaps } from '../src/core/time';
import { CLASS_BUILDINGS } from '../src/data/campus';
import { SAMPLE_CATALOG } from '../src/data/catalog';
import { parseSection } from '../src/data/catalog/parse';

describe('section rows', () => {
  it('reads a full row', () => {
    expect(parseSection('  LAB H01 | F 14:00-15:50 | ETLC 5-013 | 20/24 | with LEC A1, LEC A2 ')).toEqual({
      id: 'LAB H01',
      component: 'LAB',
      meetings: [{ days: ['F'], start: 840, end: 950, building: 'ETLC', room: '5-013' }],
      capacity: 24,
      enrolled: 20,
      linkedTo: ['LEC A1', 'LEC A2'],
    });
  });

  it('rejects rows it cannot read', () => {
    expect(() => parseSection('LEC A1 | MWF 10-11 | CAB 235 | 1/2')).toThrow(/Can't read section/);
  });
});

describe('sample catalogue', () => {
  const { courses, term } = SAMPLE_CATALOG;

  it('covers the advertised courses once each', () => {
    const codes = courses.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const number of [174, 175, 201, 204, 229, 272, 291, 301, 302, 355, 365, 366, 401]) {
      expect(codes).toContain(`CMPUT ${number}`);
    }
    for (const subject of ['ECON', 'MATH', 'STAT', 'ENGG']) {
      expect(codes.some((code) => code.startsWith(subject))).toBe(true);
    }
  });

  it('uses only buildings on the map, and rooms are never double-booked', () => {
    const booked = courses.flatMap((c) =>
      c.sections.flatMap((s) => s.meetings.map((m) => ({ ...m, label: `${c.code} ${s.id}` }))),
    );
    for (const meeting of booked) expect(CLASS_BUILDINGS).toHaveProperty(meeting.building);

    const clashes = booked.flatMap((a, i) =>
      booked
        .slice(i + 1)
        .filter((b) => a.building === b.building && a.room === b.room)
        .filter((b) => a.days.some((day) => b.days.includes(day)) && overlaps(a, b))
        .map((b) => `${a.label} / ${b.label}`),
    );
    expect(clashes).toEqual([]);
  });

  it('has sane sections: unique ids, valid links, enrolment within capacity', () => {
    for (const { code, sections } of courses) {
      const ids = sections.map((s) => s.id);
      expect(new Set(ids).size, code).toBe(ids.length);
      for (const section of sections) {
        expect(section.enrolled, `${code} ${section.id}`).toBeLessThanOrEqual(section.capacity);
        for (const id of section.linkedTo ?? []) expect(ids, `${code} ${section.id}`).toContain(id);
      }
    }
  });

  it('has a term whose days off fall inside it', () => {
    for (const date of term.noClasses) expect(date > term.start && date < term.end).toBe(true);
  });
});
