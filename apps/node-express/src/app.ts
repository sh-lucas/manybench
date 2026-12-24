import express, { type NextFunction, type Request, type Response } from 'express';
import type { Db } from './db.js';
import { healthRouter } from './routes/health.js';
import { productsRouter } from './routes/products.js';
import { ordersRouter } from './routes/orders.js';
import { reportsRouter } from './routes/reports.js';
import { exportsRouter } from './routes/exports.js';
import { uploadsRouter } from './routes/uploads.js';

export interface AppOptions {
  uploadDir: string;
  mockIoUrl: string;
}

export function createApp(db: Db, options: AppOptions): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');

  // Uploads must see the raw request stream for any content type, so mount
  // them before the JSON body parser.
  app.use('/api/uploads', uploadsRouter(db, options.uploadDir));

  app.use(express.json({ limit: '1mb' }));
  app.use('/health', healthRouter(db));
  app.use('/api/products', productsRouter(db));
  app.use('/api/orders', ordersRouter(db, options.mockIoUrl));
  app.use('/api/reports', reportsRouter(db));
  app.use('/api/exports', exportsRouter(db));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const status =
      typeof err?.status === 'number'
        ? err.status
        : typeof err?.statusCode === 'number'
          ? err.statusCode
          : 500;
    if (status >= 500) {
      console.error(err);
    }
    const message =
      err?.type === 'entity.too.large'
        ? 'Payload too large'
        : status >= 500
          ? 'Internal server error'
          : err?.message || 'Error';
    res.status(status).json({ error: message });
  });

  return app;
}
