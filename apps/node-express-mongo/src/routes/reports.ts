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
      { $match: { 'user.region': region } },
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
      { $match: { 'category.slug': categorySlug } },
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

  return router;
}
