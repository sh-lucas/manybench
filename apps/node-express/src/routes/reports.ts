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

  router.get('/analytics', async (req, res) => {
    const region = queryString(req.query.region, 'us-east');
    const status = queryString(req.query.status, 'confirmed');
    const intType = db.driver === 'mysql' ? 'SIGNED' : 'INTEGER';

    const rows = await db.query<Record<string, unknown>>(
      `SELECT
        c.id AS category_id,
        c.slug AS category_slug,
        c.name AS category_name,
        COUNT(*) AS order_count,
        SUM(o.quantity) AS total_units,
        SUM(o.total_cents) AS total_revenue_cents,
        CAST(ROUND(AVG(o.total_cents)) AS ${intType}) AS avg_order_cents,
        COUNT(DISTINCT o.user_id) AS unique_buyers
      FROM orders o
      INNER JOIN users u ON o.user_id = u.id
      INNER JOIN products p ON o.product_id = p.id
      INNER JOIN categories c ON p.category_id = c.id
      WHERE u.region = ?
        AND o.status = ?
      GROUP BY c.id, c.slug, c.name
      ORDER BY total_revenue_cents DESC, c.id ASC
      LIMIT 10`,
      [region, status],
    );

    const categories = rows.map((r) => ({
      category_id: Number(r.category_id),
      category_slug: String(r.category_slug ?? ''),
      category_name: String(r.category_name ?? ''),
      order_count: Number(r.order_count),
      total_units: Number(r.total_units),
      total_revenue_cents: Number(r.total_revenue_cents),
      avg_order_cents: Number(r.avg_order_cents),
      unique_buyers: Number(r.unique_buyers),
    }));

    res.status(200).json({ region, status, categories, count: categories.length });
  });

  router.get('/top-products', async (req, res) => {
    const tier = queryString(req.query.tier, 'enterprise');
    const limit = parseLimit(req.query.limit, 20, 100);

    const rows = await db.query<Record<string, unknown>>(
      `WITH product_sales AS (
        SELECT
          p.id AS product_id,
          p.sku AS product_sku,
          p.name AS product_name,
          c.id AS category_id,
          c.slug AS category_slug,
          COUNT(*) AS order_count,
          SUM(o.quantity) AS total_units,
          SUM(o.total_cents) AS total_revenue_cents
        FROM orders o
        INNER JOIN users u ON o.user_id = u.id
        INNER JOIN products p ON o.product_id = p.id
        INNER JOIN categories c ON p.category_id = c.id
        WHERE u.tier = ?
          AND o.status IN ('confirmed', 'shipped')
        GROUP BY p.id, p.sku, p.name, c.id, c.slug
      ),
      ranked AS (
        SELECT
          product_id, product_sku, product_name, category_id, category_slug,
          order_count, total_units, total_revenue_cents,
          RANK() OVER (PARTITION BY category_id ORDER BY total_revenue_cents DESC, product_id ASC) AS category_rank,
          ROUND(total_revenue_cents * 100.0 / SUM(total_revenue_cents) OVER (PARTITION BY category_id), 2) AS category_share_pct
        FROM product_sales
      )
      SELECT * FROM ranked
      ORDER BY total_revenue_cents DESC, product_id ASC
      LIMIT ?`,
      [tier, limit],
    );

    const items = rows.map((r) => ({
      product_id: Number(r.product_id),
      product_sku: String(r.product_sku ?? ''),
      product_name: String(r.product_name ?? ''),
      category_id: Number(r.category_id),
      category_slug: String(r.category_slug ?? ''),
      order_count: Number(r.order_count),
      total_units: Number(r.total_units),
      total_revenue_cents: Number(r.total_revenue_cents),
      category_rank: Number(r.category_rank),
      category_share_pct: Number(r.category_share_pct),
    }));

    res.status(200).json({ tier, limit, items, count: items.length });
  });

  return router;
}
