// Loads a watchlist exported from the app into the deployed DynamoDB table.
//
//   npm run watch:import -- watchlist.json --table bearseat-watches [--replace]
//
// --replace also deletes watches that aren't in the file. Uses your normal AWS
// credentials and region.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { parseWatchlist, type Watch } from '../../src/core/watchlist';
import { DynamoWatchStore } from '../src/store';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { table: { type: 'string' }, replace: { type: 'boolean', default: false } },
});
const [file] = positionals;
if (!file || !values.table) {
  console.error('Usage: npm run watch:import -- watchlist.json --table bearseat-watches [--replace]');
  process.exit(1);
}

const watches = parseWatchlist(readFileSync(file, 'utf8'));
const store = new DynamoWatchStore(DynamoDBDocumentClient.from(new DynamoDBClient({})), values.table);
for (const watch of watches) await store.add(watch);

let removed = 0;
if (values.replace) {
  const id = (w: Watch) => JSON.stringify([w.term, w.course, w.section]);
  const keep = new Set(watches.map(id));
  for (const watch of await store.list()) {
    if (keep.has(id(watch))) continue;
    await store.remove(watch);
    removed++;
  }
}
console.log(`Watching ${watches.length} sections${removed > 0 ? `, removed ${removed}` : ''}.`);
