import { overlaps } from '../core/time';
import { openSeats, type Component, type Course, type Section } from '../core/types';

/** A section the solver can pick, tagged with its course. */
export interface Pick {
  course: string;
  section: Section;
  /** Other sections at the same time in the same building, e.g. parallel labs. */
  alternates: string[];
}

/** One decision: which LEC, LAB or SEM to take for a course. */
export interface Slot {
  course: string;
  component: Component;
  options: Pick[];
}

/**
 * Labs that differ only by room number would fill the results with copies of
 * the same week, so they collapse into one option with alternates.
 */
function sameToAStudent(section: Section): string {
  if (section.component === 'LEC') return section.id;
  const times = section.meetings.map((m) => `${m.days.join('')}${m.start}-${m.end}${m.building}`).sort();
  return JSON.stringify([times, [...(section.linkedTo ?? [])].sort(), openSeats(section) === 0]);
}

export function buildSlots(courses: Course[]): Slot[] {
  return courses.flatMap((course) => {
    const slots = new Map<Component, Map<string, Section[]>>();
    for (const section of course.sections) {
      const groups = slots.get(section.component) ?? new Map<string, Section[]>();
      slots.set(section.component, groups);
      const key = sameToAStudent(section);
      groups.set(key, [...(groups.get(key) ?? []), section]);
    }
    return [...slots].map(([component, groups]) => ({
      course: course.code,
      component,
      options: [...groups.values()].map((group) => {
        const [first, ...rest] = [...group].sort((a, b) => openSeats(b) - openSeats(a));
        return { course: course.code, section: first!, alternates: rest.map((s) => s.id) };
      }),
    }));
  });
}

function timesClash(a: Section, b: Section): boolean {
  return a.meetings.some((x) =>
    b.meetings.some((y) => x.days.some((day) => y.days.includes(day)) && overlaps(x, y)),
  );
}

function linkBroken(a: Pick, b: Pick): boolean {
  if (a.course !== b.course) return false;
  const requires = (section: Section, other: Section) =>
    other.component === 'LEC' && section.linkedTo !== undefined && !section.linkedTo.includes(other.id);
  return requires(a.section, b.section) || requires(b.section, a.section);
}

/** Can these two be in the same schedule at all? */
export function compatible(a: Pick, b: Pick): boolean {
  return !timesClash(a.section, b.section) && !linkBroken(a, b);
}
