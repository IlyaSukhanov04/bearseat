import { formatTime } from '../core/time';
import { openSeats, type Section } from '../core/types';
import type { Schedule } from '../solver/score';
import { courseColor } from './courseColor';

export function meetingText(section: Section): string {
  if (section.meetings.length === 0) return 'No set time';
  return section.meetings
    .map((m) => `${m.days.join('')} ${formatTime(m.start)} to ${formatTime(m.end)}`)
    .join('; ');
}

export function SectionList({ schedule, selected }: { schedule: Schedule; selected: string[] }) {
  return (
    <section className="panel" aria-labelledby="sections-heading">
      <h2 id="sections-heading">Sections to register in</h2>
      <table>
        <tbody>
          {schedule.picks.map(({ course, section, alternates }) => (
            <tr key={`${course} ${section.id}`}>
              <th scope="row">
                <span className="chip course-tint" style={courseColor(selected, course)}>
                  {course}
                </span>{' '}
                {section.id}
              </th>
              <td>
                {meetingText(section)}
                {alternates.length > 0 && (
                  <span className="muted small"> (or {alternates.join(', ')}, same time)</span>
                )}
              </td>
              <td className="num">{openSeats(section) === 0 ? 'Full' : `${openSeats(section)} open`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
