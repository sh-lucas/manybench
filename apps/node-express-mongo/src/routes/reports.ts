import { Router, type Response } from 'express';
import type { AggregationCursor, Document } from 'mongodb';
import type { MongoDb } from '../db.js';
import { parseLimit, parseOffset, queryString } from '../http.js';

const REPORT_MAX_TIME_MS = 15_000;

async function runAggregateWithAbort<T extends Document = Document>(
  cursor: AggregationCursor<T>,
  res: Response,
): Promise<T[]> {
  const onClose = () => {
    if (!res.writableEnded) {
      cursor.close().catch(() => {});
    }
  };
  res.on('close', onClose);
  try {
    return await cursor.toArray();
  } finally {
    res.off('close', onClose);
    await cursor.close().catch(() => {});
  }
}

interface ProductSalesRow {
  product_id: number;
  product_sku: string;
  product_name: string;
  category_id: number;
  order_count: number;
  total_units: number;
  total_revenue_cents: number;
}

interface TopProductRow extends ProductSalesRow {
  category_slug: string;
  category_rank: number;
  category_share_pct: number;
}

export function reportsRouter(db: MongoDb): Router {
  const router = Router();

  router.get('/orders', async (req, res) => {
    const region = queryString(req.query.region, 'us-east');
    const categorySlug = queryString(req.query.category_slug, 'electronics');
    const status = queryString(req.query.status, 'confirmed');
    const limit = parseLimit(req.query.limit, 50, 200);
    const offset = parseOffset(req.query.offset, 0);

    // Pre-resolve the small filter sets so the aggregation only joins rows that
    // can actually match, while still using the 4-collection join pipeline below.
    const [regionUsers, category] = await Promise.all([
      db
        .collection('users')
        .find({ region }, { projection: { _id: 0, id: 1 } })
        .toArray(),
      db.collection('categories').findOne({ slug: categorySlug }, { projection: { _id: 0, id: 1 } }),
    ]);

    const userIds = regionUsers.map((u) => u.id as number);
    let productIds: number[] = [];
    if (category) {
      const categoryProducts = await db
        .collection('products')
        .find({ category_id: category.id }, { projection: { _id: 0, id: 1 } })
        .toArray();
      productIds = categoryProducts.map((p) => p.id as number);
    }

    if (userIds.length === 0 || productIds.length === 0) {
      res.status(200).json({ items: [], count: 0, limit, offset });
      return;
    }

    const pipeline: Document[] = [
      { $match: { status, user_id: { $in: userIds }, product_id: { $in: productIds } } },
      {
        $lookup: {
          from: 'users',
          localField: 'user_id',
          foreignField: 'id',
          pipeline: [{ $project: { _id: 0, id: 1, name: 1, region: 1 } }],
          as: 'user',
        },
      },
      { $unwind: '$user' },
      {
        $lookup: {
          from: 'products',
          localField: 'product_id',
          foreignField: 'id',
          pipeline: [{ $project: { _id: 0, id: 1, sku: 1, name: 1, price_cents: 1, category_id: 1 } }],
          as: 'product',
        },
      },
      { $unwind: '$product' },
      {
        $lookup: {
          from: 'categories',
          localField: 'product.category_id',
          foreignField: 'id',
          pipeline: [{ $project: { _id: 0, id: 1, slug: 1, name: 1 } }],
          as: 'category',
        },
      },
      { $unwind: '$category' },
      {
        $project: {
          _id: 0,
          order_id: '$id',
          quantity: 1,
          total_cents: 1,
          status: 1,
          order_created_at: '$created_at',
          user_id: '$user.id',
          user_name: '$user.name',
          user_region: '$user.region',
          product_id: '$product.id',
          product_sku: '$product.sku',
          product_name: '$product.name',
          product_price_cents: '$product.price_cents',
          category_id: '$category.id',
          category_slug: '$category.slug',
          category_name: '$category.name',
        },
      },
      { $sort: { product_price_cents: -1, order_created_at: -1 } },
      { $skip: offset },
      { $limit: limit },
    ];

    const cursor = db
      .collection('orders')
      .aggregate(pipeline, { allowDiskUse: true, maxTimeMS: REPORT_MAX_TIME_MS });
    const items = await runAggregateWithAbort(cursor, res);
    if (res.destroyed || res.writableEnded) return;

    res.status(200).json({ items, count: items.length, limit, offset });
  });

  router.get('/analytics', async (req, res) => {
    const region = queryString(req.query.region, 'us-east');
    const status = queryString(req.query.status, 'confirmed');

    const regionUsers = await db
      .collection('users')
      .find({ region }, { projection: { _id: 0, id: 1 } })
      .toArray();

    if (regionUsers.length === 0) {
      res.status(200).json({ region, status, categories: [], count: 0 });
      return;
    }

    const userIds = regionUsers.map((u) => u.id as number);

    const pipeline: Document[] = [
      { $match: { status, user_id: { $in: userIds } } },
      {
        $project: {
          _id: 0,
          user_id: 1,
          product_id: 1,
          quantity: 1,
          total_cents: 1,
        },
      },
      {
        $lookup: {
          from: 'products',
          localField: 'product_id',
          foreignField: 'id',
          pipeline: [{ $project: { _id: 0, id: 1, category_id: 1 } }],
          as: 'product',
        },
      },
      { $unwind: '$product' },
      {
        $group: {
          _id: '$product.category_id',
          order_count: { $sum: 1 },
          total_units: { $sum: '$quantity' },
          total_revenue_cents: { $sum: '$total_cents' },
          avg_order_cents_raw: { $avg: '$total_cents' },
          unique_buyers_set: { $addToSet: '$user_id' },
        },
      },
      {
        $lookup: {
          from: 'categories',
          localField: '_id',
          foreignField: 'id',
          pipeline: [{ $project: { _id: 0, id: 1, slug: 1, name: 1 } }],
          as: 'category',
        },
      },
      { $unwind: '$category' },
      {
        $project: {
          _id: 0,
          category_id: '$category.id',
          category_slug: '$category.slug',
          category_name: '$category.name',
          order_count: 1,
          total_units: 1,
          total_revenue_cents: 1,
          avg_order_cents: { $toInt: { $round: ['$avg_order_cents_raw', 0] } },
          unique_buyers: { $size: '$unique_buyers_set' },
        },
      },
      { $sort: { total_revenue_cents: -1, category_id: 1 } },
      { $limit: 10 },
    ];

    const cursor = db
      .collection('orders')
      .aggregate(pipeline, { allowDiskUse: true, maxTimeMS: REPORT_MAX_TIME_MS });
    const categories = await runAggregateWithAbort(cursor, res);
    if (res.destroyed || res.writableEnded) return;

    res.status(200).json({ region, status, categories, count: categories.length });
  });

  router.get('/top-products', async (req, res) => {
    const tier = queryString(req.query.tier, 'enterprise');
    const limit = parseLimit(req.query.limit, 20, 100);

    const [tierUsers, categoryDocs] = await Promise.all([
      db
        .collection('users')
        .find({ tier }, { projection: { _id: 0, id: 1 } })
        .toArray(),
      db
        .collection('categories')
        .find({}, { projection: { _id: 0, id: 1, slug: 1 } })
        .toArray(),
    ]);

    if (tierUsers.length === 0 || categoryDocs.length === 0) {
      res.status(200).json({ tier, limit, items: [], count: 0 });
      return;
    }

    const categorySlugById = new Map<number, string>();
    for (const cat of categoryDocs) {
      categorySlugById.set(Number(cat.id), String(cat.slug));
    }
    const userIds = tierUsers.map((u) => u.id as number);

    const pipeline: Document[] = [
      { $match: { user_id: { $in: userIds }, status: { $in: ['confirmed', 'shipped'] } } },
      {
        $group: {
          _id: '$product_id',
          order_count: { $sum: 1 },
          total_units: { $sum: '$quantity' },
          total_revenue_cents: { $sum: '$total_cents' },
        },
      },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: 'id',
          pipeline: [{ $project: { _id: 0, id: 1, sku: 1, name: 1, category_id: 1 } }],
          as: 'product',
        },
      },
      { $unwind: '$product' },
      {
        $project: {
          _id: 0,
          product_id: '$product.id',
          product_sku: '$product.sku',
          product_name: '$product.name',
          category_id: '$product.category_id',
          order_count: 1,
          total_units: 1,
          total_revenue_cents: 1,
        },
      },
    ];

    const cursor = db
      .collection('orders')
      .aggregate<ProductSalesRow>(pipeline, { allowDiskUse: true, maxTimeMS: REPORT_MAX_TIME_MS });
    const sales = await runAggregateWithAbort(cursor, res);
    if (res.destroyed || res.writableEnded) return;

    // Join categories via in-memory Map and compute exact SQL RANK() over
    // (PARTITION BY category_id ORDER BY total_revenue_cents DESC, product_id ASC)
    // plus category_share_pct deterministically (MongoDB $rank only accepts 1 sortBy key).
    const byCategory = new Map<number, ProductSalesRow[]>();
    const categoryTotals = new Map<number, number>();
    for (const row of sales) {
      if (!categorySlugById.has(row.category_id)) continue;
      let list = byCategory.get(row.category_id);
      if (!list) {
        list = [];
        byCategory.set(row.category_id, list);
      }
      list.push(row);
      categoryTotals.set(
        row.category_id,
        (categoryTotals.get(row.category_id) ?? 0) + row.total_revenue_cents,
      );
    }

    const ranked: TopProductRow[] = [];
    for (const [categoryId, list] of byCategory) {
      list.sort(
        (a, b) =>
          b.total_revenue_cents - a.total_revenue_cents || a.product_id - b.product_id,
      );
      const categoryTotal = categoryTotals.get(categoryId) ?? 0;
      const categorySlug = categorySlugById.get(categoryId)!;

      let prevRank = 0;
      for (let i = 0; i < list.length; i++) {
        const cur = list[i];
        const prev = i > 0 ? list[i - 1] : null;
        const rank =
          prev &&
          prev.total_revenue_cents === cur.total_revenue_cents &&
          prev.product_id === cur.product_id
            ? prevRank
            : i + 1;
        prevRank = rank;
        const sharePct =
          categoryTotal > 0
            ? Math.round(((cur.total_revenue_cents * 100.0) / categoryTotal) * 100) / 100
            : 0;

        ranked.push({
          product_id: cur.product_id,
          product_sku: cur.product_sku,
          product_name: cur.product_name,
          category_id: categoryId,
          category_slug: categorySlug,
          order_count: cur.order_count,
          total_units: cur.total_units,
          total_revenue_cents: cur.total_revenue_cents,
          category_rank: rank,
          category_share_pct: sharePct,
        });
      }
    }

    ranked.sort(
      (a, b) =>
        b.total_revenue_cents - a.total_revenue_cents || a.product_id - b.product_id,
    );
    const items = ranked.slice(0, limit);

    res.status(200).json({ tier, limit, items, count: items.length });
  });

  return router;
}
