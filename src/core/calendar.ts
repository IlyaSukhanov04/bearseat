import { buildingName } from '../data/campus';
import type { Pick } from '../solver/slots';
import { toIcs } from './ics';
import type { TermInfo } from './types';

/** Calendar file for a set of chosen sections. */
export function scheduleToIcs(picks: Pick[], term: TermInfo, now?: Date): string {
  const entries = picks.flatMap(({ course, section }) =>
    section.meetings.map((meeting, i) => ({
      id: `${course} ${section.id} ${i}`,
      title: `${course} ${section.id}`,
      location: `${meeting.building} ${meeting.room}, ${buildingName(meeting.building)}`,
      meeting,
    })),
  );
  return toIcs(entries, term, now);
}
