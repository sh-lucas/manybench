import { Router, type Response } from 'express';
import type { Db } from '../db.js';
import { parseLimit } from '../http.js';

function waitDrainOrClose(res: Response): Promise<boolean> {
  if (res.destroyed || res.writableEnded) {
    return Promise.resolve(false);
  }
  return new Promise<boolean>((resolve) => {
    const cleanup = () => {
      res.off('drain', onDrain);
      res.off('close', onClose);
      res.off('error', onClose);
    };
    const onDrain = () => {
      cleanup();
      resolve(true);
    };
    const onClose = () => {
      cleanup();
      resolve(false);
    };
    res.once('drain', onDrain);
    res.once('close', onClose);
    res.once('error', onClose);
  });
}

interface ExportRow {
  order_id: number;
  user_email: string;
  user_region: string;
  category_slug: string;
  product_sku: string;
  product_name: string;
  quantity: number;
  total_cents: number;
  status: string;
  created_at: string | Date;
}

const CSV_HEADER =
  'order_id,user_email,user_region,category_slug,product_sku,product_name,quantity,total_cents,status,created_at\n';

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value);
  const s = value instanceof Date ? value.toISOString() : String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function rowToCsv(row: ExportRow): string {
  return (
    row.order_id +
    ',' +
    csvEscape(row.user_email) +
    ',' +
    csvEscape(row.user_region) +
    ',' +
    csvEscape(row.category_slug) +
    ',' +
    csvEscape(row.product_sku) +
    ',' +
    csvEscape(row.product_name) +
    ',' +
    row.quantity +
    ',' +
    row.total_cents +
    ',' +
    csvEscape(row.status) +
    ',' +
    csvEscape(row.created_at) +
    '\n'
  );
}

const EXPORT_SQL = `SELECT
  o.id AS order_id,
  u.email AS user_email,
  u.region AS user_region,
  c.slug AS category_slug,
  p.sku AS product_sku,
  p.name AS product_name,
  o.quantity,
  o.total_cents,
  o.status,
  o.created_at
FROM orders o
INNER JOIN users u ON o.user_id = u.id
INNER JOIN products p ON o.product_id = p.id
INNER JOIN categories c ON p.category_id = c.id
ORDER BY o.id ASC
LIMIT ?`;

export function exportsRouter(db: Db): Router {
  const router = Router();

  router.get('/orders.csv', async (req, res) => {
    const limit = parseLimit(req.query.limit, 50000, 100000);

    res.status(200);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="orders.csv"');
    res.setHeader('Cache-Control', 'private, no-store');
    res.flushHeaders();

    if (!res.write(CSV_HEADER)) {
      if (!(await waitDrainOrClose(res))) return;
    }

    try {
      let chunk = '';
      for await (const batch of db.streamQueryBatch<ExportRow>(EXPORT_SQL, [limit], 512)) {
        if (res.destroyed || res.writableEnded) break;
        for (let i = 0; i < batch.length; i++) {
          chunk += rowToCsv(batch[i]);
        }
        if (chunk.length >= 64 * 1024) {
          if (!res.write(chunk)) {
            if (!(await waitDrainOrClose(res))) return;
          }
          chunk = '';
        }
      }
      if (chunk !== '' && !res.destroyed && !res.writableEnded) {
        if (!res.write(chunk)) {
          if (!(await waitDrainOrClose(res))) return;
        }
      }
      if (!res.destroyed && !res.writableEnded) {
        res.end();
      }
    } catch (err) {
      if (!res.headersSent) throw err;
      res.destroy(err as Error);
    }
  });

  return router;
}
