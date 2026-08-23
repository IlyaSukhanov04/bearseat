import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  PutCommand,
  UpdateCommand,
  paginateScan,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import type { Watch } from '../../src/core/watchlist';
import type { StoredWatch } from './diff';

export interface WatchStore {
  list(): Promise<StoredWatch[]>;
  /** Adds a watch. Does nothing if it's already there, so its last count is kept. */
  add(watch: Watch): Promise<void>;
  remove(watch: Watch): Promise<void>;
  /** Remembers how many seats were open. Does nothing if the watch has been removed. */
  saveOpen(watch: Watch, open: number): Promise<void>;
}

const seatKey = ({ course, section }: Watch) => `${course} ${section}`;

/** One item per watch, keyed by term and "CMPUT 302 LEC A1". */
export class DynamoWatchStore implements WatchStore {
  constructor(
    private readonly client: DynamoDBDocumentClient,
    private readonly table: string,
  ) {}

  async list(): Promise<StoredWatch[]> {
    // The table only holds one group's watches, so reading all of it is one cheap request.
    const watches: StoredWatch[] = [];
    for await (const page of paginateScan({ client: this.client }, { TableName: this.table })) {
      for (const item of page.Items ?? []) {
        watches.push({
          term: item.term,
          course: item.course,
          section: item.section,
          ...(item.lastOpen !== undefined && { lastOpen: item.lastOpen }),
        });
      }
    }
    return watches;
  }

  async add(watch: Watch): Promise<void> {
    await ignoreFailedCondition(
      this.client.send(
        new PutCommand({
          TableName: this.table,
          Item: { ...this.key(watch), course: watch.course, section: watch.section },
          ConditionExpression: 'attribute_not_exists(seat)',
        }),
      ),
    );
  }

  async remove(watch: Watch): Promise<void> {
    await this.client.send(new DeleteCommand({ TableName: this.table, Key: this.key(watch) }));
  }

  async saveOpen(watch: Watch, open: number): Promise<void> {
    // Without the condition, this would bring back a watch deleted mid-run.
    await ignoreFailedCondition(
      this.client.send(
        new UpdateCommand({
          TableName: this.table,
          Key: this.key(watch),
          UpdateExpression: 'SET lastOpen = :open',
          ConditionExpression: 'attribute_exists(seat)',
          ExpressionAttributeValues: { ':open': open },
        }),
      ),
    );
  }

  private key(watch: Watch) {
    return { term: watch.term, seat: seatKey(watch) };
  }
}

async function ignoreFailedCondition(request: Promise<unknown>): Promise<void> {
  try {
    await request;
  } catch (error) {
    if (!(error instanceof ConditionalCheckFailedException)) throw error;
  }
}

/** Same behaviour in memory, for tests and the local mock run. */
export class MemoryWatchStore implements WatchStore {
  private readonly items = new Map<string, StoredWatch>();

  async list(): Promise<StoredWatch[]> {
    return [...this.items.values()].map((watch) => ({ ...watch }));
  }

  async add(watch: Watch): Promise<void> {
    const key = this.key(watch);
    if (!this.items.has(key)) this.items.set(key, { ...watch });
  }

  async remove(watch: Watch): Promise<void> {
    this.items.delete(this.key(watch));
  }

  async saveOpen(watch: Watch, open: number): Promise<void> {
    const item = this.items.get(this.key(watch));
    if (item) item.lastOpen = open;
  }

  private key(watch: Watch) {
    return `${watch.term}/${seatKey(watch)}`;
  }
}
