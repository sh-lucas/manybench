import { Router } from 'express';
import type { Db } from '../db.js';
import {
  formatMysqlUtc,
  httpError,
  normalizeTimestamp,
  nowIso,
  parseId,
  parseInteger,
  parseLimit,
  parseOffset,
} from '../http.js';

interface ProductRow {
  id: number;
  category_id: number;
  sku: string;
  name: string;
  description: string;
  price_cents: number;
  stock: number;
  status: string;
  created_at: string;
}

const PRODUCT_COLUMNS = 'id, category_id, sku, name, description, price_cents, stock, status, created_at';
const PRODUCT_COLUMNS_P =
  'p.id, p.category_id, p.sku, p.name, p.description, p.price_cents, p.stock, p.status, p.created_at';

function sanitizeFtsQuery(input: string): string[] {
  const tokens = input.match(/[\p{L}\p{N}_]+/gu) ?? [];
  return tokens.map((token) => `"${token.replace(/"/g, '""')}"`);
}

export function productsRouter(db: Db): Router {
  const router = Router();

  router.get('/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    if (q.trim() === '') {
      throw httpError(400, 'Query parameter q is required');
    }
    const limit = parseLimit(req.query.limit, 20, 100);
    let items: ProductRow[];

    if (db.driver === 'sqlite') {
      const terms = sanitizeFtsQuery(q);
      if (terms.length === 0) {
        items = [];
      } else {
        const match = terms.join(' ');
        items = await db.query<ProductRow>(
          `SELECT ${PRODUCT_COLUMNS_P} FROM products_fts f JOIN products p ON p.id = f.rowid WHERE products_fts MATCH ? ORDER BY bm25(products_fts) LIMIT ?`,
          [match, limit],
        );
      }
    } else if (db.driver === 'postgres') {
      items = await db.query<ProductRow>(
        `SELECT ${PRODUCT_COLUMNS} FROM products, plainto_tsquery('english', ?) AS q WHERE search_tsv @@ q ORDER BY ts_rank(search_tsv, q) DESC LIMIT ?`,
        [q, limit],
      );
    } else {
      items = await db.query<ProductRow>(
        `SELECT ${PRODUCT_COLUMNS} FROM products WHERE MATCH(name, description) AGAINST(? IN NATURAL LANGUAGE MODE) LIMIT ?`,
        [q, limit],
      );
    }

    res.status(200).json({ items, query: q, count: items.length });
  });

  router.get('/', async (req, res) => {
    const limit = parseLimit(req.query.limit, 20, 100);
    const offset = parseOffset(req.query.offset, 0);
    const items = await db.query<ProductRow>(
      `SELECT ${PRODUCT_COLUMNS} FROM products ORDER BY id ASC LIMIT ? OFFSET ?`,
      [limit, offset],
    );
    res.status(200).json({ items, limit, offset });
  });

  router.get('/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) throw httpError(404, 'Product not found');
    const product = await db.get<ProductRow>(
      `SELECT ${PRODUCT_COLUMNS} FROM products WHERE id = ?`,
      [id],
    );
    if (!product) throw httpError(404, 'Product not found');
    res.status(200).json(product);
  });

  router.post('/', async (req, res) => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const categoryId = parseInteger(b.category_id);
    const sku = typeof b.sku === 'string' ? b.sku : '';
    const name = typeof b.name === 'string' ? b.name : '';
    const description = typeof b.description === 'string' ? b.description : '';
    const priceCents = parseInteger(b.price_cents);
    const stock = parseInteger(b.stock);
    const status = typeof b.status === 'string' && b.status !== '' ? b.status : 'active';

    if (!sku || !name) throw httpError(400, 'sku and name are required');
    if (
      categoryId === null ||
      priceCents === null ||
      priceCents < 0 ||
      stock === null ||
      stock < 0
    ) {
      throw httpError(400, 'Invalid category_id, price_cents or stock');
    }

    let id: number;
    let createdAt: string;
    if (db.driver === 'sqlite') {
      createdAt = nowIso();
      id = await db.insert(
        'INSERT INTO products (category_id, sku, name, description, price_cents, stock, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [categoryId, sku, name, description, priceCents, stock, status, createdAt],
      );
    } else if (db.driver === 'postgres') {
      const inserted = await db.executeGet<{ id: number; created_at: Date | string }>(
        'INSERT INTO products (category_id, sku, name, description, price_cents, stock, status) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id, created_at',
        [categoryId, sku, name, description, priceCents, stock, status],
      );
      if (!inserted) throw new Error('Failed to insert product');
      id = Number(inserted.id);
      createdAt = normalizeTimestamp(inserted.created_at);
    } else {
      const now = new Date();
      createdAt = now.toISOString();
      id = await db.insert(
        'INSERT INTO products (category_id, sku, name, description, price_cents, stock, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [categoryId, sku, name, description, priceCents, stock, status, formatMysqlUtc(now)],
      );
    }
    res.status(201).json({
      id,
      category_id: categoryId,
      sku,
      name,
      description,
      price_cents: priceCents,
      stock,
      status,
      created_at: createdAt,
    });
  });

  router.put('/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) throw httpError(404, 'Product not found');

    const b = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof b.name === 'string' ? b.name : '';
    const description = typeof b.description === 'string' ? b.description : '';
    const priceCents = parseInteger(b.price_cents);
    const stock = parseInteger(b.stock);
    const status = typeof b.status === 'string' && b.status !== '' ? b.status : 'active';

    if (!name || priceCents === null || priceCents < 0 || stock === null || stock < 0) {
      throw httpError(400, 'Invalid name, price_cents or stock');
    }

    let updated: ProductRow | null;
    if (db.driver === 'mysql') {
      await db.execute(
        'UPDATE products SET name = ?, description = ?, price_cents = ?, stock = ?, status = ? WHERE id = ?',
        [name, description, priceCents, stock, status, id],
      );
      updated = await db.get<ProductRow>(
        `SELECT ${PRODUCT_COLUMNS} FROM products WHERE id = ?`,
        [id],
      );
    } else {
      updated = await db.executeGet<ProductRow>(
        `UPDATE products SET name = ?, description = ?, price_cents = ?, stock = ?, status = ? WHERE id = ? RETURNING ${PRODUCT_COLUMNS}`,
        [name, description, priceCents, stock, status, id],
      );
    }
    if (!updated) throw httpError(404, 'Product not found');
    res.status(200).json(updated);
  });

  router.delete('/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) throw httpError(404, 'Product not found');
    const result = await db.execute('DELETE FROM products WHERE id = ?', [id]);
    if (result.changes === 0) throw httpError(404, 'Product not found');
    res.status(204).end();
  });

  return router;
}
