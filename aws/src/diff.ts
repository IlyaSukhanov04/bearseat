import { openSeats, type Catalog, type Section } from '../../src/core/types';
import type { Watch } from '../../src/core/watchlist';

/** A watch as stored, with what the last run saw. */
export interface StoredWatch extends Watch {
  /** Open seats at the last check. Missing until the first one. */
  lastOpen?: number;
}

export interface SeatAlert {
  watch: StoredWatch;
  courseTitle: string;
  section: Section;
  open: number;
}

export interface Diff {
  /** Sections that went from full (or never checked) to having a seat. */
  alerts: SeatAlert[];
  /** Watches whose count changed without needing an alert. */
  updates: { watch: StoredWatch; open: number }[];
  /** Watches for sections the snapshot doesn't have. */
  missing: StoredWatch[];
}

/**
 * Compares watches with the latest snapshot.
 *
 * A new watch alerts straight away if there's a seat: it may have opened
 * between adding the watch and the first run. After that, only going from
 * full to open counts, so one free seat doesn't send a message every 5 minutes.
 */
export function diffSeats(watches: StoredWatch[], catalog: Catalog): Diff {
  const diff: Diff = { alerts: [], updates: [], missing: [] };
  const courses = new Map(catalog.courses.map((course) => [course.code, course]));

  for (const watch of watches) {
    if (watch.term !== catalog.term.name) {
      diff.missing.push(watch);
      continue;
    }
    const course = courses.get(watch.course);
    const section = course?.sections.find((s) => s.id === watch.section);
    if (!course || !section) {
      diff.missing.push(watch);
      continue;
    }
    const open = openSeats(section);
    if (open > 0 && !watch.lastOpen) diff.alerts.push({ watch, courseTitle: course.title, section, open });
    else if (open !== watch.lastOpen) diff.updates.push({ watch, open });
  }
  return diff;
}
