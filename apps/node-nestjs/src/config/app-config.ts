export type DbDriver = 'sqlite' | 'postgres' | 'mysql';
export type SqliteSyncMode = 'NORMAL' | 'FULL';

export interface AppConfig {
  port: number;
  dbDriver: DbDriver;
  databaseUrl: string;
  uploadDir: string;
  mockIoUrl: string;
  dbMaxConns: number;
  dbTls: boolean;
  sqliteSyncMode: SqliteSyncMode;
  sqliteCacheKb: number;
  sqliteCheckpointIntervalMs: number;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseNonNegativeInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function parseBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw === '') return fallback;
  const value = raw.trim().toLowerCase();
  if (value === 'true' || value === '1' || value === 'yes') return true;
  if (value === 'false' || value === '0' || value === 'no') return false;
  return fallback;
}

function parseSqliteSyncMode(raw: string | undefined): SqliteSyncMode {
  return (raw ?? '').trim().toUpperCase() === 'FULL' ? 'FULL' : 'NORMAL';
}

function stringEnv(raw: string | undefined, fallback: string): string {
  return raw !== undefined && raw.trim() !== '' ? raw : fallback;
}

function parseDbDriver(raw: string | undefined): DbDriver {
  const value = stringEnv(raw, 'sqlite').trim().toLowerCase();
  if (value === 'sqlite' || value === 'postgres' || value === 'mysql') {
    return value;
  }
  throw new Error(`Unsupported DB_DRIVER: "${raw}". Expected sqlite, postgres, or mysql.`);
}

export function loadConfig(): AppConfig {
  return {
    port: parsePositiveInt(process.env.PORT, 8080),
    dbDriver: parseDbDriver(process.env.DB_DRIVER),
    databaseUrl: stringEnv(process.env.DATABASE_URL, 'sqlite:///data/manybench.db'),
    uploadDir: stringEnv(process.env.UPLOAD_DIR, '/data/uploads'),
    mockIoUrl: stringEnv(process.env.MOCK_IO_URL, 'http://mock-io:8081/authorize'),
    dbMaxConns: parsePositiveInt(process.env.DB_MAX_CONNS, 50),
    dbTls: parseBool(process.env.DB_TLS, false),
    sqliteSyncMode: parseSqliteSyncMode(process.env.SQLITE_SYNC_MODE),
    sqliteCacheKb: parsePositiveInt(process.env.SQLITE_CACHE_KB, 16000),
    sqliteCheckpointIntervalMs: parseNonNegativeInt(process.env.SQLITE_CHECKPOINT_INTERVAL_MS, 5000),
  };
}

export function resolveSqlitePath(databaseUrl: string): string {
  if (databaseUrl.startsWith('sqlite://')) {
    return databaseUrl.slice('sqlite://'.length) || '/data/manybench.db';
  }
  if (databaseUrl.startsWith('sqlite:')) {
    return databaseUrl.slice('sqlite:'.length) || '/data/manybench.db';
  }
  return databaseUrl;
}

export function normalizeTimestamp(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return String(value ?? '');
}

export function formatDbTimestamp(driver: DbDriver, date: Date = new Date()): string {
  const iso = date.toISOString();
  if (driver === 'mysql') {
    return iso.slice(0, 23).replace('T', ' ');
  }
  return iso;
}
