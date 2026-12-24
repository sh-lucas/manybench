import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import Database from 'better-sqlite3';
import { DataSource } from 'typeorm';
import { AsyncMutex } from '../common/async-mutex';
import { resolveSqlitePath, type AppConfig } from '../config/app-config';
import {
  applySqlitePragmas,
  getSqliteNativeConnection,
  runSchemaMigration,
} from './schema-loader';

export const APP_CONFIG = Symbol('APP_CONFIG');

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly sqliteWriteMutex = new AsyncMutex();
  private readonly readerStmts = new Map<string, Database.Statement>();
  private readerConn: Database.Database | null = null;
  private ownsReaderConn = false;
  private ckptConn: Database.Database | null = null;
  private ckptTimer: NodeJS.Timeout | null = null;
  private destroyed = false;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async onModuleInit(): Promise<void> {
    if (this.config.dbDriver === 'sqlite') {
      await applySqlitePragmas(this.dataSource, this.config);
    }
    await runSchemaMigration(this.dataSource, this.config.dbDriver);
    if (this.config.dbDriver === 'sqlite') {
      const dbPath = resolveSqlitePath(this.config.databaseUrl);
      if (dbPath === ':memory:') {
        this.readerConn = getSqliteNativeConnection(
          this.dataSource,
        ) as unknown as Database.Database;
        this.ownsReaderConn = false;
      } else {
        this.readerConn = new Database(dbPath, { readonly: true });
        this.readerConn.pragma('query_only = ON');
        this.readerConn.pragma('busy_timeout = 5000');
        this.readerConn.pragma(`cache_size = -${this.config.sqliteCacheKb}`);
        this.readerConn.pragma('temp_store = MEMORY');
        this.readerConn.pragma('mmap_size = 1073741824');
        this.ownsReaderConn = true;

        if (this.config.sqliteCheckpointIntervalMs > 0) {
          this.ckptConn = new Database(dbPath);
          this.ckptConn.pragma('busy_timeout = 5000');
          this.ckptConn.pragma(`synchronous = ${this.config.sqliteSyncMode}`);
          this.ckptConn.pragma('journal_size_limit = 67108864');
          const conn = this.ckptConn;
          this.ckptTimer = setInterval(() => {
            if (this.destroyed) return;
            try {
              conn.pragma('wal_checkpoint(PASSIVE)');
            } catch (err) {
              console.error('sqlite checkpoint error:', err);
            }
          }, this.config.sqliteCheckpointIntervalMs);
          this.ckptTimer.unref();
        }
      }
    }
  }

  onModuleDestroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.readerStmts.clear();
    if (this.ckptTimer) {
      clearInterval(this.ckptTimer);
      this.ckptTimer = null;
    }
    if (this.ckptConn) {
      this.ckptConn.close();
      this.ckptConn = null;
    }
    if (this.readerConn && this.ownsReaderConn) {
      this.readerConn.close();
    }
    this.readerConn = null;
    this.ownsReaderConn = false;
  }

  get driver(): AppConfig['dbDriver'] {
    return this.config.dbDriver;
  }

  get sqliteReader(): Database.Database {
    if (!this.readerConn) {
      throw new Error('SQLite reader connection is not initialized');
    }
    return this.readerConn;
  }

  private getPreparedReaderStmt(sql: string): Database.Statement {
    let stmt = this.readerStmts.get(sql);
    if (!stmt) {
      stmt = this.sqliteReader.prepare(sql);
      this.readerStmts.set(sql, stmt);
    }
    return stmt;
  }

  sqliteReadAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
    return this.getPreparedReaderStmt(sql).all(...params) as T[];
  }

  sqliteReadGet<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T | undefined {
    return this.getPreparedReaderStmt(sql).get(...params) as T | undefined;
  }

  sqlitePrepareFreshReader(sql: string): Database.Statement {
    return this.sqliteReader.prepare(sql);
  }

  runSqliteWriteExclusive<T>(fn: () => Promise<T>): Promise<T> {
    return this.sqliteWriteMutex.runExclusive(fn);
  }
}
