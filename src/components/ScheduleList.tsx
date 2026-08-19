import type { Schedule } from '../solver/score';

interface Props {
  schedules: Schedule[];
  current: number;
  onSelect: (index: number) => void;
}

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

export function ScheduleList({ schedules, current, onSelect }: Props) {
  return (
    <ol className="schedules" aria-label="Schedules, best first">
      {schedules.map((schedule, i) => (
        <li key={schedule.id}>
          <button aria-pressed={i === current} onClick={() => onSelect(i)}>
            <span className="rank">
              #{i + 1} <strong className="num">{schedule.score}</strong>
            </span>
            <span className="muted small num">
              {plural(schedule.campusDays, 'day')}, {(schedule.gapMinutes / 60).toFixed(1)} h gaps
            </span>
            <span className="muted small num">{schedule.walkMinutes} min walking</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
