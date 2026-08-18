import { useId, type ReactNode } from 'react';
import { formatTime } from '../core/time';
import type { Mode, Preferences } from '../solver/score';

interface Props {
  prefs: Preferences;
  onChange: (prefs: Preferences) => void;
}

const MODES: [Mode, string][] = [
  ['off', 'Off'],
  ['prefer', 'Prefer'],
  ['require', 'Must'],
];

const START_TIMES = [9, 10, 11, 12, 13].map((hour) => hour * 60);
const WALK_LIMITS = [3, 5, 7, 10, 12];

function ModeRule({ mode, onMode, children }: { mode: Mode; onMode: (mode: Mode) => void; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <div className="rule-head" id={id}>
        {children}
      </div>
      <div className="segments">
        {MODES.map(([value, label]) => (
          <label key={value}>
            <input type="radio" name={id} checked={mode === value} onChange={() => onMode(value)} />
            {label}
          </label>
        ))}
      </div>
    </div>
  );
}

function Toggle(props: { checked: boolean; onChange: (on: boolean) => void; label: string; hint: string }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={props.checked} onChange={(e) => props.onChange(e.target.checked)} />
      <span>{props.label}</span>
      <span className="muted small">{props.hint}</span>
    </label>
  );
}

export function RulesPanel({ prefs, onChange }: Props) {
  const set = (change: Partial<Preferences>) => onChange({ ...prefs, ...change });
  const { earliestStart, maxWalk } = prefs;

  return (
    <section className="panel" aria-labelledby="rules-heading">
      <h2 id="rules-heading">Rules</h2>
      <div className="rules">
        <ModeRule mode={earliestStart.mode} onMode={(mode) => set({ earliestStart: { ...earliestStart, mode } })}>
          No classes before
          <select
            aria-label="Earliest start"
            value={earliestStart.minutes}
            onChange={(e) => set({ earliestStart: { ...earliestStart, minutes: Number(e.target.value) } })}
          >
            {START_TIMES.map((minutes) => (
              <option key={minutes} value={minutes}>
                {formatTime(minutes)}
              </option>
            ))}
          </select>
        </ModeRule>
        <ModeRule mode={prefs.fridayLabs} onMode={(fridayLabs) => set({ fridayLabs })}>
          No Friday labs
        </ModeRule>
        <ModeRule mode={maxWalk.mode} onMode={(mode) => set({ maxWalk: { ...maxWalk, mode } })}>
          Back-to-back walks up to
          <select
            aria-label="Longest walk"
            value={maxWalk.minutes}
            onChange={(e) => set({ maxWalk: { ...maxWalk, minutes: Number(e.target.value) } })}
          >
            {WALK_LIMITS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} min
              </option>
            ))}
          </select>
        </ModeRule>
        <Toggle
          checked={prefs.winter}
          onChange={(winter) => set({ winter })}
          label="Edmonton winter mode"
          hint="Walk through pedways where they connect, and avoid time outside."
        />
        <Toggle
          checked={prefs.compact}
          onChange={(compact) => set({ compact })}
          label="Compact days"
          hint="Fewer days on campus, shorter gaps."
        />
        <Toggle
          checked={prefs.includeFull}
          onChange={(includeFull) => set({ includeFull })}
          label="Include full sections"
          hint="Plan around a seat you're waiting for."
        />
      </div>
    </section>
  );
}
