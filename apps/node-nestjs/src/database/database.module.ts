import * as fs from 'node:fs';
import * as path from 'node:path';
import { Global, Module } from '@nestjs/common';
import { TypeOrmModule, type TypeOrmModuleOptions } from '@nestjs/typeorm';
import { loadConfig, resolveSqlitePath, type AppConfig } from '../config/app-config';
import { APP_CONFIG, DatabaseService } from './database.service';
import { Category, MediaFile, Order, Product, User } from './entities';

const ENTITIES = [Category, User, Product, Order, MediaFile];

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
    return {
      type: 'postgres',
      url: config.databaseUrl,
      entities: ENTITIES,
      synchronize: false,
      logging: false,
      extra: {
        max: config.dbMaxConns,
      },
    };
  }

  return {
    type: 'mysql',
    url: config.databaseUrl,
    entities: ENTITIES,
    synchronize: false,
    logging: false,
    extra: {
      connectionLimit: config.dbMaxConns,
    },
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
