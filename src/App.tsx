import { useMemo, useState, type ChangeEvent } from 'react';
import { CoursePicker } from './components/CoursePicker';
import { Results } from './components/Results';
import { RulesPanel } from './components/RulesPanel';
import { WalkMatrix } from './components/WalkMatrix';
import { WatchPanel } from './components/WatchPanel';
import { scheduleToIcs } from './core/calendar';
import { parseSnapshot, parseSnapshotText, toSnapshot } from './core/snapshot';
import { parseWatchlist } from './core/watchlist';
import { SAMPLE_CATALOG } from './data/catalog';
import { DEFAULT_PREFERENCES, type Preferences } from './solver/score';
import { solve } from './solver/solve';
import { download, useStored } from './storage';

const EXAMPLE = ['CMPUT 201', 'CMPUT 204', 'CMPUT 302', 'MATH 225', 'ECON 281'];

export function App() {
  /** Null while on the sample catalogue, so app updates to the sample aren't hidden by an old copy. */
  const [imported, setImported] = useStored('snapshot', null, (value) =>
    value === null ? null : toSnapshot(parseSnapshot(value)),
  );
  const [picked, setPicked] = useStored<string[]>('courses', [], (value) => (value as unknown[]).map(String));
  const [prefs, setPrefs] = useStored<Preferences>('rules', DEFAULT_PREFERENCES, (value) => ({
    ...DEFAULT_PREFERENCES,
    ...(value as Partial<Preferences>),
  }));
  const [watches, setWatches] = useStored('watches', [], (value) => parseWatchlist(JSON.stringify(value)));
  const [current, setCurrent] = useState(0);
  const [importError, setImportError] = useState('');

  const catalog = useMemo(() => (imported ? parseSnapshot(imported) : SAMPLE_CATALOG), [imported]);
  const { selected, courses, result } = useMemo(() => {
    // Keep the order courses were picked in, minus any this catalogue doesn't have.
    const courses = picked.flatMap((code) => catalog.courses.find((course) => course.code === code) ?? []);
    return { courses, selected: courses.map((c) => c.code), result: solve(courses, prefs) };
  }, [catalog, picked, prefs]);
  const schedule = result.schedules[current];

  // A new search means a new ranking, so go back to the top of it.
  const changeCourses = (next: string[]) => {
    setPicked(next);
    setCurrent(0);
  };
  const changePrefs = (next: Preferences) => {
    setPrefs(next);
    setCurrent(0);
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      setImported(toSnapshot(parseSnapshotText(await file.text())));
      setImportError('');
      setCurrent(0);
    } catch (error) {
      setImportError(`Couldn't import ${file.name}. ${(error as Error).message}`);
    }
    input.value = ''; // so picking the same file again fires a change
  };

  return (
    <>
      <header className="topbar">
        <h1>
          bear<span>seat</span>
        </h1>
        <span className="muted">
          {catalog.term.name}, {imported ? 'imported snapshot' : 'sample sections'}
        </span>
        <div className="actions">
          {imported && (
            <button className="button" onClick={() => setImported(null)}>
              Back to sample
            </button>
          )}
          <div>
            <input
              id="import"
              className="file-input"
              type="file"
              accept=".json,application/json"
              onChange={importFile}
            />
            <label className="button" htmlFor="import">
              Import snapshot
            </label>
          </div>
          <button
            className="button"
            onClick={() =>
              download('snapshot.json', 'application/json', `${JSON.stringify(toSnapshot(catalog), null, 2)}\n`)
            }
          >
            Export snapshot
          </button>
          <button
            className="button primary"
            disabled={!schedule}
            onClick={() =>
              schedule && download('bearseat.ics', 'text/calendar', scheduleToIcs(schedule.picks, catalog.term))
            }
          >
            Add to calendar (.ics)
          </button>
        </div>
      </header>
      {importError && (
        <p className="notice" role="alert">
          {importError}
        </p>
      )}
      <div className="layout">
        <div className="sidebar">
          <CoursePicker courses={catalog.courses} selected={selected} onChange={changeCourses} />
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
              {!imported && (
                <button className="button primary" onClick={() => changeCourses(EXAMPLE)}>
                  Try an example term
                </button>
              )}
            </div>
          ) : (
            <>
              <Results result={result} selected={selected} prefs={prefs} current={current} onSelect={setCurrent} />
              <WatchPanel term={catalog.term.name} courses={courses} watches={watches} onChange={setWatches} />
            </>
          )}
          <WalkMatrix winter={prefs.winter} />
        </main>
      </div>
    </>
  );
}
