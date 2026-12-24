export interface Config {
  port: number;
  databaseUrl: string;
  uploadDir: string;
  mockIoUrl: string;
  dbMaxConns: number;
  dbTls: boolean;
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

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const databaseUrl =
    env.DATABASE_URL && env.DATABASE_URL !== ''
      ? env.DATABASE_URL
      : env.MONGODB_URI && env.MONGODB_URI !== ''
        ? env.MONGODB_URI
        : env.MONGO_URL && env.MONGO_URL !== ''
          ? env.MONGO_URL
          : 'mongodb://127.0.0.1:27017/manybench';

  return {
    port: intEnv(env.PORT, 8080, 0, 65535),
    databaseUrl,
    uploadDir: env.UPLOAD_DIR && env.UPLOAD_DIR !== '' ? env.UPLOAD_DIR : '/data/uploads',
    mockIoUrl:
      env.MOCK_IO_URL && env.MOCK_IO_URL !== ''
        ? env.MOCK_IO_URL
        : 'http://mock-io:8081/authorize',
    dbMaxConns: intEnv(env.DB_MAX_CONNS, 50, 1, 1000),
    dbTls: boolEnv(env.DB_TLS, false),
  };
}
