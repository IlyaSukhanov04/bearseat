import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ConditionalCheckFailedException, type DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { SNSClient } from '@aws-sdk/client-sns';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SeatAlert } from '../aws/src/diff';
import { depsFromEnv, handler } from '../aws/src/handler';
import { alertHeadline, discordNotifier, snsNotifier, type Notifier } from '../aws/src/notify';
import { DynamoWatchStore, MemoryWatchStore } from '../aws/src/store';
import { fetchCatalog, runWatcher } from '../aws/src/watcher';
import { toSnapshot } from '../src/core/snapshot';
import type { Catalog } from '../src/core/types';
import { FALL_2026 } from '../src/data/catalog';
import { makeCourse } from './helpers';

const WATCH = { term: 'Fall 2026', course: 'CMPUT 302', section: 'LEC A1' };
const catalog = (enrolled: number): Catalog => ({
  term: FALL_2026,
  courses: [makeCourse('CMPUT 302', `LEC A1 | TR 11:00-12:20 | CSC B-10 | ${enrolled}/60`)],
});
const alert = (open: number): SeatAlert => ({
  watch: WATCH,
  courseTitle: 'Introduction to Human Computer Interaction',
  section: catalog(60 - open).courses[0]!.sections[0]!,
  open,
});

function recorder(name = 'test'): Notifier & { sent: string[]; broken: boolean } {
  return {
    name,
    sent: [],
    broken: false,
    async send(a) {
      if (this.broken) throw new Error('down');
      this.sent.push(alertHeadline(a));
    },
  };
}

async function setup(notifiers: Notifier[]) {
  const store = new MemoryWatchStore();
  await store.add(WATCH);
  const log = vi.fn();
  const check = (enrolled: number) =>
    runWatcher({ store, notifiers, log, loadCatalog: async () => catalog(enrolled) });
  return { store, log, check };
}

/** A real HTTP server, so fetch, headers and bodies are exercised for real. */
async function serve(reply: (request: IncomingMessage, body: string) => [number, string, Record<string, string>?]) {
  const server = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => {
      const [status, text, headers] = reply(request, body);
      response.writeHead(status, headers).end(text);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  cleanups.push(() => server.close());
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
}

const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup());
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('watcher runs', () => {
  it('alerts once per opening', async () => {
    const channel = recorder();
    const { check } = await setup([channel]);
    for (const enrolled of [60, 59, 59, 58, 60, 57]) await check(enrolled);
    expect(channel.sent).toEqual(['CMPUT 302 LEC A1: 1 seat opened!', 'CMPUT 302 LEC A1: 3 seats opened!']);
  });

  it('retries on the next run when no channel accepted the alert', async () => {
    const channel = recorder('Discord');
    const { check, log } = await setup([channel]);
    await check(60);
    channel.broken = true;
    expect(await check(59)).toMatchObject({ alerted: 0, undelivered: 1 });
    expect(log).toHaveBeenCalledWith('Discord failed: Error: down');
    channel.broken = false;
    expect(await check(59)).toMatchObject({ alerted: 1, undelivered: 0 });
  });

  it('counts an alert as delivered if any channel took it', async () => {
    const [up, down] = [recorder(), recorder()];
    down.broken = true;
    const { check } = await setup([down, up]);
    await check(59);
    await check(59);
    expect(up.sent).toHaveLength(1);
  });

  it('logs watches the snapshot does not have', async () => {
    const { store, check, log } = await setup([recorder()]);
    await store.add({ ...WATCH, section: 'LEC Z9' });
    expect(await check(60)).toEqual({ checked: 2, alerted: 0, undelivered: 0, missing: 1 });
    expect(log).toHaveBeenCalledWith('Not in the snapshot: Fall 2026, CMPUT 302 LEC Z9');
  });

  it('does not download anything with no watches', async () => {
    const loadCatalog = vi.fn();
    await runWatcher({ store: new MemoryWatchStore(), notifiers: [], loadCatalog });
    expect(loadCatalog).not.toHaveBeenCalled();
  });
});

describe('Discord', () => {
  it('posts an embed that cannot ping anyone', async () => {
    const bodies: string[] = [];
    const url = await serve((_, body) => (bodies.push(body), [204, '']));
    await discordNotifier(url).send(alert(1));
    const payload = JSON.parse(bodies[0]!);
    expect(payload.embeds[0].title).toBe('CMPUT 302 LEC A1: 1 seat opened!');
    expect(payload.embeds[0].description).toContain('TR 11:00 a.m. to 12:20 p.m., CSC B-10');
    expect(payload.allowed_mentions).toEqual({ parse: [] });
  });

  it('waits and tries again when rate limited', async () => {
    let calls = 0;
    const url = await serve(() => (++calls === 1 ? [429, '', { 'retry-after': '0.05' }] : [204, '']));
    await discordNotifier(url).send(alert(1));
    expect(calls).toBe(2);
  });

  it('rejects when the webhook has been deleted', async () => {
    const url = await serve(() => [404, '']);
    await expect(discordNotifier(url).send(alert(1))).rejects.toThrow('Discord replied 404');
  });
});

describe('SNS', () => {
  it('publishes with a subject SNS accepts', async () => {
    const send = vi.fn().mockResolvedValue({});
    const odd = { ...alert(2), watch: { ...WATCH, course: 'FRANÇ 100' } };
    await snsNotifier({ send } as unknown as SNSClient, 'arn:topic').send(odd);
    const { input } = send.mock.calls[0]![0];
    expect(input).toMatchObject({ TopicArn: 'arn:topic', Subject: 'FRAN? 100 LEC A1: 2 seats opened!' });
    expect(input.Message).toContain('FRANÇ 100 LEC A1: 2 seats opened!');
  });
});

describe('DynamoDB store', () => {
  const conditionFailed = () =>
    new ConditionalCheckFailedException({ message: 'The conditional request failed', $metadata: {} });
  function dynamo(send: (command: { input: any }) => Promise<unknown>) {
    const client = DynamoDBDocumentClient.from({ config: {} } as unknown as DynamoDBClient);
    client.send = vi.fn(send) as typeof client.send;
    return { client, store: new DynamoWatchStore(client, 'watches') };
  }

  it('reads every page', async () => {
    const { store } = dynamo(async ({ input }) =>
      input.ExclusiveStartKey
        ? { Items: [{ ...WATCH, section: 'LAB D01', seat: 'x' }] }
        : { Items: [{ ...WATCH, seat: 'x', lastOpen: 0 }], LastEvaluatedKey: { seat: 'x' } },
    );
    expect(await store.list()).toEqual([
      { ...WATCH, lastOpen: 0 },
      { ...WATCH, section: 'LAB D01' },
    ]);
  });

  it('keeps an existing watch, and leaves a deleted one deleted', async () => {
    const { client, store } = dynamo(async () => Promise.reject(conditionFailed()));
    await store.add(WATCH);
    await store.saveOpen(WATCH, 1);
    const [add, save] = vi.mocked(client.send).mock.calls.map(([command]) => command.input as any);
    expect(add).toMatchObject({
      Item: { term: 'Fall 2026', seat: 'CMPUT 302 LEC A1' },
      ConditionExpression: 'attribute_not_exists(seat)',
    });
    expect(save).toMatchObject({
      Key: { term: 'Fall 2026', seat: 'CMPUT 302 LEC A1' },
      ConditionExpression: 'attribute_exists(seat)',
    });
  });

  it('lets other errors through', async () => {
    const { store } = dynamo(async () => Promise.reject(new Error('throttled')));
    await expect(store.saveOpen(WATCH, 1)).rejects.toThrow('throttled');
  });
});

describe('Lambda handler', () => {
  const env = { SNAPSHOT_URL: 'http://x', TABLE_NAME: 'watches', DISCORD_WEBHOOK_URL: 'http://y' };

  it('says which setting is missing', () => {
    expect(() => depsFromEnv({})).toThrow('SNAPSHOT_URL is not set');
    expect(() => depsFromEnv({ ...env, TABLE_NAME: '' })).toThrow('TABLE_NAME is not set');
    expect(() => depsFromEnv({ ...env, DISCORD_WEBHOOK_URL: undefined })).toThrow(/Set DISCORD_WEBHOOK_URL or/);
    expect(depsFromEnv(env).notifiers.map((n) => n.name)).toEqual(['Discord']);
  });

  it('goes from snapshot URL to Discord message, and fails loudly if Discord does', async () => {
    let webhookStatus = 204;
    const messages: string[] = [];
    const url = await serve((request, body) => {
      if (request.method === 'GET') return [200, JSON.stringify(toSnapshot(catalog(59)))];
      messages.push(JSON.parse(body).embeds[0].title);
      return [webhookStatus, ''];
    });
    vi.stubEnv('SNAPSHOT_URL', url);
    vi.stubEnv('TABLE_NAME', 'watches');
    vi.stubEnv('DISCORD_WEBHOOK_URL', url);
    vi.stubEnv('SNS_TOPIC_ARN', '');
    vi.stubEnv('AWS_REGION', 'ca-west-1');
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(DynamoWatchStore.prototype, 'list').mockResolvedValue([{ ...WATCH, lastOpen: 0 }]);
    const save = vi.spyOn(DynamoWatchStore.prototype, 'saveOpen').mockResolvedValue();

    expect(await handler()).toEqual({ checked: 1, alerted: 1, undelivered: 0, missing: 0 });
    expect(messages).toEqual(['CMPUT 302 LEC A1: 1 seat opened!']);
    expect(save).toHaveBeenCalledWith(expect.objectContaining(WATCH), 1);

    webhookStatus = 500;
    await expect(handler()).rejects.toThrow('Undelivered alerts: 1');
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('reports a snapshot that will not download', async () => {
    const url = await serve(() => [503, '']);
    await expect(fetchCatalog(url)).rejects.toThrow('Snapshot request replied 503');
  });
});
