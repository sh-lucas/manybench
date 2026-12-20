import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import Database from 'better-sqlite3';
import { DataSource } from 'typeorm';
import { AsyncMutex } from '../common/async-mutex';
import { resolveSqlitePath, type AppConfig } from '../config/app-config';
import { applySqlitePragmas, runSchemaMigration } from './schema-loader';

export const APP_CONFIG = Symbol('APP_CONFIG');

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly sqliteWriteMutex = new AsyncMutex();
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
    if (this.config.dbDriver === 'sqlite' && this.config.sqliteCheckpointIntervalMs > 0) {
      const dbPath = resolveSqlitePath(this.config.databaseUrl);
      if (dbPath !== ':memory:') {
        this.ckptConn = new Database(dbPath);
        this.ckptConn.pragma('busy_timeout = 5000');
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

  onModuleDestroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.ckptTimer) {
      clearInterval(this.ckptTimer);
      this.ckptTimer = null;
    }
    if (this.ckptConn) {
      this.ckptConn.close();
      this.ckptConn = null;
    }
  }

  get driver(): AppConfig['dbDriver'] {
    return this.config.dbDriver;
  }

  runSqliteWriteExclusive<T>(fn: () => Promise<T>): Promise<T> {
    return this.sqliteWriteMutex.runExclusive(fn);
  }
}
