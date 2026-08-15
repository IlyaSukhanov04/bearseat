import { describe, expect, it } from 'vitest';
import { course } from '../src/data/catalog/parse';
import { buildSlots, compatible, type Pick } from '../src/solver/slots';

const pick = (code: string, row: string): Pick => ({
  course: code,
  section: course(code, code, 3, row).sections[0]!,
  alternates: [],
});

describe('slots', () => {
  it('makes one decision per component', () => {
    const slots = buildSlots([
      course('CMPUT 401', '', 3, `
        LEC A1 | TR 17:00-18:20 | ETLC 1-003 | 1/2
        LAB D01 | W 14:00-16:50 | CSC 2-29 | 1/2
        LAB D02 | F 9:00-11:50 | CSC 2-29 | 1/2
        SEM E01 | T 16:00-16:50 | CSC B-10 | 1/2`),
    ]);
    expect(slots.map((s) => [s.component, s.options.length])).toEqual([['LEC', 1], ['LAB', 2], ['SEM', 1]]);
  });

  it('folds labs that differ only by room, leading with the emptiest', () => {
    const [slot] = buildSlots([
      course('X 1', '', 3, `
        LAB D01 | M 14:00-16:50 | CSC 1-53 | 29/30
        LAB D02 | M 14:00-16:50 | CSC 1-59 | 10/30
        LAB D03 | M 14:00-16:50 | CSC 1-60 | 30/30
        LAB D04 | M 14:00-16:50 | CAB 235  | 10/30`),
    ]);
    expect(slot!.options.map((o) => [o.section.id, o.alternates])).toEqual([
      ['LAB D02', ['LAB D01']],
      ['LAB D03', []], // full, so not interchangeable
      ['LAB D04', []], // a different walk
    ]);
  });
});

describe('compatibility', () => {
  const lecture = pick('A 1', 'LEC A1 | MWF 10:00-10:50 | CAB 235 | 1/2');

  it('rejects overlaps on a shared day only', () => {
    expect(compatible(lecture, pick('B 1', 'LEC A1 | F 10:30-11:50 | CAB 1 | 1/2'))).toBe(false);
    expect(compatible(lecture, pick('B 1', 'LEC A1 | TR 10:00-10:50 | CAB 1 | 1/2'))).toBe(true);
    expect(compatible(lecture, pick('B 1', 'LEC A1 | MWF 10:50-11:40 | CAB 1 | 1/2'))).toBe(true);
  });

  it('keeps linked labs with their lecture, in either order', () => {
    const wrongLab = pick('A 1', 'LAB H1 | T 14:00-15:50 | CAB 1 | 1/2 | with LEC A2');
    const rightLab = pick('A 1', 'LAB H2 | T 14:00-15:50 | CAB 1 | 1/2 | with LEC A2, LEC A1');
    expect(compatible(lecture, wrongLab)).toBe(false);
    expect(compatible(wrongLab, lecture)).toBe(false);
    expect(compatible(lecture, rightLab)).toBe(true);
  });

  it('does not apply a link to another course with the same lecture id', () => {
    const otherLab = pick('B 1', 'LAB H1 | T 14:00-15:50 | CAB 1 | 1/2 | with LEC A2');
    expect(compatible(lecture, otherLab)).toBe(true);
  });
});
