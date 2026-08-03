/** U of A day codes. Thursday is R so it can't be confused with Tuesday. */
export type Day = 'M' | 'T' | 'W' | 'R' | 'F';

export const DAYS: readonly Day[] = ['M', 'T', 'W', 'R', 'F'];

export type Component = 'LEC' | 'LAB' | 'SEM';

export interface Meeting {
  days: Day[];
  /** Minutes after midnight, Edmonton time. */
  start: number;
  end: number;
  building: string;
  room: string;
}

export interface Section {
  /** Unique within the course, e.g. "LEC A1". */
  id: string;
  component: Component;
  meetings: Meeting[];
  capacity: number;
  enrolled: number;
  /** Lecture ids this lab or seminar must be taken with. Omitted means any lecture. */
  linkedTo?: string[];
}

export interface Course {
  /** e.g. "CMPUT 174" */
  code: string;
  title: string;
  units: number;
  sections: Section[];
}

export interface TermInfo {
  /** e.g. "Fall 2026" */
  name: string;
  /** First and last day of classes, YYYY-MM-DD. */
  start: string;
  end: string;
  /** Dates with no classes, YYYY-MM-DD. */
  noClasses: string[];
}

export interface Catalog {
  term: TermInfo;
  courses: Course[];
}

export function openSeats(section: Pick<Section, 'capacity' | 'enrolled'>): number {
  return Math.max(0, section.capacity - section.enrolled);
}
