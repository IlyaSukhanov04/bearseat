import { parseSnapshotText } from '../../src/core/snapshot';
import type { Catalog } from '../../src/core/types';
import { diffSeats, type SeatAlert } from './diff';
import type { Notifier } from './notify';
import type { WatchStore } from './store';

export interface WatcherDeps {
  store: WatchStore;
  notifiers: Notifier[];
  loadCatalog: () => Promise<Catalog>;
  log?: (message: string) => void;
}

export interface RunSummary {
  checked: number;
  alerted: number;
  /** Alerts no channel accepted. They are tried again on the next run. */
  undelivered: number;
  missing: number;
}

export async function fetchCatalog(url: string): Promise<Catalog> {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Snapshot request replied ${response.status}`);
  return parseSnapshotText(await response.text());
}

/** One check: load, compare, alert, remember. */
export async function runWatcher({ store, notifiers, loadCatalog, log = console.log }: WatcherDeps): Promise<RunSummary> {
  const watches = await store.list();
  if (watches.length === 0) return { checked: 0, alerted: 0, undelivered: 0, missing: 0 };

  const { alerts, updates, missing } = diffSeats(watches, await loadCatalog());
  for (const watch of missing) log(`Not in the snapshot: ${watch.term}, ${watch.course} ${watch.section}`);
  for (const { watch, open } of updates) await store.saveOpen(watch, open);

  let alerted = 0;
  for (const alert of alerts) {
    // Only remember the seat once someone has been told, so a failed message is retried next run.
    if (await deliver(alert, notifiers, log)) {
      await store.saveOpen(alert.watch, alert.open);
      alerted++;
    }
  }
  return { checked: watches.length, alerted, undelivered: alerts.length - alerted, missing: missing.length };
}

/** Sends to every channel. One success is enough: retrying would repeat it there. */
async function deliver(alert: SeatAlert, notifiers: Notifier[], log: (message: string) => void): Promise<boolean> {
  const results = await Promise.allSettled(notifiers.map((notifier) => notifier.send(alert)));
  results.forEach((result, i) => {
    if (result.status === 'rejected') log(`${notifiers[i]!.name} failed: ${result.reason}`);
  });
  return results.some((result) => result.status === 'fulfilled');
}
