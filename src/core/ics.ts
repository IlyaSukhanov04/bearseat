import type { Day, Meeting, TermInfo } from './types';

/**
 * Alberta stopped changing its clocks in June 2026 and stays at UTC-6 all year.
 * Calendar apps with older time zone data still move America/Edmonton to UTC-7
 * in November, which would put half the term an hour off. Writing every time in
 * UTC sidesteps that.
 */
const EDMONTON_UTC_OFFSET_MINUTES = -6 * 60;

const WEEKDAY: Record<Day, number> = { M: 1, T: 2, W: 3, R: 4, F: 5 };
const DAY_MS = 86_400_000;

export interface CalendarEntry {
  /** Stable across exports, so importing twice updates events instead of doubling them. */
  id: string;
  title: string;
  location: string;
  meeting: Meeting;
}

/** YYYYMMDDTHHMMSSZ for a time of day in Edmonton. */
function utcStamp(date: number, minutes: number): string {
  const instant = new Date(date + (minutes - EDMONTON_UTC_OFFSET_MINUTES) * 60_000);
  return instant.toISOString().replace(/[-:]|\.\d{3}/g, '');
}

function escapeText(text: string): string {
  return text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
}

/** RFC 5545 lines are at most 75 bytes; longer ones continue after a space. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const lines = [''];
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      lines.push(' ');
      bytes = 1;
    }
    lines[lines.length - 1] += char;
    bytes += size;
  }
  return lines.join('\r\n');
}

/** One weekly event per class per weekday, skipping the term's days off. */
export function toIcs(entries: CalendarEntry[], term: TermInfo, now = new Date()): string {
  const termStart = Date.parse(`${term.start}T00:00:00Z`);
  const termEnd = Date.parse(`${term.end}T00:00:00Z`);
  const daysOff = new Set(term.noClasses.map((date) => Date.parse(`${date}T00:00:00Z`)));
  const createdAt = now.toISOString().replace(/[-:]|\.\d{3}/g, '');

  const events = entries.flatMap(({ id, title, location, meeting }) =>
    meeting.days.flatMap((day) => {
      const dates: number[] = [];
      const offset = (WEEKDAY[day] - new Date(termStart).getUTCDay() + 7) % 7;
      for (let date = termStart + offset * DAY_MS; date <= termEnd; date += 7 * DAY_MS) dates.push(date);

      // Start on a day that has class: some apps show the first event even if it is excluded.
      while (dates.length > 0 && daysOff.has(dates[0]!)) dates.shift();
      if (dates.length === 0) return [];

      const skipped = dates.filter((date) => daysOff.has(date)).map((date) => utcStamp(date, meeting.start));
      return [
        'BEGIN:VEVENT',
        `UID:${id.toLowerCase().replace(/\s+/g, '-')}-${day.toLowerCase()}-${term.start}@bearseat`,
        `DTSTAMP:${createdAt}`,
        `DTSTART:${utcStamp(dates[0]!, meeting.start)}`,
        `DTEND:${utcStamp(dates[0]!, meeting.end)}`,
        `RRULE:FREQ=WEEKLY;COUNT=${dates.length}`,
        ...(skipped.length > 0 ? [`EXDATE:${skipped.join(',')}`] : []),
        `SUMMARY:${escapeText(title)}`,
        `LOCATION:${escapeText(location)}`,
        'END:VEVENT',
      ];
    }),
  );

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//bearseat//bearseat//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeText(`Classes, ${term.name}`)}`,
    ...events,
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n');
}
