export type DbDriver = 'sqlite' | 'postgres' | 'mysql';

export interface AppConfig {
  port: number;
  dbDriver: DbDriver;
  databaseUrl: string;
  uploadDir: string;
  mockIoUrl: string;
  dbMaxConns: number;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseDbDriver(raw: string | undefined): DbDriver {
  const value = (raw ?? 'sqlite').trim().toLowerCase();
  if (value === 'sqlite' || value === 'postgres' || value === 'mysql') {
    return value;
  }
  throw new Error(`Unsupported DB_DRIVER: "${raw}". Expected sqlite, postgres, or mysql.`);
}

export function loadConfig(): AppConfig {
  return {
    port: parsePositiveInt(process.env.PORT, 8080),
    dbDriver: parseDbDriver(process.env.DB_DRIVER),
    databaseUrl: process.env.DATABASE_URL ?? 'sqlite:///data/manybench.db',
    uploadDir: process.env.UPLOAD_DIR ?? '/data/uploads',
    mockIoUrl: process.env.MOCK_IO_URL ?? 'http://mock-io:8081/authorize',
    dbMaxConns: parsePositiveInt(process.env.DB_MAX_CONNS, 25),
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
