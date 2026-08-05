import { describe, expect, it } from 'vitest';
import { CLASS_BUILDINGS, normalizeBuilding, walkBetween } from '../src/data/campus';

const codes = Object.keys(CLASS_BUILDINGS);
const summer = { winter: false };
const winter = { winter: true };

describe('campus walking times', () => {
  it('covers all twelve class buildings', () => {
    expect(codes).toHaveLength(12);
    for (const from of codes) for (const to of codes) expect(walkBetween(from, to, summer)).not.toBeNull();
  });

  it('is zero within a building and symmetric between them', () => {
    for (const from of codes) {
      expect(walkBetween(from, from, winter)).toEqual({ minutes: 0, outdoorMinutes: 0, path: [from] });
      for (const to of codes) {
        for (const mode of [summer, winter]) {
          expect(walkBetween(from, to, mode)!.minutes).toBe(walkBetween(to, from, mode)!.minutes);
        }
      }
    }
  });

  it('matches the campus: CSC is next to CAB, ECHA is far from everything', () => {
    expect(walkBetween('CSC', 'CAB', summer)!.minutes).toBe(3);
    expect(walkBetween('TORY', 'BUS', summer)!.minutes).toBe(2);
    expect(walkBetween('ECHA', 'TORY', summer)!.minutes).toBeGreaterThan(10);
  });

  it('returns null for a building it does not know', () => {
    expect(walkBetween('CSC', 'NOWHERE', summer)).toBeNull();
  });

  it('understands the codes on U of A signs', () => {
    expect(normalizeBuilding('hc')).toBe('HUM');
    expect(normalizeBuilding(' ICE ')).toBe('DICE');
    expect(normalizeBuilding('CAB')).toBe('CAB');
  });
});

describe('winter mode', () => {
  it('stays inside where the pedways connect', () => {
    for (const [from, to] of [
      ['CAB', 'CCIS'],
      ['CAB', 'ESB'],
      ['ETLC', 'NREF'],
      ['NREF', 'DICE'],
      ['HUM', 'TORY'],
    ] as const) {
      expect(walkBetween(from, to, winter)!.outdoorMinutes, `${from} to ${to}`).toBe(0);
    }
  });

  it('takes the long way through HUB instead of crossing outside', () => {
    expect(walkBetween('BUS', 'HUM', summer)!.path).toEqual(['BUS', 'HUM']);
    expect(walkBetween('BUS', 'HUM', winter)!.path).toEqual(['BUS', 'HUB', 'HUM']);
  });

  it('never means more time outside, or a faster walk than the shortest route', () => {
    for (const from of codes) {
      for (const to of codes) {
        const short = walkBetween(from, to, summer)!;
        const warm = walkBetween(from, to, winter)!;
        expect(warm.outdoorMinutes).toBeLessThanOrEqual(short.outdoorMinutes);
        expect(warm.minutes).toBeGreaterThanOrEqual(short.minutes);
      }
    }
  });

  it('still sends you outside to reach CSC, which has no pedway', () => {
    expect(walkBetween('CSC', 'CAB', winter)!.outdoorMinutes).toBeGreaterThan(0);
  });
});
