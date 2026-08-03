import { describe, expect, it } from 'vitest';
import { formatTime, overlaps, parseDays, parseTime } from '../src/core/time';

describe('time helpers', () => {
  it('parses 24-hour times', () => {
    expect(parseTime('9:30')).toBe(570);
    expect(parseTime('14:00')).toBe(840);
  });

  it.each(['', '9', '24:00', '9:60', '9:5', 'noon'])('rejects "%s"', (text) => {
    expect(() => parseTime(text)).toThrow(/Invalid time/);
  });

  it('formats around noon and midnight', () => {
    expect(formatTime(0)).toBe('12:00 a.m.');
    expect(formatTime(660)).toBe('11:00 a.m.');
    expect(formatTime(720)).toBe('12:00 p.m.');
    expect(formatTime(830)).toBe('1:50 p.m.');
  });

  it('parses day strings into weekday order', () => {
    expect(parseDays('FWM')).toEqual(['M', 'W', 'F']);
    expect(parseDays('TR')).toEqual(['T', 'R']);
    expect(() => parseDays('MX')).toThrow(/Invalid days/);
    expect(() => parseDays('')).toThrow(/Invalid days/);
  });

  it('treats touching intervals as compatible', () => {
    expect(overlaps({ start: 600, end: 650 }, { start: 650, end: 700 })).toBe(false);
    expect(overlaps({ start: 600, end: 651 }, { start: 650, end: 700 })).toBe(true);
  });
});
