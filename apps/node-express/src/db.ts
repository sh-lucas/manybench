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
  executeGet<T = any>(sql: string, params?: unknown[]): Promise<T | null>;
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
  streamQuery<T = any>(sql: string, params?: unknown[]): AsyncIterable<T>;
  streamQueryBatch<T = any>(sql: string, params?: unknown[], batchSize?: number): AsyncIterable<T[]>;
  close(): Promise<void>;
}

function buildSqlitePragmas(config: Config): string {
  return [
    'PRAGMA journal_mode = WAL;',
    `PRAGMA synchronous = ${config.sqliteSyncMode};`,
    'PRAGMA busy_timeout = 5000;',
    'PRAGMA foreign_keys = ON;',
    `PRAGMA cache_size = -${config.sqliteCacheKb};`,
    'PRAGMA temp_store = MEMORY;',
    'PRAGMA mmap_size = 1073741824;',
    'PRAGMA wal_autocheckpoint = 0;',
    'PRAGMA journal_size_limit = 67108864;',
  ].join('\n');
}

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
  private readonly ckptConn: Database.Database | null;
  private readonly ckptTimer: NodeJS.Timeout | null;
  private readonly writerStmts = new Map<string, Database.Statement>();
  private readonly readerStmts = new Map<string, Database.Statement>();
  private readonly writeMutex = new Mutex();
  private closed = false;

  constructor(
    writer: Database.Database,
    reader: Database.Database,
    ckptConn: Database.Database | null = null,
    checkpointIntervalMs = 0,
  ) {
    this.writer = writer;
    this.reader = reader;
    this.ckptConn = ckptConn;
    if (ckptConn && checkpointIntervalMs > 0) {
      this.ckptTimer = setInterval(() => {
        if (this.closed) return;
        try {
          ckptConn.pragma('wal_checkpoint(PASSIVE)');
        } catch (err) {
          console.error('sqlite checkpoint error:', err);
        }
      }, checkpointIntervalMs);
      this.ckptTimer.unref();
    } else {
      this.ckptTimer = null;
    }
  }

  private prepareWriter(sql: string): Database.Statement {
    let stmt = this.writerStmts.get(sql);
    if (!stmt) {
      stmt = this.writer.prepare(sql);
      this.writerStmts.set(sql, stmt);
    }
    return stmt;
  }

  private prepareReader(sql: string): Database.Statement {
    let stmt = this.readerStmts.get(sql);
    if (!stmt) {
      stmt = this.reader.prepare(sql);
      this.readerStmts.set(sql, stmt);
    }
    return stmt;
  }

  private makeWriterTx(): Tx {
    return {
      query: async <T = any>(sql: string, params?: unknown[]): Promise<T[]> => {
        return this.prepareWriter(sql).all(...sqliteParams(params)) as T[];
      },
      get: async <T = any>(sql: string, params?: unknown[]): Promise<T | null> => {
        const row = this.prepareWriter(sql).get(...sqliteParams(params));
        return (row as T | undefined) ?? null;
      },
      execute: async (sql: string, params?: unknown[]): Promise<RunResult> => {
        const info = this.prepareWriter(sql).run(...sqliteParams(params));
        return { changes: info.changes, lastInsertRowid: Number(info.lastInsertRowid) };
      },
      insert: async (sql: string, params?: unknown[]): Promise<number> => {
        const info = this.prepareWriter(sql).run(...sqliteParams(params));
        return Number(info.lastInsertRowid);
      },
    };
  }

  async query<T = any>(sql: string, params?: unknown[]): Promise<T[]> {
    return this.prepareReader(sql).all(...sqliteParams(params)) as T[];
  }

  async get<T = any>(sql: string, params?: unknown[]): Promise<T | null> {
    const row = this.prepareReader(sql).get(...sqliteParams(params));
    return (row as T | undefined) ?? null;
  }

  async executeGet<T = any>(sql: string, params?: unknown[]): Promise<T | null> {
    return this.writeMutex.runExclusive(() => {
      const row = this.prepareWriter(sql).get(...sqliteParams(params));
      return (row as T | undefined) ?? null;
    });
  }

  async execute(sql: string, params?: unknown[]): Promise<RunResult> {
    return this.writeMutex.runExclusive(() => {
      const info = this.prepareWriter(sql).run(...sqliteParams(params));
      return { changes: info.changes, lastInsertRowid: Number(info.lastInsertRowid) };
    });
  }

  async insert(sql: string, params?: unknown[]): Promise<number> {
    return this.writeMutex.runExclusive(() => {
      const info = this.prepareWriter(sql).run(...sqliteParams(params));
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
    // Use a fresh Statement per stream so concurrent CSV exports never collide on a busy Statement.
    const stmt = this.reader.prepare(sql);
    for (const row of stmt.iterate(...sqliteParams(params))) {
      yield row as T;
    }
  }

  async *streamQueryBatch<T = any>(
    sql: string,
    params?: unknown[],
    batchSize = 512,
  ): AsyncIterable<T[]> {
    // Use a fresh Statement per stream so concurrent CSV exports never collide on a busy Statement.
    const stmt = this.reader.prepare(sql);
    const size = Math.max(1, batchSize);
    let batch: T[] = [];
    for (const row of stmt.iterate(...sqliteParams(params))) {
      batch.push(row as T);
      if (batch.length >= size) {
        yield batch;
        batch = [];
      }
    }
    if (batch.length > 0) {
      yield batch;
    }
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    if (this.ckptTimer) {
      clearInterval(this.ckptTimer);
    }
    this.writerStmts.clear();
    this.readerStmts.clear();
    this.ckptConn?.close();
    this.writer.close();
    this.reader.close();
  }
}

function toPgPlaceholders(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

interface PreparedPgEntry {
  name: string;
  text: string;
}

class PostgresDb implements Db {
  private static readonly MAX_NAMED_STMTS = 256;
  readonly driver = 'postgres' as const;
  private readonly pool: pg.Pool;
  private readonly stmtCache = new Map<string, PreparedPgEntry>();
  private nextStmtId = 1;

  constructor(pool: pg.Pool) {
    this.pool = pool;
  }

  private queryConfig(sql: string, params?: unknown[], returningId = false): pg.QueryConfig {
    const key = returningId ? `${sql}\0RETURNING` : sql;
    let entry = this.stmtCache.get(key);
    if (!entry) {
      const base = toPgPlaceholders(sql);
      const text = returningId ? `${base} RETURNING id` : base;
      if (this.stmtCache.size < PostgresDb.MAX_NAMED_STMTS) {
        entry = { name: `mb_stmt_${this.nextStmtId++}`, text };
        this.stmtCache.set(key, entry);
      } else {
        return { text, values: params as any[] };
      }
    }
    return { name: entry.name, text: entry.text, values: params as any[] };
  }

  private makeClientTx(client: pg.PoolClient): Tx {
    return {
      query: async <T = any>(sql: string, params?: unknown[]): Promise<T[]> => {
        const res = await client.query(this.queryConfig(sql, params));
        return res.rows as T[];
      },
      get: async <T = any>(sql: string, params?: unknown[]): Promise<T | null> => {
        const res = await client.query(this.queryConfig(sql, params));
        return (res.rows[0] as T | undefined) ?? null;
      },
      execute: async (sql: string, params?: unknown[]): Promise<RunResult> => {
        const res = await client.query(this.queryConfig(sql, params));
        return { changes: res.rowCount ?? 0, lastInsertRowid: 0 };
      },
      insert: async (sql: string, params?: unknown[]): Promise<number> => {
        const res = await client.query(this.queryConfig(sql, params, true));
        return Number(res.rows[0].id);
      },
    };
  }

  async query<T = any>(sql: string, params?: unknown[]): Promise<T[]> {
    const res = await this.pool.query(this.queryConfig(sql, params));
    return res.rows as T[];
  }

  async get<T = any>(sql: string, params?: unknown[]): Promise<T | null> {
    const res = await this.pool.query(this.queryConfig(sql, params));
    return (res.rows[0] as T | undefined) ?? null;
  }

  async executeGet<T = any>(sql: string, params?: unknown[]): Promise<T | null> {
    return this.get<T>(sql, params);
  }

  async execute(sql: string, params?: unknown[]): Promise<RunResult> {
    const res = await this.pool.query(this.queryConfig(sql, params));
    return { changes: res.rowCount ?? 0, lastInsertRowid: 0 };
  }

  async insert(sql: string, params?: unknown[]): Promise<number> {
    const res = await this.pool.query(this.queryConfig(sql, params, true));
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
    const qs = new QueryStream(toPgPlaceholders(sql), params as any[], { batchSize: 2000 });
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

  async *streamQueryBatch<T = any>(
    sql: string,
    params?: unknown[],
    batchSize = 2000,
  ): AsyncIterable<T[]> {
    const client = await this.pool.connect();
    const qs = new QueryStream(toPgPlaceholders(sql), params as any[], { batchSize: 2000 });
    const stream = client.query(qs);
    const size = Math.max(1, batchSize);
    try {
      let batch: T[] = [];
      for await (const row of stream) {
        batch.push(row as T);
        if (batch.length >= size) {
          yield batch;
          batch = [];
        }
      }
      if (batch.length > 0) {
        yield batch;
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

  async executeGet<T = any>(sql: string, params?: unknown[]): Promise<T | null> {
    return this.get<T>(sql, params);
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

  async *streamQueryBatch<T = any>(
    sql: string,
    params?: unknown[],
    batchSize = 512,
  ): AsyncIterable<T[]> {
    const conn = await this.pool.getConnection();
    const rawConn = (conn as unknown as { connection: { query: (s: string, p?: unknown[]) => { stream: (opts?: Record<string, unknown>) => AsyncIterable<T> & { destroy?: () => void } } } }).connection;
    const stream = rawConn.query(sql, params).stream({ highWaterMark: 1000 });
    const size = Math.max(1, batchSize);
    try {
      let batch: T[] = [];
      for await (const row of stream) {
        batch.push(row as T);
        if (batch.length >= size) {
          yield batch;
          batch = [];
        }
      }
      if (batch.length > 0) {
        yield batch;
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

function normalizePgUrlAndSsl(
  rawUrl: string,
  dbTls: boolean,
): { connectionString: string; ssl: false | { rejectUnauthorized: false } } {
  try {
    const u = new URL(rawUrl);
    const mode = (u.searchParams.get('sslmode') ?? '').toLowerCase();
    const wantsTls = dbTls || (mode !== '' && mode !== 'disable');
    // Strip sslmode so pg-connection-string v2 doesn't override ssl with verify-full on self-signed certs.
    u.searchParams.delete('sslmode');
    return {
      connectionString: u.toString(),
      ssl: wantsTls ? { rejectUnauthorized: false } : false,
    };
  } catch {
    return {
      connectionString: rawUrl,
      ssl: dbTls ? { rejectUnauthorized: false } : false,
    };
  }
}

export async function createDb(config: Config): Promise<Db> {
  if (config.dbDriver === 'sqlite') {
    const dbPath = parseSqlitePath(config.databaseUrl);
    if (dbPath !== ':memory:') {
      mkdirSync(dirname(dbPath), { recursive: true });
    }
    const pragmas = buildSqlitePragmas(config);
    const writer = new Database(dbPath);
    writer.exec(pragmas);
    writer.exec(SQLITE_SCHEMA);

    const reader = new Database(dbPath);
    reader.exec(pragmas);
    reader.pragma('query_only = ON');

    let ckptConn: Database.Database | null = null;
    if (dbPath !== ':memory:' && config.sqliteCheckpointIntervalMs > 0) {
      ckptConn = new Database(dbPath);
      ckptConn.pragma('busy_timeout = 5000');
    }

    return new SqliteDb(writer, reader, ckptConn, config.sqliteCheckpointIntervalMs);
  }

  if (config.dbDriver === 'postgres') {
    pg.types.setTypeParser(20, (value) => Number(value));
    const { connectionString, ssl } = normalizePgUrlAndSsl(config.databaseUrl, config.dbTls);
    const poolConfig: pg.PoolConfig = {
      connectionString,
      max: config.dbMaxConns,
      ssl,
    };
    const pool = new pg.Pool(poolConfig);
    pool.on('error', (err) => {
      console.error('postgres pool error:', err);
    });
    await pool.query(POSTGRES_SCHEMA);
    return new PostgresDb(pool);
  }

  if (config.dbDriver === 'mysql') {
    const u = new URL(config.databaseUrl);
    const poolConfig: mysql.PoolOptions = {
      host: u.hostname || 'localhost',
      port: u.port ? Number(u.port) : 3306,
      user: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password),
      database: decodeURIComponent(u.pathname.replace(/^\//, '')),
      connectionLimit: config.dbMaxConns,
      waitForConnections: true,
      queueLimit: 0,
      timezone: 'Z',
    };
    if (config.dbTls) {
      poolConfig.ssl = { rejectUnauthorized: false };
    }
    const pool = mysql.createPool(poolConfig);
    for (const stmt of splitSqlStatements(MYSQL_SCHEMA)) {
      await pool.query(stmt);
    }
    return new MysqlDb(pool);
  }

  throw new Error(`Unsupported DB_DRIVER: ${config.dbDriver}`);
}
