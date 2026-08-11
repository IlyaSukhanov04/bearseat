import { normalizeBuilding } from '../data/campus';
import { parseDays, parseTime } from './time';
import type { Catalog, Component, Course, Meeting, Section, TermInfo } from './types';

/**
 * The JSON a catalogue is imported from. The seat watcher polls the same format.
 * See docs/snapshot-format.md.
 */
export interface Snapshot {
  term: TermInfo;
  courses: {
    code: string;
    title: string;
    units: number;
    sections: {
      id: string;
      meetings: { days: string; start: string; end: string; building: string; room: string }[];
      capacity: number;
      enrolled: number;
      linkedTo?: string[];
    }[];
  }[];
}

export class SnapshotError extends Error {
  constructor(where: string, problem: string) {
    super(`${where}: ${problem}`);
    this.name = 'SnapshotError';
  }
}

type Json = Record<string, unknown>;

function object(value: unknown, where: string): Json {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new SnapshotError(where, 'expected an object');
  }
  return value as Json;
}

function list(value: unknown, where: string): unknown[] {
  if (!Array.isArray(value)) throw new SnapshotError(where, 'expected a list');
  return value;
}

function text(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new SnapshotError(where, 'expected text');
  return value.trim();
}

function count(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new SnapshotError(where, 'expected a whole number, 0 or more');
  }
  return value;
}

function date(value: unknown, where: string): string {
  const day = text(value, where);
  const parsed = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day) {
    throw new SnapshotError(where, `"${day}" is not a YYYY-MM-DD date`);
  }
  return day;
}

/** Runs a throwing parser and reports where in the file it failed. */
function at<T>(where: string, parse: () => T): T {
  try {
    return parse();
  } catch (error) {
    throw error instanceof SnapshotError ? error : new SnapshotError(where, (error as Error).message);
  }
}

function readMeeting(value: unknown, where: string): Meeting {
  const raw = object(value, where);
  const start = at(`${where}.start`, () => parseTime(text(raw.start, `${where}.start`)));
  const end = at(`${where}.end`, () => parseTime(text(raw.end, `${where}.end`)));
  if (end <= start) throw new SnapshotError(where, 'ends before it starts');
  return {
    days: at(`${where}.days`, () => parseDays(text(raw.days, `${where}.days`))),
    start,
    end,
    building: normalizeBuilding(text(raw.building, `${where}.building`)),
    room: text(raw.room, `${where}.room`),
  };
}

function readSection(value: unknown, where: string): Section {
  const raw = object(value, where);
  const id = text(raw.id, `${where}.id`).replace(/\s+/g, ' ');
  const component = id.split(' ')[0]!;
  if (!['LEC', 'LAB', 'SEM'].includes(component)) {
    throw new SnapshotError(`${where}.id`, `"${id}" should start with LEC, LAB or SEM`);
  }
  return {
    id,
    component: component as Component,
    // An empty list is fine: online sections have no set time.
    meetings: list(raw.meetings, `${where}.meetings`).map((m, i) => readMeeting(m, `${where}.meetings[${i}]`)),
    capacity: count(raw.capacity, `${where}.capacity`),
    enrolled: count(raw.enrolled, `${where}.enrolled`),
    ...(raw.linkedTo !== undefined && {
      linkedTo: list(raw.linkedTo, `${where}.linkedTo`).map((l, i) => text(l, `${where}.linkedTo[${i}]`)),
    }),
  };
}

function assertUnique(ids: string[], where: string) {
  const repeated = ids.find((id, i) => ids.indexOf(id) !== i);
  if (repeated !== undefined) throw new SnapshotError(where, `"${repeated}" appears twice`);
}

function readCourse(value: unknown, where: string): Course {
  const raw = object(value, where);
  const code = text(raw.code, `${where}.code`).toUpperCase().replace(/\s+/g, ' ');
  const units = raw.units;
  if (typeof units !== 'number' || !(units >= 0)) throw new SnapshotError(`${where}.units`, 'expected a number');

  const sections = list(raw.sections, `${where}.sections`).map((s, i) => readSection(s, `${where}.sections[${i}]`));
  if (sections.length === 0) throw new SnapshotError(`${where}.sections`, 'needs at least one section');
  const ids = sections.map((s) => s.id);
  assertUnique(ids, `${where}.sections`);
  for (const section of sections) {
    for (const link of section.linkedTo ?? []) {
      if (!ids.includes(link)) throw new SnapshotError(`${code} ${section.id}`, `linked to missing "${link}"`);
    }
  }
  return { code, title: text(raw.title, `${where}.title`), units, sections };
}

/** Validates untrusted JSON into a catalogue. Throws a SnapshotError that says what to fix. */
export function parseSnapshot(value: unknown): Catalog {
  const raw = object(value, 'snapshot');
  const term = object(raw.term, 'term');
  const start = date(term.start, 'term.start');
  const end = date(term.end, 'term.end');
  if (end <= start) throw new SnapshotError('term', 'ends before it starts');

  const courses = list(raw.courses, 'courses').map((c, i) => readCourse(c, `courses[${i}]`));
  assertUnique(courses.map((c) => c.code), 'courses');
  return {
    term: {
      name: text(term.name, 'term.name'),
      start,
      end,
      noClasses: list(term.noClasses ?? [], 'term.noClasses').map((d, i) => date(d, `term.noClasses[${i}]`)),
    },
    courses,
  };
}

export function parseSnapshotText(json: string): Catalog {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new SnapshotError('snapshot', 'not valid JSON');
  }
  return parseSnapshot(value);
}

const clock = (minutes: number) =>
  `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;

export function toSnapshot(catalog: Catalog): Snapshot {
  return {
    term: catalog.term,
    courses: catalog.courses.map(({ code, title, units, sections }) => ({
      code,
      title,
      units,
      sections: sections.map(({ id, meetings, capacity, enrolled, linkedTo }) => ({
        id,
        meetings: meetings.map((m) => ({
          days: m.days.join(''),
          start: clock(m.start),
          end: clock(m.end),
          building: m.building,
          room: m.room,
        })),
        capacity,
        enrolled,
        ...(linkedTo && { linkedTo }),
      })),
    })),
  };
}
