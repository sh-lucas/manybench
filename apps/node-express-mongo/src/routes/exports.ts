import { Router, type Response } from 'express';
import type { Document, AggregationCursor } from 'mongodb';
import type { MongoDb } from '../db.js';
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
  created_at: Date | string;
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

export function exportsRouter(db: MongoDb): Router {
  const router = Router();

  router.get('/orders.csv', async (req, res) => {
    const limit = parseLimit(req.query.limit, 50000, 100000);

    const pipeline: Document[] = [
      { $sort: { id: 1 } },
      { $limit: limit },
      {
        $project: {
          _id: 0,
          id: 1,
          user_id: 1,
          product_id: 1,
          quantity: 1,
          total_cents: 1,
          status: 1,
          created_at: 1,
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'user_id',
          foreignField: 'id',
          pipeline: [{ $project: { _id: 0, email: 1, region: 1 } }],
          as: 'user',
        },
      },
      { $unwind: '$user' },
      {
        $lookup: {
          from: 'products',
          localField: 'product_id',
          foreignField: 'id',
          pipeline: [{ $project: { _id: 0, sku: 1, name: 1, category_id: 1 } }],
          as: 'product',
        },
      },
      { $unwind: '$product' },
      {
        $lookup: {
          from: 'categories',
          localField: 'product.category_id',
          foreignField: 'id',
          pipeline: [{ $project: { _id: 0, slug: 1 } }],
          as: 'category',
        },
      },
      { $unwind: '$category' },
      {
        $project: {
          _id: 0,
          order_id: '$id',
          user_email: '$user.email',
          user_region: '$user.region',
          category_slug: '$category.slug',
          product_sku: '$product.sku',
          product_name: '$product.name',
          quantity: 1,
          total_cents: 1,
          status: 1,
          created_at: 1,
        },
      },
    ];

    res.status(200);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="orders.csv"');
    res.setHeader('Cache-Control', 'private, no-store');
    res.flushHeaders();

    if (!res.write(CSV_HEADER)) {
      if (!(await waitDrainOrClose(res))) return;
    }

    const cursor: AggregationCursor<ExportRow> = db
      .collection('orders')
      .aggregate<ExportRow>(pipeline, {
        allowDiskUse: true,
        batchSize: 1000,
        maxTimeMS: 18000,
      });

    const onClose = () => {
      if (!res.writableEnded) {
        cursor.close().catch(() => {});
      }
    };
    res.on('close', onClose);

    try {
      let chunk = '';
      for await (const row of cursor) {
        if (res.destroyed || res.writableEnded) break;
        chunk += rowToCsv(row);
        if (chunk.length >= 64 * 1024) {
          if (!res.write(chunk)) {
            if (!(await waitDrainOrClose(res))) break;
          }
          chunk = '';
        }
      }
      if (chunk !== '' && !res.destroyed && !res.writableEnded) {
        if (!res.write(chunk)) {
          await waitDrainOrClose(res);
        }
      }
      if (!res.destroyed && !res.writableEnded) {
        res.end();
      }
    } catch (err) {
      if (!res.headersSent) throw err;
      res.destroy(err as Error);
    } finally {
      res.off('close', onClose);
      await cursor.close().catch(() => {});
    }
  });

  return router;
}
