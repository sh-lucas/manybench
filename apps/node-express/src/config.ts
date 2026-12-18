export type DbDriver = 'sqlite' | 'postgres' | 'mysql';

export interface Config {
  port: number;
  dbDriver: DbDriver;
  databaseUrl: string;
  uploadDir: string;
  mockIoUrl: string;
  dbMaxConns: number;
}

function intEnv(value: string | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || value === '') return fallback;
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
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
    dbMaxConns: intEnv(env.DB_MAX_CONNS, 25, 1, 1000),
  };
}
