import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createDb } from './db.js';

async function main(): Promise<void> {
  const config = loadConfig();
  const db = await createDb(config);
  const app = createApp(db, {
    uploadDir: config.uploadDir,
    mockIoUrl: config.mockIoUrl,
  });

  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(
      `manybench node-express listening on 0.0.0.0:${config.port} (${config.dbDriver})`,
    );
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`received ${signal}, shutting down`);
    server.close(async () => {
      try {
        await db.close();
      } finally {
        process.exit(0);
      }
    });
    server.closeIdleConnections?.();
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

main().catch((err) => {
  console.error('fatal startup error:', err);
  process.exit(1);
});
