import { Router } from 'express';
import type { Document } from 'mongodb';
import type { MongoDb } from '../db.js';
import { parseLimit, parseOffset, queryString } from '../http.js';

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

    const items = await db
      .collection('orders')
      .aggregate(pipeline, { allowDiskUse: true })
      .toArray();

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

    const categories = await db
      .collection('orders')
      .aggregate(pipeline, { allowDiskUse: true })
      .toArray();

    res.status(200).json({ region, status, categories, count: categories.length });
  });

  router.get('/top-products', async (req, res) => {
    const tier = queryString(req.query.tier, 'enterprise');
    const limit = parseLimit(req.query.limit, 20, 100);

    const tierUsers = await db
      .collection('users')
      .find({ tier }, { projection: { _id: 0, id: 1 } })
      .toArray();

    if (tierUsers.length === 0) {
      res.status(200).json({ tier, limit, items: [], count: 0 });
      return;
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
        $lookup: {
          from: 'categories',
          localField: 'product.category_id',
          foreignField: 'id',
          pipeline: [{ $project: { _id: 0, id: 1, slug: 1 } }],
          as: 'category',
        },
      },
      { $unwind: '$category' },
      {
        $project: {
          _id: 0,
          product_id: '$product.id',
          product_sku: '$product.sku',
          product_name: '$product.name',
          category_id: '$category.id',
          category_slug: '$category.slug',
          order_count: 1,
          total_units: 1,
          total_revenue_cents: 1,
        },
      },
      {
        $setWindowFields: {
          partitionBy: '$category_id',
          sortBy: { total_revenue_cents: -1, product_id: 1 },
          output: {
            category_rank: { $documentNumber: {} },
            category_total_revenue: {
              $sum: '$total_revenue_cents',
              window: { documents: ['unbounded', 'unbounded'] },
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          product_id: 1,
          product_sku: 1,
          product_name: 1,
          category_id: 1,
          category_slug: 1,
          order_count: 1,
          total_units: 1,
          total_revenue_cents: 1,
          category_rank: 1,
          category_share_pct: {
            $round: [
              { $divide: [{ $multiply: ['$total_revenue_cents', 100.0] }, '$category_total_revenue'] },
              2,
            ],
          },
        },
      },
      { $sort: { total_revenue_cents: -1, product_id: 1 } },
      { $limit: limit },
    ];

    const items = await db
      .collection('orders')
      .aggregate(pipeline, { allowDiskUse: true })
      .toArray();

    res.status(200).json({ tier, limit, items, count: items.length });
  });

  return router;
}
