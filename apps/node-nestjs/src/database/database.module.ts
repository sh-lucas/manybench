import * as fs from 'node:fs';
import * as path from 'node:path';
import { Global, Module } from '@nestjs/common';
import { TypeOrmModule, type TypeOrmModuleOptions } from '@nestjs/typeorm';
import { loadConfig, resolveSqlitePath, type AppConfig } from '../config/app-config';
import { APP_CONFIG, DatabaseService } from './database.service';
import { Category, MediaFile, Order, Product, User } from './entities';

const ENTITIES = [Category, User, Product, Order, MediaFile];

function normalizePgUrlAndSsl(
  rawUrl: string,
  dbTls: boolean,
): { url: string; ssl: false | { rejectUnauthorized: false } } {
  try {
    const u = new URL(rawUrl);
    const mode = (u.searchParams.get('sslmode') ?? '').toLowerCase();
    const wantsTls = dbTls || (mode !== '' && mode !== 'disable');
    u.searchParams.delete('sslmode');
    return {
      url: u.toString(),
      ssl: wantsTls ? { rejectUnauthorized: false } : false,
    };
  } catch {
    return {
      url: rawUrl,
      ssl: dbTls ? { rejectUnauthorized: false } : false,
    };
  }
}

function normalizeMysqlUrl(rawUrl: string, dbTls: boolean): string {
  try {
    const u = new URL(rawUrl);
    if (!dbTls) {
      u.searchParams.delete('ssl');
      u.searchParams.delete('ssl-mode');
      u.searchParams.delete('sslmode');
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

function buildTypeOrmOptions(config: AppConfig): TypeOrmModuleOptions {
  if (config.dbDriver === 'sqlite') {
    const dbPath = resolveSqlitePath(config.databaseUrl);
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    return {
      type: 'better-sqlite3',
      database: dbPath,
      entities: ENTITIES,
      synchronize: false,
      logging: false,
    };
  }

  if (config.dbDriver === 'postgres') {
    const { url, ssl } = normalizePgUrlAndSsl(config.databaseUrl, config.dbTls);
    return {
      type: 'postgres',
      url,
      ssl,
      entities: ENTITIES,
      synchronize: false,
      logging: false,
      extra: {
        max: config.dbMaxConns,
        ssl,
      },
    };
  }

  const extra: Record<string, unknown> = {
    connectionLimit: config.dbMaxConns,
    timezone: 'Z',
  };
  if (config.dbTls) {
    extra.ssl = { rejectUnauthorized: false };
  }
  return {
    type: 'mysql',
    url: normalizeMysqlUrl(config.databaseUrl, config.dbTls),
    timezone: 'Z',
    entities: ENTITIES,
    synchronize: false,
    logging: false,
    extra,
  };
}

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        const config = loadConfig();
        return buildTypeOrmOptions(config);
      },
    }),
  ],
  providers: [
    {
      provide: APP_CONFIG,
      useFactory: (): AppConfig => loadConfig(),
    },
    DatabaseService,
  ],
  exports: [APP_CONFIG, DatabaseService, TypeOrmModule],
})
export class DatabaseModule {}
