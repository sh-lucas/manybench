import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AsyncMutex } from '../common/async-mutex';
import type { AppConfig } from '../config/app-config';
import { applySqlitePragmas, runSchemaMigration } from './schema-loader';

export const APP_CONFIG = Symbol('APP_CONFIG');

@Injectable()
export class DatabaseService implements OnModuleInit {
  private readonly sqliteWriteMutex = new AsyncMutex();

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async onModuleInit(): Promise<void> {
    if (this.config.dbDriver === 'sqlite') {
      await applySqlitePragmas(this.dataSource);
    }
    await runSchemaMigration(this.dataSource, this.config.dbDriver);
  }

  get driver(): AppConfig['dbDriver'] {
    return this.config.dbDriver;
  }

  runSqliteWriteExclusive<T>(fn: () => Promise<T>): Promise<T> {
    return this.sqliteWriteMutex.runExclusive(fn);
  }
}
