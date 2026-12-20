export type DbDriver = 'sqlite' | 'postgres' | 'mysql';

export type SqliteSyncMode = 'NORMAL' | 'FULL';

export interface Config {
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

function intEnv(value: string | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || value === '') return fallback;
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function boolEnv(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  const v = value.trim().toLowerCase();
  if (v === 'true' || v === '1' || v === 'yes') return true;
  if (v === 'false' || v === '0' || v === 'no') return false;
  return fallback;
}

function syncModeEnv(value: string | undefined): SqliteSyncMode {
  return (value ?? '').trim().toUpperCase() === 'FULL' ? 'FULL' : 'NORMAL';
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const rawDriver = (env.DB_DRIVER ?? 'sqlite').toLowerCase();
  if (rawDriver !== 'sqlite' && rawDriver !== 'postgres' && rawDriver !== 'mysql') {
    throw new Error(`Unsupported DB_DRIVER: ${rawDriver}`);
  }
  return {
    port: intEnv(env.PORT, 8080, 0, 65535),
    dbDriver: rawDriver,
    databaseUrl: env.DATABASE_URL && env.DATABASE_URL !== '' ? env.DATABASE_URL : 'sqlite:///data/manybench.db',
    uploadDir: env.UPLOAD_DIR && env.UPLOAD_DIR !== '' ? env.UPLOAD_DIR : '/data/uploads',
    mockIoUrl: env.MOCK_IO_URL && env.MOCK_IO_URL !== '' ? env.MOCK_IO_URL : 'http://mock-io:8081/authorize',
    dbMaxConns: intEnv(env.DB_MAX_CONNS, 50, 1, 1000),
    dbTls: boolEnv(env.DB_TLS, false),
    sqliteSyncMode: syncModeEnv(env.SQLITE_SYNC_MODE),
    sqliteCacheKb: intEnv(env.SQLITE_CACHE_KB, 16000, 1, 10485760),
    sqliteCheckpointIntervalMs: intEnv(env.SQLITE_CHECKPOINT_INTERVAL_MS, 5000, 0, 3600000),
  };
}
