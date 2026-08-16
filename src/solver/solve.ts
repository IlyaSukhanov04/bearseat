import { DAYS, type Course } from '../core/types';
import {
  evaluate,
  pairPenalties,
  sectionPenalties,
  total,
  weekPenalties,
  type Preferences,
  type Schedule,
} from './score';
import { buildSlots, compatible, type Pick, type Slot } from './slots';

export interface SolveOptions {
  /** How many schedules to return. */
  limit?: number;
  /** Search steps before giving up on proving the ranking. */
  maxSteps?: number;
}

export interface SolveResult {
  /** Best first. */
  schedules: Schedule[];
  /** False if the step limit was hit, so a better schedule might exist. */
  complete: boolean;
  steps: number;
  /** Why there are no schedules. Empty when there are some. */
  problems: string[];
}

interface Candidate {
  pick: Pick;
  /** Index into the clash and pair-cost tables. */
  index: number;
  cost: number;
  /** Minutes in class per week. */
  busy: number;
}

interface DayLoad {
  first: number;
  last: number;
  busy: number;
}

/**
 * Finds the cheapest conflict-free schedules by backtracking over one section
 * per slot, with branch and bound.
 *
 * The cost of a schedule is a sum of per-section, per-pair and whole-week
 * parts, none negative. The first two only grow as sections are added, and the
 * week part is bounded below by lowerWeekCost, so a branch can be dropped as
 * soon as its bound reaches the worst schedule still worth keeping. The result
 * is exact unless `complete` is false.
 */
export function solve(courses: Course[], prefs: Preferences, options: SolveOptions = {}): SolveResult {
  const { limit = 10, maxSteps = 3_000_000 } = options;
  const slots = buildSlots(courses);
  if (slots.length === 0) return { schedules: [], complete: true, steps: 0, problems: [] };

  const { schedules, complete, steps } = search(slots, prefs, limit, maxSteps);
  const problems = schedules.length === 0 ? explain(slots, prefs, complete) : [];
  return { schedules, complete, steps, problems };
}

function allowed(slot: Slot, prefs: Preferences): Pick[] {
  return slot.options.filter((pick) => total(sectionPenalties(pick, prefs)) < Infinity);
}

function search(slots: Slot[], prefs: Preferences, limit: number, maxSteps: number) {
  let size = 0;
  const levels: Candidate[][] = slots
    .map((slot) =>
      allowed(slot, prefs).map((pick) => ({
        pick,
        index: size++,
        cost: total(sectionPenalties(pick, prefs)),
        busy: pick.section.meetings.reduce((sum, m) => sum + (m.end - m.start) * m.days.length, 0),
      })),
    )
    // Fewest options first keeps the top of the tree narrow; cheapest first finds good schedules early.
    .sort((a, b) => a.length - b.length)
    .map((level) => level.sort((a, b) => a.cost - b.cost));

  // Clashes and pair costs, looked up millions of times. Infinity means "can't be combined".
  const pairCost = new Float64Array(size * size);
  const everyCandidate = levels.flat();
  for (const a of everyCandidate) {
    for (const b of everyCandidate) {
      pairCost[a.index * size + b.index] = compatible(a.pick, b.pick)
        ? total(pairPenalties(a.pick, b.pick, prefs))
        : Infinity;
    }
  }

  // The least that slots from a given depth on can still add, and the most class time they can bring.
  const restCost = new Float64Array(levels.length + 1);
  const restBusy = new Float64Array(levels.length + 1);
  for (let depth = levels.length - 1; depth >= 0; depth--) {
    const level = levels[depth]!;
    restCost[depth] = restCost[depth + 1]! + Math.min(...level.map((c) => c.cost));
    restBusy[depth] = restBusy[depth + 1]! + Math.max(0, ...level.map((c) => c.busy));
  }

  const chosen: Candidate[] = [];
  const best: { cost: number; picks: Pick[] }[] = [];
  let steps = 0;
  let complete = true;

  /** Later classes can fill gaps, but never by more than their own length, and never free up a day. */
  function lowerWeekCost(days: DayLoad[], depth: number): number {
    let campusDays = 0;
    let gaps = 0;
    for (const day of days) {
      if (day.last === 0) continue;
      campusDays++;
      gaps += day.last - day.first - day.busy;
    }
    return total(weekPenalties(campusDays, Math.max(0, gaps - restBusy[depth]!), prefs));
  }

  function visit(depth: number, cost: number, days: DayLoad[]) {
    if (steps >= maxSteps) {
      complete = false;
      return;
    }
    steps++;
    const bound = cost + restCost[depth]! + lowerWeekCost(days, depth);
    if (best.length === limit && bound >= best.at(-1)!.cost) return;

    if (depth === levels.length) {
      const position = best.findIndex((entry) => entry.cost > bound);
      best.splice(position === -1 ? best.length : position, 0, { cost: bound, picks: chosen.map((c) => c.pick) });
      if (best.length > limit) best.pop();
      return;
    }

    for (const candidate of levels[depth]!) {
      let next = cost + candidate.cost;
      for (const other of chosen) next += pairCost[candidate.index * size + other.index]!;
      if (next === Infinity) continue;
      chosen.push(candidate);
      visit(depth + 1, next, withMeetings(days, candidate.pick));
      chosen.pop();
    }
  }

  visit(0, 0, DAYS.map(() => ({ first: Infinity, last: 0, busy: 0 })));
  return { schedules: best.map((entry) => evaluate(entry.picks, prefs)), complete, steps };
}

function withMeetings(days: DayLoad[], pick: Pick): DayLoad[] {
  const next = [...days];
  for (const meeting of pick.section.meetings) {
    for (const day of meeting.days) {
      const i = DAYS.indexOf(day);
      const load = next[i]!;
      next[i] = {
        first: Math.min(load.first, meeting.start),
        last: Math.max(load.last, meeting.end),
        busy: load.busy + meeting.end - meeting.start,
      };
    }
  }
  return next;
}

/** Narrows an impossible request down to a component or a pair of courses. */
function explain(slots: Slot[], prefs: Preferences, complete: boolean): string[] {
  const blocked = slots.filter((slot) => allowed(slot, prefs).length === 0);
  if (blocked.length > 0) {
    return blocked.map(({ course, component, options }) => {
      const open = { ...prefs, includeFull: true };
      const onlyFull = options.some((pick) => total(sectionPenalties(pick, open)) < Infinity);
      return onlyFull
        ? `${course}: every ${component} that fits your rules is full.`
        : `${course}: every ${component} breaks one of your must-have rules.`;
    });
  }

  const courses = [...new Set(slots.map((slot) => slot.course))];
  const fits = (codes: string[]) =>
    search(slots.filter((slot) => codes.includes(slot.course)), prefs, 1, 50_000).schedules.length > 0;

  const alone = courses.filter((code) => !fits([code]));
  if (alone.length > 0) return alone.map((code) => `${code}: its own sections clash with each other under your rules.`);

  const pairs = courses.flatMap((a, i) => courses.slice(i + 1).map((b) => [a, b] as const));
  const clashing = pairs.filter((pair) => !fits([...pair]));
  if (clashing.length > 0) return clashing.map(([a, b]) => `${a} and ${b} can't fit in the same week.`);

  return complete
    ? ['Any two of these courses fit together, but not all of them at once. Try dropping one.']
    : ['No schedule found before the search limit. Try fewer courses.'];
}
