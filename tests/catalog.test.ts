import { describe, expect, it } from 'vitest';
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
