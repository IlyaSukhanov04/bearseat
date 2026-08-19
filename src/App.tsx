import { useMemo, useState } from 'react';
import { CoursePicker } from './components/CoursePicker';
import { Results } from './components/Results';
import { RulesPanel } from './components/RulesPanel';
import { SAMPLE_CATALOG } from './data/catalog';
import { DEFAULT_PREFERENCES, type Preferences } from './solver/score';
import { solve } from './solver/solve';

const EXAMPLE = ['CMPUT 201', 'CMPUT 204', 'CMPUT 302', 'MATH 225', 'ECON 281'];

export function App() {
  const catalog = SAMPLE_CATALOG;
  const [selected, setSelected] = useState<string[]>([]);
  const [prefs, setPrefs] = useState(DEFAULT_PREFERENCES);
  const [current, setCurrent] = useState(0);

  const result = useMemo(
    () => solve(catalog.courses.filter((course) => selected.includes(course.code)), prefs),
    [catalog, selected, prefs],
  );

  // A new search means a new ranking, so go back to the top of it.
  const changeSelected = (next: string[]) => {
    setSelected(next);
    setCurrent(0);
  };
  const changePrefs = (next: Preferences) => {
    setPrefs(next);
    setCurrent(0);
  };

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
          <CoursePicker courses={catalog.courses} selected={selected} onChange={changeSelected} />
          <RulesPanel prefs={prefs} onChange={changePrefs} />
        </div>
        <main className="main">
          {selected.length === 0 ? (
            <div className="empty">
              <h2>Pick your courses</h2>
              <p className="muted">
                bearseat tries every combination of lectures, labs and seminars, and shows the ones that fit your
                rules best.
              </p>
              <button className="button primary" onClick={() => changeSelected(EXAMPLE)}>
                Try an example term
              </button>
            </div>
          ) : (
            <Results result={result} selected={selected} prefs={prefs} current={current} onSelect={setCurrent} />
          )}
        </main>
      </div>
    </>
  );
}
