import { parseDays, parseTime } from '../../core/time';
import type { Component, Course, Section } from '../../core/types';

const ROW =
  /^(LEC|LAB|SEM) (\S+) \| ([MTWRF]+) (\d+:\d+)-(\d+:\d+) \| (\S+) (\S+) \| (\d+)\/(\d+)(?: \| with (.+))?$/;

/**
 * One section per line, so the catalogue can be read like a timetable:
 *
 *   LEC A1 | MWF 10:00-10:50 | CCIS 1-430 | 118/120
 *   LAB H01 | F 14:00-15:50 | ETLC 5-013 | 20/24 | with LEC A1
 *
 * The fraction is enrolled/capacity. Trailing "with" lists the lectures a lab
 * is tied to; leave it out if any lecture will do.
 */
export function parseSection(row: string): Section {
  const match = ROW.exec(row.trim().replace(/ +/g, ' '));
  if (!match) throw new Error(`Can't read section "${row.trim()}"`);
  const [, component, name, days, start, end, building, room, enrolled, capacity, linked] = match;
  return {
    id: `${component} ${name}`,
    component: component as Component,
    meetings: [
      {
        days: parseDays(days!),
        start: parseTime(start!),
        end: parseTime(end!),
        building: building!,
        room: room!,
      },
    ],
    capacity: Number(capacity),
    enrolled: Number(enrolled),
    ...(linked && { linkedTo: linked.split(',').map((id) => id.trim()) }),
  };
}

export function course(code: string, title: string, units: number, rows: string): Course {
  return { code, title, units, sections: rows.trim().split('\n').map(parseSection) };
}
