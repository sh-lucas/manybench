import { Router } from 'express';
import type { Document } from 'mongodb';
import type { MongoDb } from '../db.js';
import {
  httpError,
  parseId,
  parseInteger,
  parseLimit,
  parseOffset,
} from '../http.js';

interface ProductDoc extends Document {
  id: number;
  category_id: number;
  sku: string;
  name: string;
  description: string;
  price_cents: number;
  stock: number;
  status: string;
  created_at: Date;
}

const PRODUCT_PROJECTION = {
  _id: 0,
  id: 1,
  category_id: 1,
  sku: 1,
  name: 1,
  description: 1,
  price_cents: 1,
  stock: 1,
  status: 1,
  created_at: 1,
} as const;

function cleanProduct<T extends Record<string, unknown>>(doc: T): T {
  delete (doc as Record<string, unknown>)._id;
  return doc;
}

export function productsRouter(db: MongoDb): Router {
  const router = Router();
  const products = () => db.collection<ProductDoc>('products');

  router.get('/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    if (q.trim() === '') {
      throw httpError(400, 'Query parameter q is required');
    }
    const limit = parseLimit(req.query.limit, 20, 100);

    const rows = await products()
      .find(
        { $text: { $search: q } },
        {
          projection: {
            ...PRODUCT_PROJECTION,
            score: { $meta: 'textScore' },
          },
          sort: { score: { $meta: 'textScore' } },
          limit,
        },
      )
      .toArray();

    const items = rows.map((row) => {
      const { score: _score, ...product } = row;
      return cleanProduct(product as Record<string, unknown>);
    });

    res.status(200).json({ items, query: q, count: items.length });
  });

  router.get('/', async (req, res) => {
    const limit = parseLimit(req.query.limit, 20, 100);
    const offset = parseOffset(req.query.offset, 0);
    const items = await products()
      .find({}, { projection: PRODUCT_PROJECTION, sort: { id: 1 }, skip: offset, limit })
      .toArray();
    res.status(200).json({ items, limit, offset });
  });

  router.get('/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) throw httpError(404, 'Product not found');
    const product = await products().findOne({ id }, { projection: PRODUCT_PROJECTION });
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

    const id = await db.nextId('products');
    const created: ProductDoc = {
      id,
      category_id: categoryId,
      sku,
      name,
      description,
      price_cents: priceCents,
      stock,
      status,
      created_at: new Date(),
    };

    try {
      await products().insertOne({ ...created });
    } catch (err: any) {
      if (err?.code === 11000) throw httpError(409, 'Duplicate sku');
      throw err;
    }

    res.status(201).json(created);
  });

  router.put('/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) throw httpError(404, 'Product not found');

    const b = (req.body ?? {}) as Record<string, unknown>;
    const hasFullFields =
      typeof b.name === 'string' &&
      typeof b.description === 'string' &&
      b.price_cents !== undefined &&
      b.stock !== undefined &&
      typeof b.status === 'string';

    let name: string;
    let description: string;
    let priceCents: number | null;
    let stock: number | null;
    let status: string;

    if (hasFullFields) {
      name = b.name as string;
      description = b.description as string;
      priceCents = parseInteger(b.price_cents);
      stock = parseInteger(b.stock);
      status = b.status as string;
    } else {
      const existing = await products().findOne({ id }, { projection: PRODUCT_PROJECTION });
      if (!existing) throw httpError(404, 'Product not found');
      name = typeof b.name === 'string' ? b.name : existing.name;
      description = typeof b.description === 'string' ? b.description : existing.description;
      priceCents =
        b.price_cents === undefined ? existing.price_cents : parseInteger(b.price_cents);
      stock = b.stock === undefined ? existing.stock : parseInteger(b.stock);
      status = typeof b.status === 'string' ? b.status : existing.status;
    }

    if (priceCents === null || priceCents < 0 || stock === null || stock < 0) {
      throw httpError(400, 'Invalid price_cents or stock');
    }

    const updated = await products().findOneAndUpdate(
      { id },
      { $set: { name, description, price_cents: priceCents, stock, status } },
      { returnDocument: 'after', projection: PRODUCT_PROJECTION },
    );
    if (!updated) throw httpError(404, 'Product not found');

    res.status(200).json(cleanProduct(updated as Record<string, unknown>));
  });

  router.delete('/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) throw httpError(404, 'Product not found');
    const result = await products().deleteOne({ id });
    if (result.deletedCount === 0) throw httpError(404, 'Product not found');
    res.status(204).end();
  });

  return router;
}
