import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { SNSClient } from '@aws-sdk/client-sns';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { discordNotifier, snsNotifier, type Notifier } from './notify';
import { DynamoWatchStore } from './store';
import { fetchCatalog, runWatcher, type RunSummary, type WatcherDeps } from './watcher';

type Env = Record<string, string | undefined>;

function required(env: Env, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

export function depsFromEnv(env: Env): WatcherDeps {
  const snapshotUrl = required(env, 'SNAPSHOT_URL');
  const table = required(env, 'TABLE_NAME');
  const notifiers: Notifier[] = [];
  if (env.DISCORD_WEBHOOK_URL) notifiers.push(discordNotifier(env.DISCORD_WEBHOOK_URL));
  if (env.SNS_TOPIC_ARN) notifiers.push(snsNotifier(new SNSClient({}), env.SNS_TOPIC_ARN));
  if (notifiers.length === 0) throw new Error('Set DISCORD_WEBHOOK_URL or SNS_TOPIC_ARN');

  return {
    store: new DynamoWatchStore(DynamoDBDocumentClient.from(new DynamoDBClient({})), table),
    notifiers,
    loadCatalog: () => fetchCatalog(snapshotUrl),
  };
}

let deps: WatcherDeps | undefined;

/** Lambda entry point, run by EventBridge every 5 minutes. */
export async function handler(): Promise<RunSummary> {
  deps ??= depsFromEnv(process.env);
  const summary = await runWatcher(deps);
  console.log(JSON.stringify(summary));
  // Counts as an error in CloudWatch, so a broken webhook doesn't go unnoticed.
  if (summary.undelivered > 0) throw new Error(`Undelivered alerts: ${summary.undelivered}`);
  return summary;
}
