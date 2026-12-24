import { MongoClient, type Collection, type Db as MongoDatabase, type Document } from 'mongodb';
import type { Config } from './config.js';

export type CounterName = 'categories' | 'users' | 'products' | 'orders' | 'media_files';

export interface CounterDoc extends Document {
  _id: CounterName;
  seq: number;
}

export interface CreateDbOptions {
  ensureIndexes?: boolean;
}

export function mongoDbNameFromUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    const path = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
    return path !== '' ? path : 'manybench';
  } catch {
    return 'manybench';
  }
}

export class MongoDb {
  readonly driver = 'mongodb' as const;

  constructor(
    private readonly client: MongoClient,
    readonly database: MongoDatabase,
  ) {}

  collection<T extends Document = Document>(name: string): Collection<T> {
    return this.database.collection<T>(name);
  }

  startSession() {
    return this.client.startSession();
  }

  async ensureIndexes(): Promise<void> {
    await Promise.all([
      this.collection('categories').createIndexes([
        { key: { id: 1 }, name: 'id_1', unique: true },
        { key: { slug: 1 }, name: 'slug_1', unique: true },
      ]),
      this.collection('users').createIndexes([
        { key: { id: 1 }, name: 'id_1', unique: true },
        { key: { email: 1 }, name: 'email_1', unique: true },
        { key: { region: 1 }, name: 'region_1' },
        { key: { tier: 1 }, name: 'tier_1' },
      ]),
      this.collection('products').createIndexes([
        { key: { id: 1 }, name: 'id_1', unique: true },
        { key: { sku: 1 }, name: 'sku_1', unique: true },
        { key: { category_id: 1, price_cents: -1 }, name: 'category_id_1_price_cents_-1' },
        { key: { name: 'text', description: 'text' }, name: 'name_text_description_text' },
      ]),
      this.collection('orders').createIndexes([
        { key: { id: 1 }, name: 'id_1', unique: true },
        { key: { user_id: 1 }, name: 'user_id_1' },
        { key: { product_id: 1 }, name: 'product_id_1' },
        { key: { status: 1, created_at: -1 }, name: 'status_1_created_at_-1' },
      ]),
      this.collection('media_files').createIndexes([
        { key: { id: 1 }, name: 'id_1', unique: true },
      ]),
    ]);
  }

  async nextId(name: CounterName): Promise<number> {
    const counters = this.collection<CounterDoc>('counters');
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const doc = await counters.findOneAndUpdate(
          { _id: name },
          { $inc: { seq: 1 } },
          { upsert: true, returnDocument: 'after' },
        );
        if (!doc) throw new Error(`Failed to allocate id for ${name}`);
        return doc.seq;
      } catch (err: any) {
        // Two concurrent first-time upserts can race on the unique _id; retry.
        if (err?.code === 11000 && attempt < 4) continue;
        throw err;
      }
    }
    throw new Error(`Failed to allocate id for ${name}`);
  }

  async dropCollection(name: string): Promise<void> {
    try {
      await this.collection(name).drop();
    } catch (err: any) {
      if (err?.code === 26 || err?.codeName === 'NamespaceNotFound') return;
      throw err;
    }
  }

  async close(): Promise<void> {
    await this.client.close();
  }
}

export async function createDb(config: Config, options: CreateDbOptions = {}): Promise<MongoDb> {
  const client = new MongoClient(config.databaseUrl, {
    maxPoolSize: config.dbMaxConns,
    tls: config.dbTls,
    ...(config.dbTls ? { tlsAllowInvalidCertificates: true } : {}),
  });
  await client.connect();
  const db = new MongoDb(client, client.db(mongoDbNameFromUrl(config.databaseUrl)));
  if (options.ensureIndexes !== false) {
    await db.ensureIndexes();
  }
  return db;
}
