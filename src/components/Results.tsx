import type { Preferences } from '../solver/score';
import type { SolveResult } from '../solver/solve';
import { ScheduleList } from './ScheduleList';
import { ScoreBreakdown } from './ScoreBreakdown';
import { SectionList } from './SectionList';
import { WeekGrid } from './WeekGrid';

interface Props {
  result: SolveResult;
  selected: string[];
  prefs: Preferences;
  current: number;
  onSelect: (index: number) => void;
}

export function Results({ result, selected, prefs, current, onSelect }: Props) {
  const schedule = result.schedules[current];
  if (!schedule) {
    return (
      <div className="empty">
        <h2>No schedule fits</h2>
        <ul className="problems">
          {result.problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
        <p className="muted">Change a "Must" to "Prefer", include full sections, or swap a course.</p>
      </div>
    );
  }
  return (
    <>
      <ScheduleList schedules={result.schedules} current={current} onSelect={onSelect} />
      {!result.complete && (
        <p className="muted small">That's a lot of combinations. These are the best found before the search limit.</p>
      )}
      <WeekGrid schedule={schedule} selected={selected} />
      <div className="details">
        <SectionList schedule={schedule} selected={selected} />
        <ScoreBreakdown schedule={schedule} winter={prefs.winter} />
      </div>
    </>
  );
}
