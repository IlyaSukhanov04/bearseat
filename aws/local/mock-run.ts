// Runs the real watcher against a pretend campus: no AWS account, no network.
//
//   npm run watch:mock                            watch CMPUT 302 LEC A1
//   npm run watch:mock -- watchlist.json          watch what you exported from the app
//   DISCORD_WEBHOOK_URL=... npm run watch:mock    send the alerts to your own channel
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { toSnapshot } from '../../src/core/snapshot';
import { parseWatchlist } from '../../src/core/watchlist';
import { SAMPLE_CATALOG } from '../../src/data/catalog';
import { discordNotifier } from '../src/notify';
import { MemoryWatchStore } from '../src/store';
import { fetchCatalog, runWatcher } from '../src/watcher';

const TERM = SAMPLE_CATALOG.term.name;
/** Open seats in every watched section, one entry per 5-minute check. */
const STORY = [
  { open: 0, note: 'full' },
  { open: 1, note: 'someone drops' },
  { open: 1, note: 'still open, so no second message' },
  { open: 0, note: 'taken' },
  { open: 2, note: 'two people drop' },
];

const file = process.argv[2];
const watches = file
  ? parseWatchlist(readFileSync(file, 'utf8'))
  : [{ term: TERM, course: 'CMPUT 302', section: 'LEC A1' }];
const watched = new Set(watches.map((w) => `${w.course} ${w.section}`));

let open = 0;
const server = createServer((request, response) => {
  if (request.method === 'GET') {
    const snapshot = toSnapshot(SAMPLE_CATALOG);
    for (const course of snapshot.courses) {
      for (const section of course.sections) {
        if (watched.has(`${course.code} ${section.id}`)) section.enrolled = section.capacity - open;
      }
    }
    response.end(JSON.stringify(snapshot));
    return;
  }
  // Stands in for Discord.
  let body = '';
  request.on('data', (chunk) => (body += chunk));
  request.on('end', () => {
    const [embed] = JSON.parse(body).embeds;
    console.log(`\n    [Discord] ${embed.title}`);
    for (const line of embed.description.split('\n')) console.log(`              ${line}`);
    console.log();
    response.writeHead(204).end();
  });
});
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
const local = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;

const store = new MemoryWatchStore();
for (const watch of watches) await store.add(watch);
const notifiers = [discordNotifier(process.env.DISCORD_WEBHOOK_URL || local)];

console.log(`Watching ${[...watched].join(', ')}\n`);
for (const [i, step] of STORY.entries()) {
  open = step.open;
  const clock = `${9 + Math.floor((i * 5) / 60)}:${String((i * 5) % 60).padStart(2, '0')}`;
  console.log(`${clock}  ${open} open  (${step.note})`);
  const summary = await runWatcher({ store, notifiers, loadCatalog: () => fetchCatalog(local) });
  if (summary.undelivered > 0) process.exitCode = 1;
}
server.close();
