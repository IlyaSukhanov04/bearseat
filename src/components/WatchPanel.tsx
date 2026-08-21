import { openSeats, type Course } from '../core/types';
import type { Watch } from '../core/watchlist';
import { download } from '../storage';
import { meetingText } from './SectionList';

interface Props {
  term: string;
  /** The courses the student has picked. */
  courses: Course[];
  watches: Watch[];
  onChange: (watches: Watch[]) => void;
}

export function WatchPanel({ term, courses, watches, onChange }: Props) {
  const isWatched = (course: string, section: string) =>
    watches.some((w) => w.term === term && w.course === course && w.section === section);
  const toggle = (course: string, section: string) =>
    onChange(
      isWatched(course, section)
        ? watches.filter((w) => !(w.term === term && w.course === course && w.section === section))
        : [...watches, { term, course, section }],
    );

  const rows = courses.flatMap((course) =>
    course.sections
      .filter((section) => openSeats(section) === 0 || isWatched(course.code, section.id))
      .map((section) => ({ course, section })),
  );
  const mine = watches.filter((w) => w.term === term);

  return (
    <section className="panel" aria-labelledby="watch-heading">
      <div className="panel-head">
        <h2 id="watch-heading">Full sections</h2>
        <button
          className="button"
          disabled={mine.length === 0}
          onClick={() => download('watchlist.json', 'application/json', `${JSON.stringify(mine, null, 2)}\n`)}
        >
          Export watchlist ({mine.length})
        </button>
      </div>
      <p className="muted small">
        Watch the ones you want, then load the export into your seat watcher to get a message when one opens.
      </p>
      {rows.length === 0 ? (
        <p className="spaced">Nothing you picked is full.</p>
      ) : (
        <table>
          <tbody>
            {rows.map(({ course, section }) => (
              <tr key={`${course.code} ${section.id}`}>
                <th scope="row">
                  {course.code} {section.id}
                </th>
                <td>{meetingText(section)}</td>
                <td className="num">
                  {section.enrolled}/{section.capacity}
                </td>
                <td>
                  <label className="watch">
                    <input
                      type="checkbox"
                      checked={isWatched(course.code, section.id)}
                      onChange={() => toggle(course.code, section.id)}
                    />
                    Watch
                  </label>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
