import { Router } from 'express';
import type { Db } from '../db.js';
import {
  httpError,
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
          'SELECT p.* FROM products_fts f JOIN products p ON p.id = f.rowid WHERE products_fts MATCH ? ORDER BY bm25(products_fts) LIMIT ?',
          [match, limit],
        );
      }
    } else if (db.driver === 'postgres') {
      items = await db.query<ProductRow>(
        "SELECT * FROM products WHERE to_tsvector('english', name || ' ' || description) @@ plainto_tsquery('english', ?) ORDER BY ts_rank(to_tsvector('english', name || ' ' || description), plainto_tsquery('english', ?)) DESC LIMIT ?",
        [q, q, limit],
      );
    } else {
      items = await db.query<ProductRow>(
        'SELECT * FROM products WHERE MATCH(name, description) AGAINST(? IN NATURAL LANGUAGE MODE) LIMIT ?',
        [q, limit],
      );
    }

    res.status(200).json({ items, query: q, count: items.length });
  });

  router.get('/', async (req, res) => {
    const limit = parseLimit(req.query.limit, 20, 100);
    const offset = parseOffset(req.query.offset, 0);
    const items = await db.query<ProductRow>(
      'SELECT * FROM products ORDER BY id ASC LIMIT ? OFFSET ?',
      [limit, offset],
    );
    res.status(200).json({ items, limit, offset });
  });

  router.get('/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) throw httpError(404, 'Product not found');
    const product = await db.get<ProductRow>('SELECT * FROM products WHERE id = ?', [id]);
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
    if (categoryId === null || priceCents === null || stock === null || stock < 0) {
      throw httpError(400, 'Invalid category_id, price_cents or stock');
    }

    let id: number;
    if (db.driver === 'sqlite') {
      id = await db.insert(
        'INSERT INTO products (category_id, sku, name, description, price_cents, stock, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [categoryId, sku, name, description, priceCents, stock, status, nowIso()],
      );
    } else {
      id = await db.insert(
        'INSERT INTO products (category_id, sku, name, description, price_cents, stock, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [categoryId, sku, name, description, priceCents, stock, status],
      );
    }
    const created = await db.get<ProductRow>('SELECT * FROM products WHERE id = ?', [id]);
    res.status(201).json(created);
  });

  router.put('/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) throw httpError(404, 'Product not found');
    const existing = await db.get<ProductRow>('SELECT * FROM products WHERE id = ?', [id]);
    if (!existing) throw httpError(404, 'Product not found');

    const b = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof b.name === 'string' ? b.name : existing.name;
    const description = typeof b.description === 'string' ? b.description : existing.description;
    const priceCents = b.price_cents === undefined ? existing.price_cents : parseInteger(b.price_cents);
    const stock = b.stock === undefined ? existing.stock : parseInteger(b.stock);
    const status = typeof b.status === 'string' ? b.status : existing.status;

    if (priceCents === null || stock === null || stock < 0) {
      throw httpError(400, 'Invalid price_cents or stock');
    }

    await db.execute(
      'UPDATE products SET name = ?, description = ?, price_cents = ?, stock = ?, status = ? WHERE id = ?',
      [name, description, priceCents, stock, status, id],
    );
    const updated = await db.get<ProductRow>('SELECT * FROM products WHERE id = ?', [id]);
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
