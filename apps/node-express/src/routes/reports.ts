import { Router } from 'express';
import type { Db } from '../db.js';
import { parseLimit, parseOffset, queryString } from '../http.js';

export function reportsRouter(db: Db): Router {
  const router = Router();

  router.get('/orders', async (req, res) => {
    const region = queryString(req.query.region, 'us-east');
    const categorySlug = queryString(req.query.category_slug, 'electronics');
    const status = queryString(req.query.status, 'confirmed');
    const limit = parseLimit(req.query.limit, 50, 200);
    const offset = parseOffset(req.query.offset, 0);

    const items = await db.query(
      `SELECT
        o.id AS order_id,
        o.quantity,
        o.total_cents,
        o.status,
        o.created_at AS order_created_at,
        u.id AS user_id,
        u.name AS user_name,
        u.region AS user_region,
        p.id AS product_id,
        p.sku AS product_sku,
        p.name AS product_name,
        p.price_cents AS product_price_cents,
        c.id AS category_id,
        c.slug AS category_slug,
        c.name AS category_name
      FROM orders o
      INNER JOIN users u ON o.user_id = u.id
      INNER JOIN products p ON o.product_id = p.id
      INNER JOIN categories c ON p.category_id = c.id
      WHERE u.region = ?
        AND c.slug = ?
        AND o.status = ?
      ORDER BY p.price_cents DESC, o.created_at DESC
      LIMIT ? OFFSET ?`,
      [region, categorySlug, status, limit, offset],
    );

    res.status(200).json({ items, count: items.length, limit, offset });
  });

  return router;
}
