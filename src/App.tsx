import { useMemo, useState } from 'react';
import { CoursePicker } from './components/CoursePicker';
import { RulesPanel } from './components/RulesPanel';
import { SAMPLE_CATALOG } from './data/catalog';
import { DEFAULT_PREFERENCES } from './solver/score';
import { solve } from './solver/solve';

export function App() {
  const catalog = SAMPLE_CATALOG;
  const [selected, setSelected] = useState<string[]>([]);
  const [prefs, setPrefs] = useState(DEFAULT_PREFERENCES);

  const result = useMemo(
    () => solve(catalog.courses.filter((course) => selected.includes(course.code)), prefs),
    [catalog, selected, prefs],
  );

  return (
    <>
      <header className="topbar">
        <h1>
          bear<span>seat</span>
        </h1>
        <span className="muted">{catalog.term.name}</span>
      </header>
      <div className="layout">
        <div className="sidebar">
          <CoursePicker courses={catalog.courses} selected={selected} onChange={setSelected} />
          <RulesPanel prefs={prefs} onChange={setPrefs} />
        </div>
        <main className="main">
          <p className="muted">{result.schedules.length} schedules</p>
        </main>
      </div>
    </>
  );
}
