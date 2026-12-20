import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import Database from 'better-sqlite3';
import pg from 'pg';
import QueryStream from 'pg-query-stream';
import mysql from 'mysql2/promise';
import { MYSQL_SCHEMA, POSTGRES_SCHEMA, SQLITE_SCHEMA } from './schema.js';
import type { Config, DbDriver } from './config.js';

export interface RunResult {
  changes: number;
  lastInsertRowid: number;
}

export interface Tx {
  query<T = any>(sql: string, params?: unknown[]): Promise<T[]>;
  get<T = any>(sql: string, params?: unknown[]): Promise<T | null>;
  execute(sql: string, params?: unknown[]): Promise<RunResult>;
  insert(sql: string, params?: unknown[]): Promise<number>;
}

export interface Db extends Tx {
  readonly driver: DbDriver;
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
  streamQuery<T = any>(sql: string, params?: unknown[]): AsyncIterable<T>;
  close(): Promise<void>;
}

const SQLITE_PRAGMAS = [
  'PRAGMA journal_mode = WAL;',
  'PRAGMA synchronous = NORMAL;',
  'PRAGMA busy_timeout = 5000;',
  'PRAGMA foreign_keys = ON;',
  'PRAGMA cache_size = -32000;',
  'PRAGMA temp_store = MEMORY;',
  'PRAGMA mmap_size = 1073741824;',
].join('\n');

function sqliteParams(params: unknown[] | undefined): unknown[] {
  if (!params) return [];
  return params.map((p) => (p === undefined ? null : p));
}

class Mutex {
  private tail: Promise<void> = Promise.resolve();

  async runExclusive<T>(fn: () => Promise<T> | T): Promise<T> {
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    const previous = this.tail;
    this.tail = previous.then(() => next);
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  }
}

export function parseSqlitePath(rawUrl: string): string {
  let p = rawUrl.trim();
  if (p.startsWith('sqlite://')) {
    p = p.slice('sqlite://'.length);
  } else if (p.startsWith('sqlite:')) {
    p = p.slice('sqlite:'.length);
  }
  if (p.startsWith('file:')) {
    p = p.slice('file:'.length);
  }
  return p;
}

class SqliteDb implements Db {
  readonly driver = 'sqlite' as const;
  private readonly writer: Database.Database;
  private readonly reader: Database.Database;
  private readonly writeMutex = new Mutex();
  private closed = false;

  constructor(writer: Database.Database, reader: Database.Database) {
    this.writer = writer;
    this.reader = reader;
  }

  private makeWriterTx(): Tx {
    return {
      query: async <T = any>(sql: string, params?: unknown[]): Promise<T[]> => {
        return this.writer.prepare(sql).all(...sqliteParams(params)) as T[];
      },
      get: async <T = any>(sql: string, params?: unknown[]): Promise<T | null> => {
        const row = this.writer.prepare(sql).get(...sqliteParams(params));
        return (row as T | undefined) ?? null;
      },
      execute: async (sql: string, params?: unknown[]): Promise<RunResult> => {
        const info = this.writer.prepare(sql).run(...sqliteParams(params));
        return { changes: info.changes, lastInsertRowid: Number(info.lastInsertRowid) };
      },
      insert: async (sql: string, params?: unknown[]): Promise<number> => {
        const info = this.writer.prepare(sql).run(...sqliteParams(params));
        return Number(info.lastInsertRowid);
      },
    };
  }

  async query<T = any>(sql: string, params?: unknown[]): Promise<T[]> {
    return this.reader.prepare(sql).all(...sqliteParams(params)) as T[];
  }

  async get<T = any>(sql: string, params?: unknown[]): Promise<T | null> {
    const row = this.reader.prepare(sql).get(...sqliteParams(params));
    return (row as T | undefined) ?? null;
  }

  async execute(sql: string, params?: unknown[]): Promise<RunResult> {
    return this.writeMutex.runExclusive(() => {
      const info = this.writer.prepare(sql).run(...sqliteParams(params));
      return { changes: info.changes, lastInsertRowid: Number(info.lastInsertRowid) };
    });
  }

  async insert(sql: string, params?: unknown[]): Promise<number> {
    return this.writeMutex.runExclusive(() => {
      const info = this.writer.prepare(sql).run(...sqliteParams(params));
      return Number(info.lastInsertRowid);
    });
  }

  async transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.writeMutex.runExclusive(async () => {
      this.writer.exec('BEGIN IMMEDIATE');
      try {
        const result = await fn(this.makeWriterTx());
        this.writer.exec('COMMIT');
        return result;
      } catch (err) {
        try {
          this.writer.exec('ROLLBACK');
        } catch {
          // Ignore rollback errors (e.g. transaction already closed by SQLite).
        }
        throw err;
      }
    });
  }

  async *streamQuery<T = any>(sql: string, params?: unknown[]): AsyncIterable<T> {
    const stmt = this.reader.prepare(sql);
    for (const row of stmt.iterate(...sqliteParams(params))) {
      yield row as T;
    }
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    this.writer.close();
    this.reader.close();
  }
}

function toPgPlaceholders(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

class PostgresDb implements Db {
  readonly driver = 'postgres' as const;
  private readonly pool: pg.Pool;

  constructor(pool: pg.Pool) {
    this.pool = pool;
  }

  private makeClientTx(client: pg.PoolClient): Tx {
    return {
      query: async <T = any>(sql: string, params?: unknown[]): Promise<T[]> => {
        const res = await client.query(toPgPlaceholders(sql), params as any[]);
        return res.rows as T[];
      },
      get: async <T = any>(sql: string, params?: unknown[]): Promise<T | null> => {
        const res = await client.query(toPgPlaceholders(sql), params as any[]);
        return (res.rows[0] as T | undefined) ?? null;
      },
      execute: async (sql: string, params?: unknown[]): Promise<RunResult> => {
        const res = await client.query(toPgPlaceholders(sql), params as any[]);
        return { changes: res.rowCount ?? 0, lastInsertRowid: 0 };
      },
      insert: async (sql: string, params?: unknown[]): Promise<number> => {
        const res = await client.query(`${toPgPlaceholders(sql)} RETURNING id`, params as any[]);
        return Number(res.rows[0].id);
      },
    };
  }

  async query<T = any>(sql: string, params?: unknown[]): Promise<T[]> {
    const res = await this.pool.query(toPgPlaceholders(sql), params as any[]);
    return res.rows as T[];
  }

  async get<T = any>(sql: string, params?: unknown[]): Promise<T | null> {
    const res = await this.pool.query(toPgPlaceholders(sql), params as any[]);
    return (res.rows[0] as T | undefined) ?? null;
  }

  async execute(sql: string, params?: unknown[]): Promise<RunResult> {
    const res = await this.pool.query(toPgPlaceholders(sql), params as any[]);
    return { changes: res.rowCount ?? 0, lastInsertRowid: 0 };
  }

  async insert(sql: string, params?: unknown[]): Promise<number> {
    const res = await this.pool.query(`${toPgPlaceholders(sql)} RETURNING id`, params as any[]);
    return Number(res.rows[0].id);
  }

  async transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(this.makeClientTx(client));
      await client.query('COMMIT');
      return result;
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // Ignore rollback errors.
      }
      throw err;
    } finally {
      client.release();
    }
  }

  async *streamQuery<T = any>(sql: string, params?: unknown[]): AsyncIterable<T> {
    const client = await this.pool.connect();
    const qs = new QueryStream(toPgPlaceholders(sql), params as any[], { batchSize: 1000 });
    const stream = client.query(qs);
    try {
      for await (const row of stream) {
        yield row as T;
      }
    } finally {
      stream.destroy();
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

function splitSqlStatements(sql: string): string[] {
  return sql
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

class MysqlDb implements Db {
  readonly driver = 'mysql' as const;
  private readonly pool: mysql.Pool;

  constructor(pool: mysql.Pool) {
    this.pool = pool;
  }

  private makeConnectionTx(conn: mysql.PoolConnection): Tx {
    return {
      query: async <T = any>(sql: string, params?: unknown[]): Promise<T[]> => {
        const [rows] = await conn.query(sql, params);
        return rows as T[];
      },
      get: async <T = any>(sql: string, params?: unknown[]): Promise<T | null> => {
        const [rows] = await conn.query(sql, params);
        const arr = rows as T[];
        return arr[0] ?? null;
      },
      execute: async (sql: string, params?: unknown[]): Promise<RunResult> => {
        const [result] = await conn.query(sql, params);
        const header = result as mysql.ResultSetHeader;
        return { changes: header.affectedRows ?? 0, lastInsertRowid: Number(header.insertId ?? 0) };
      },
      insert: async (sql: string, params?: unknown[]): Promise<number> => {
        const [result] = await conn.query(sql, params);
        return Number((result as mysql.ResultSetHeader).insertId);
      },
    };
  }

  async query<T = any>(sql: string, params?: unknown[]): Promise<T[]> {
    const [rows] = await this.pool.query(sql, params);
    return rows as T[];
  }

  async get<T = any>(sql: string, params?: unknown[]): Promise<T | null> {
    const [rows] = await this.pool.query(sql, params);
    const arr = rows as T[];
    return arr[0] ?? null;
  }

  async execute(sql: string, params?: unknown[]): Promise<RunResult> {
    const [result] = await this.pool.query(sql, params);
    const header = result as mysql.ResultSetHeader;
    return { changes: header.affectedRows ?? 0, lastInsertRowid: Number(header.insertId ?? 0) };
  }

  async insert(sql: string, params?: unknown[]): Promise<number> {
    const [result] = await this.pool.query(sql, params);
    return Number((result as mysql.ResultSetHeader).insertId);
  }

  async transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await fn(this.makeConnectionTx(conn));
      await conn.commit();
      return result;
    } catch (err) {
      try {
        await conn.rollback();
      } catch {
        // Ignore rollback errors.
      }
      throw err;
    } finally {
      conn.release();
    }
  }

  async *streamQuery<T = any>(sql: string, params?: unknown[]): AsyncIterable<T> {
    const conn = await this.pool.getConnection();
    const rawConn = (conn as unknown as { connection: { query: (s: string, p?: unknown[]) => { stream: (opts?: Record<string, unknown>) => AsyncIterable<T> & { destroy?: () => void } } } }).connection;
    const stream = rawConn.query(sql, params).stream({ highWaterMark: 1000 });
    try {
      for await (const row of stream) {
        yield row as T;
      }
    } finally {
      stream.destroy?.();
      conn.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

export async function createDb(config: Config): Promise<Db> {
  if (config.dbDriver === 'sqlite') {
    const dbPath = parseSqlitePath(config.databaseUrl);
    if (dbPath !== ':memory:') {
      mkdirSync(dirname(dbPath), { recursive: true });
    }
    const writer = new Database(dbPath);
    writer.exec(SQLITE_PRAGMAS);
    writer.exec(SQLITE_SCHEMA);

    const reader = new Database(dbPath);
    reader.exec(SQLITE_PRAGMAS);
    reader.pragma('query_only = ON');

    return new SqliteDb(writer, reader);
  }

  if (config.dbDriver === 'postgres') {
    pg.types.setTypeParser(20, (value) => Number(value));
    const pool = new pg.Pool({
      connectionString: config.databaseUrl,
      max: config.dbMaxConns,
    });
    pool.on('error', (err) => {
      console.error('postgres pool error:', err);
    });
    await pool.query(POSTGRES_SCHEMA);
    return new PostgresDb(pool);
  }

  if (config.dbDriver === 'mysql') {
    const u = new URL(config.databaseUrl);
    const pool = mysql.createPool({
      host: u.hostname || 'localhost',
      port: u.port ? Number(u.port) : 3306,
      user: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password),
      database: decodeURIComponent(u.pathname.replace(/^\//, '')),
      connectionLimit: config.dbMaxConns,
      waitForConnections: true,
      queueLimit: 0,
      timezone: 'Z',
    });
    for (const stmt of splitSqlStatements(MYSQL_SCHEMA)) {
      await pool.query(stmt);
    }
    return new MysqlDb(pool);
  }

  throw new Error(`Unsupported DB_DRIVER: ${config.dbDriver}`);
}
