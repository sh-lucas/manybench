import { once } from 'node:events';
import { Router } from 'express';
import type { Document, AggregationCursor } from 'mongodb';
import type { MongoDb } from '../db.js';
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
  created_at: Date | string;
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
  return (
    [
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
      .join(',') + '\n'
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
        $lookup: {
          from: 'users',
          localField: 'user_id',
          foreignField: 'id',
          as: 'user',
        },
      },
      { $unwind: '$user' },
      {
        $lookup: {
          from: 'products',
          localField: 'product_id',
          foreignField: 'id',
          as: 'product',
        },
      },
      { $unwind: '$product' },
      {
        $lookup: {
          from: 'categories',
          localField: 'product.category_id',
          foreignField: 'id',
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
      await once(res, 'drain');
    }

    const cursor: AggregationCursor<ExportRow> = db
      .collection('orders')
      .aggregate<ExportRow>(pipeline, { allowDiskUse: true, batchSize: 1000 });

    try {
      let chunk = '';
      for await (const row of cursor) {
        if (res.destroyed) break;
        chunk += rowToCsv(row);
        if (chunk.length >= 64 * 1024) {
          if (!res.write(chunk)) {
            await once(res, 'drain');
          }
          chunk = '';
        }
      }
      if (chunk !== '' && !res.destroyed) {
        if (!res.write(chunk)) {
          await once(res, 'drain');
        }
      }
      res.end();
    } catch (err) {
      if (!res.headersSent) throw err;
      res.destroy(err as Error);
    }
  });

  return router;
}
