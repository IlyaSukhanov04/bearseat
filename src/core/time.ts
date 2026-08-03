import { DAYS, type Day } from './types';

/** "9:30" or "14:00" (24-hour) to minutes after midnight. */
export function parseTime(text: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  const hours = Number(match?.[1]);
  const minutes = Number(match?.[2]);
  if (!match || hours > 23 || minutes > 59) throw new Error(`Invalid time "${text}"`);
  return hours * 60 + minutes;
}

export function formatTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const suffix = hours < 12 ? 'a.m.' : 'p.m.';
  return `${hours % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${suffix}`;
}

/** "MWF" to ['M', 'W', 'F'], in weekday order. */
export function parseDays(text: string): Day[] {
  const letters = new Set(text.trim().toUpperCase());
  const days = DAYS.filter((day) => letters.has(day));
  if (days.length === 0 || days.length !== letters.size) throw new Error(`Invalid days "${text}"`);
  return days;
}

/** Half-open overlap: a class ending at 10:50 does not clash with one starting at 10:50. */
export function overlaps(
  a: { start: number; end: number },
  b: { start: number; end: number },
): boolean {
  return a.start < b.end && b.start < a.end;
}
