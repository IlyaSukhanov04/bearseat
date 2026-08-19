import type { CSSProperties } from 'react';
import { formatTime } from '../core/time';
import { DAYS, type Day } from '../core/types';
import { buildingName } from '../data/campus';
import { classesOn, type Schedule, type Transition } from '../solver/score';
import { courseColor } from './courseColor';

const DAY_NAMES: Record<Day, string> = {
  M: 'Monday',
  T: 'Tuesday',
  W: 'Wednesday',
  R: 'Thursday',
  F: 'Friday',
};
const PIXELS_PER_MINUTE = 1.05;

function WalkBadge({ transition, top }: { transition: Transition; top: number }) {
  const { walk, gap } = transition;
  if (!walk || walk.minutes === 0) return null;
  const outside = walk.outdoorMinutes === 0 ? 'all indoors' : `${walk.outdoorMinutes} min outside`;
  return (
    <span
      className={walk.minutes > gap ? 'walk late' : 'walk'}
      style={{ top }}
      title={`${walk.path.map(buildingName).join(' → ')}: ${walk.minutes} min, ${outside}`}
    >
      {walk.path[0]} → {walk.path.at(-1)} {walk.minutes} min
    </span>
  );
}

export function WeekGrid({ schedule, selected }: { schedule: Schedule; selected: string[] }) {
  const meetings = schedule.picks.flatMap((pick) => pick.section.meetings);
  const firstHour = Math.floor(Math.min(...meetings.map((m) => m.start), 10 * 60) / 60);
  const lastHour = Math.ceil(Math.max(...meetings.map((m) => m.end), 16 * 60) / 60);
  const hours = Array.from({ length: lastHour - firstHour }, (_, i) => firstHour + i);
  const y = (minutes: number) => (minutes - firstHour * 60) * PIXELS_PER_MINUTE;

  return (
    <div className="week-scroll">
      <div className="week" style={{ '--hour': `${60 * PIXELS_PER_MINUTE}px` } as CSSProperties}>
        <div className="hours" aria-hidden="true">
          {hours.map((hour) => (
            <span key={hour} className="num" style={{ top: y(hour * 60) }}>
              {formatTime(hour * 60).replace(':00', '')}
            </span>
          ))}
        </div>
        {DAYS.map((day) => (
          <section key={day} aria-label={DAY_NAMES[day]}>
            <h3>{DAY_NAMES[day]}</h3>
            <div className="day" style={{ height: y(lastHour * 60) }}>
              {classesOn(day, schedule.picks).map(({ pick, meeting }) => (
                <article
                  key={`${pick.course} ${pick.section.id} ${meeting.start}`}
                  className="block course-tint"
                  style={{
                    ...courseColor(selected, pick.course),
                    top: y(meeting.start),
                    height: (meeting.end - meeting.start) * PIXELS_PER_MINUTE,
                  }}
                >
                  <strong>{pick.course}</strong>
                  <span>
                    {pick.section.id}, <span title={buildingName(meeting.building)}>{meeting.building}</span>{' '}
                    {meeting.room}
                  </span>
                  {meeting.end - meeting.start > 60 && (
                    <span className="num">
                      {formatTime(meeting.start)} to {formatTime(meeting.end)}
                    </span>
                  )}
                </article>
              ))}
              {schedule.transitions
                .filter((t) => t.day === day && t.backToBack)
                .map((t) => (
                  <WalkBadge
                    key={t.to.meeting.start}
                    transition={t}
                    top={y((t.from.meeting.end + t.to.meeting.start) / 2)}
                  />
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
