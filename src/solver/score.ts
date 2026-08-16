import { DAYS, openSeats, type Day, type Meeting } from '../core/types';
import { walkBetween, type Walk } from '../data/campus';
import type { Pick } from './slots';

/** prefer: costs points. require: schedules that break it are dropped. */
export type Mode = 'off' | 'prefer' | 'require';

export interface Preferences {
  /** No classes before this time. */
  earliestStart: { mode: Mode; minutes: number };
  /** Avoid labs on Fridays. */
  fridayLabs: Mode;
  /** Longest acceptable walk between back-to-back classes. */
  maxWalk: { mode: Mode; minutes: number };
  /** Fewer days on campus and shorter gaps. */
  compact: boolean;
  /** Route through pedways, and count minutes spent outside. */
  winter: boolean;
  /** Allow sections with no open seats. */
  includeFull: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  earliestStart: { mode: 'off', minutes: 11 * 60 },
  fridayLabs: 'off',
  maxWalk: { mode: 'prefer', minutes: 10 },
  compact: true,
  winter: false,
  includeFull: false,
};

export type Rule = 'early' | 'fridayLab' | 'full' | 'walk' | 'longWalk' | 'late' | 'outdoor' | 'days' | 'gaps';

export const RULE_LABELS: Record<Rule, string> = {
  early: 'Early starts',
  fridayLab: 'Friday labs',
  full: 'Full sections',
  walk: 'Walking between back-to-back classes',
  longWalk: 'Walks over your limit',
  late: 'Not enough time to get there',
  outdoor: 'Time outside',
  days: 'Days on campus',
  gaps: 'Gaps between classes',
};

export interface Penalty {
  rule: Rule;
  /** Points off 100. Infinity means the schedule is not allowed. */
  points: number;
}

/** Points each rule takes off. Tuned so one broken rule outweighs small walking differences. */
const POINTS = {
  earlyPerHalfHour: 1,
  fridayLab: 10,
  fullSection: 5,
  walkPerMinute: 0.25,
  walkOverLimit: 4,
  lateArrival: 3,
  outdoorPerMinute: 0.75,
  campusDay: 3,
  gapPerHour: 1,
};

/**
 * U of A classes end ten minutes before the next block, so anything up to this
 * long is a dash from one room to the next rather than a break.
 */
export const BACK_TO_BACK_MINUTES = 20;

/** Penalties a section carries whatever else is in the schedule. */
export function sectionPenalties({ section }: Pick, prefs: Preferences): Penalty[] {
  const penalties: Penalty[] = [];
  const { earliestStart, fridayLabs } = prefs;

  if (openSeats(section) === 0) {
    penalties.push({ rule: 'full', points: prefs.includeFull ? POINTS.fullSection : Infinity });
  }
  for (const meeting of section.meetings) {
    const early = earliestStart.minutes - meeting.start;
    if (earliestStart.mode !== 'off' && early > 0) {
      const points = Math.ceil(early / 30) * POINTS.earlyPerHalfHour * meeting.days.length;
      penalties.push({ rule: 'early', points: earliestStart.mode === 'require' ? Infinity : points });
    }
    if (fridayLabs !== 'off' && section.component === 'LAB' && meeting.days.includes('F')) {
      penalties.push({ rule: 'fridayLab', points: fridayLabs === 'require' ? Infinity : POINTS.fridayLab });
    }
  }
  return penalties;
}

function dashPenalties(from: Meeting, to: Meeting, prefs: Preferences): Penalty[] {
  const walk = walkBetween(from.building, to.building, prefs);
  if (!walk) return [];
  const { maxWalk } = prefs;
  const penalties: Penalty[] = [{ rule: 'walk', points: walk.minutes * POINTS.walkPerMinute }];
  if (maxWalk.mode !== 'off' && walk.minutes > maxWalk.minutes) {
    penalties.push({ rule: 'longWalk', points: maxWalk.mode === 'require' ? Infinity : POINTS.walkOverLimit });
  }
  if (walk.minutes > to.start - from.end) penalties.push({ rule: 'late', points: POINTS.lateArrival });
  if (prefs.winter) penalties.push({ rule: 'outdoor', points: walk.outdoorMinutes * POINTS.outdoorPerMinute });
  return penalties;
}

/** Penalties for two sections that run back to back on some day. */
export function pairPenalties(a: Pick, b: Pick, prefs: Preferences): Penalty[] {
  const penalties: Penalty[] = [];
  for (const x of a.section.meetings) {
    for (const y of b.section.meetings) {
      const [from, to] = x.start <= y.start ? [x, y] : [y, x];
      const gap = to.start - from.end;
      if (gap < 0 || gap > BACK_TO_BACK_MINUTES) continue;
      const sharedDays = x.days.filter((day) => y.days.includes(day));
      for (const _day of sharedDays) penalties.push(...dashPenalties(from, to, prefs));
    }
  }
  return penalties;
}

/** Penalties for the shape of the whole week. */
export function weekPenalties(campusDays: number, gapMinutes: number, prefs: Preferences): Penalty[] {
  if (!prefs.compact) return [];
  return [
    { rule: 'days', points: campusDays * POINTS.campusDay },
    { rule: 'gaps', points: (gapMinutes / 60) * POINTS.gapPerHour },
  ];
}

export function total(penalties: Penalty[]): number {
  return penalties.reduce((sum, p) => sum + p.points, 0);
}

export interface ClassTime {
  pick: Pick;
  meeting: Meeting;
}

/** Getting from one class to the next on the same day. */
export interface Transition {
  day: Day;
  from: ClassTime;
  to: ClassTime;
  gap: number;
  backToBack: boolean;
  /** Null when one of the buildings isn't on the map. */
  walk: Walk | null;
}

export interface Schedule {
  id: string;
  picks: Pick[];
  /** Points off, lower is better. This is what schedules are ranked by. */
  cost: number;
  /** 0 to 100, for display. */
  score: number;
  /** Cost broken down by rule, biggest first. */
  penalties: Penalty[];
  transitions: Transition[];
  campusDays: number;
  gapMinutes: number;
  /** Weekly minutes walked between back-to-back classes, and the part outside. */
  walkMinutes: number;
  outdoorMinutes: number;
}

export function classesOn(day: Day, picks: Pick[]): ClassTime[] {
  return picks
    .flatMap((pick) => pick.section.meetings.map((meeting) => ({ pick, meeting })))
    .filter(({ meeting }) => meeting.days.includes(day))
    .sort((a, b) => a.meeting.start - b.meeting.start);
}

/** Scores a complete, conflict-free set of picks from scratch. */
export function evaluate(picks: Pick[], prefs: Preferences): Schedule {
  const transitions = DAYS.flatMap((day) => {
    const classes = classesOn(day, picks);
    return classes.slice(1).map((to, i): Transition => {
      const from = classes[i]!;
      const gap = to.meeting.start - from.meeting.end;
      return {
        day,
        from,
        to,
        gap,
        backToBack: gap <= BACK_TO_BACK_MINUTES,
        walk: walkBetween(from.meeting.building, to.meeting.building, prefs),
      };
    });
  });
  const campusDays = DAYS.filter((day) => classesOn(day, picks).length > 0).length;
  const gapMinutes = transitions.reduce((sum, t) => sum + t.gap, 0);

  const byRule = new Map<Rule, number>();
  const all = [
    ...picks.flatMap((pick) => sectionPenalties(pick, prefs)),
    ...picks.flatMap((a, i) => picks.slice(i + 1).flatMap((b) => pairPenalties(a, b, prefs))),
    ...weekPenalties(campusDays, gapMinutes, prefs),
  ];
  for (const { rule, points } of all) byRule.set(rule, (byRule.get(rule) ?? 0) + points);

  const cost = total(all);
  const dashes = transitions.filter((t) => t.backToBack);
  return {
    id: picks.map((p) => `${p.course} ${p.section.id}`).sort().join(' + '),
    picks,
    cost,
    score: Math.max(0, Math.round(100 - cost)),
    penalties: [...byRule]
      .map(([rule, points]) => ({ rule, points }))
      .filter((p) => p.points > 0)
      .sort((a, b) => b.points - a.points),
    transitions,
    campusDays,
    gapMinutes,
    walkMinutes: dashes.reduce((sum, t) => sum + (t.walk?.minutes ?? 0), 0),
    outdoorMinutes: dashes.reduce((sum, t) => sum + (t.walk?.outdoorMinutes ?? 0), 0),
  };
}
