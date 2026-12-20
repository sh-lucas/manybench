import * as fs from 'node:fs';
import * as path from 'node:path';
import type { DataSource } from 'typeorm';
import type { AppConfig, DbDriver } from '../config/app-config';

interface SqliteNativeConnection {
  exec: (sql: string) => void;
  pragma: (source: string) => unknown;
}

export function getSqliteNativeConnection(dataSource: DataSource): SqliteNativeConnection {
  const driver = dataSource.driver as unknown as { databaseConnection?: SqliteNativeConnection };
  if (!driver.databaseConnection) {
    throw new Error('SQLite native databaseConnection is not initialized');
  }
  return driver.databaseConnection;
}

export function resolveSchemaPath(driver: DbDriver): string {
  const fileName = `${driver}.sql`;
  const candidates = [
    path.resolve(process.cwd(), 'schemas', fileName),
    path.resolve(__dirname, '..', '..', 'schemas', fileName),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(`Schema file not found for driver "${driver}". Checked: ${candidates.join(', ')}`);
}

export async function applySqlitePragmas(
  dataSource: DataSource,
  config: Pick<AppConfig, 'sqliteSyncMode' | 'sqliteCacheKb'>,
): Promise<void> {
  const db = getSqliteNativeConnection(dataSource);
  db.pragma('journal_mode = WAL');
  db.pragma(`synchronous = ${config.sqliteSyncMode}`);
  db.pragma('busy_timeout = 5000');
  db.pragma('foreign_keys = ON');
  db.pragma(`cache_size = -${config.sqliteCacheKb}`);
  db.pragma('temp_store = MEMORY');
  db.pragma('mmap_size = 1073741824');
  db.pragma('wal_autocheckpoint = 0');
  db.pragma('journal_size_limit = 67108864');
}

export async function runSchemaMigration(dataSource: DataSource, driver: DbDriver): Promise<void> {
  const schemaPath = resolveSchemaPath(driver);
  const sql = fs.readFileSync(schemaPath, 'utf8');

  if (driver === 'sqlite') {
    const db = getSqliteNativeConnection(dataSource);
    db.exec(sql);
    return;
  }

  if (driver === 'postgres') {
    await dataSource.query(sql);
    return;
  }

  // MySQL: split top-level statements safely (mysql.sql has no triggers or routines).
  const statements = sql
    .split(';')
    .map((stmt) => stmt.trim())
    .filter((stmt) => stmt.length > 0);
  for (const statement of statements) {
    await dataSource.query(statement);
  }
}
