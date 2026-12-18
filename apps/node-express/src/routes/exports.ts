import { once } from 'node:events';
import { Router } from 'express';
import type { Db } from '../db.js';
import { parseLimit } from '../http.js';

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
  const s = value instanceof Date ? value.toISOString() : String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function rowToCsv(row: ExportRow): string {
  return [
    row.order_id,
    row.user_email,
    row.user_region,
    row.category_slug,
    row.product_sku,
    row.product_name,
    row.quantity,
    row.total_cents,
    row.status,
    row.created_at,
  ]
    .map(csvEscape)
    .join(',') + '\n';
}

export function exportsRouter(db: Db): Router {
  const router = Router();

  router.get('/orders.csv', async (req, res) => {
    const limit = parseLimit(req.query.limit, 50000, 100000);

    res.status(200);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="orders.csv"');
    res.flushHeaders();

    if (!res.write(CSV_HEADER)) {
      await once(res, 'drain');
    }

    const batchSize = 1000;
    let remaining = limit;
    let lastId = 0;

    try {
      while (remaining > 0 && !res.destroyed) {
        const take = Math.min(batchSize, remaining);
        const rows = await db.query<ExportRow>(
          `SELECT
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
          WHERE o.id > ?
          ORDER BY o.id ASC
          LIMIT ?`,
          [lastId, take],
        );
        if (rows.length === 0) break;

        let chunk = '';
        for (const row of rows) {
          chunk += rowToCsv(row);
        }
        if (!res.write(chunk)) {
          await once(res, 'drain');
        }

        lastId = rows[rows.length - 1].order_id;
        remaining -= rows.length;
        if (rows.length < take) break;
      }
      res.end();
    } catch (err) {
      if (!res.headersSent) throw err;
      res.destroy(err as Error);
    }
  });

  return router;
}
