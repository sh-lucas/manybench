import { Router } from 'express';
import type { Db, Tx } from '../db.js';
import {
  formatMysqlUtc,
  httpError,
  normalizeTimestamp,
  nowIso,
  parseInteger,
} from '../http.js';

interface ProductLockRow {
  price_cents: number;
  stock: number;
}

interface OrderRow {
  id: number;
  user_id: number;
  product_id: number;
  quantity: number;
  total_cents: number;
  status: string;
  notes: string;
  created_at: string;
}

interface OrderInput {
  userId: number;
  productId: number;
  quantity: number;
  notes: string;
  productPriceCents: number;
}

async function insertOrder(db: Db, tx: Tx, input: OrderInput): Promise<OrderRow> {
  const totalCents = input.productPriceCents * input.quantity;
  let id: number;
  let createdAt: string;
  if (db.driver === 'sqlite') {
    createdAt = nowIso();
    id = await tx.insert(
      'INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        input.userId,
        input.productId,
        input.quantity,
        totalCents,
        'confirmed',
        input.notes,
        createdAt,
      ],
    );
  } else if (db.driver === 'postgres') {
    const inserted = await tx.get<{ id: number; created_at: Date | string }>(
      'INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes) VALUES (?, ?, ?, ?, ?, ?) RETURNING id, created_at',
      [input.userId, input.productId, input.quantity, totalCents, 'confirmed', input.notes],
    );
    if (!inserted) throw new Error('Failed to insert order');
    id = Number(inserted.id);
    createdAt = normalizeTimestamp(inserted.created_at);
  } else {
    const now = new Date();
    createdAt = now.toISOString();
    id = await tx.insert(
      'INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        input.userId,
        input.productId,
        input.quantity,
        totalCents,
        'confirmed',
        input.notes,
        formatMysqlUtc(now),
      ],
    );
  }
  return {
    id,
    user_id: input.userId,
    product_id: input.productId,
    quantity: input.quantity,
    total_cents: totalCents,
    status: 'confirmed',
    notes: input.notes,
    created_at: createdAt,
  };
}

function parseOrderBase(body: Record<string, unknown>): {
  userId: number;
  productId: number;
  quantity: number;
  notes: string;
} {
  const userId = parseInteger(body.user_id);
  const productId = parseInteger(body.product_id);
  const quantity = parseInteger(body.quantity);
  if (userId === null || productId === null || quantity === null || quantity < 1) {
    throw httpError(400, 'user_id, product_id and quantity >= 1 are required');
  }
  const notes = typeof body.notes === 'string' ? body.notes : '';
  return { userId, productId, quantity, notes };
}

async function lockProduct(db: Db, tx: Tx, productId: number): Promise<ProductLockRow> {
  const sql =
    db.driver === 'sqlite'
      ? 'SELECT price_cents, stock FROM products WHERE id = ?'
      : 'SELECT price_cents, stock FROM products WHERE id = ? FOR UPDATE';
  const product = await tx.get<ProductLockRow>(sql, [productId]);
  if (!product) throw httpError(404, 'Product not found');
  return product;
}

async function authorize(mockIoUrl: string, delayMs: number): Promise<string> {
  const url = new URL(mockIoUrl);
  url.searchParams.set('delay_ms', String(delayMs));
  let resp: Response;
  try {
    resp = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    throw httpError(502, `Mock I/O request failed: ${(err as Error).message}`);
  }
  if (resp.status !== 200) {
    throw httpError(502, `Mock I/O returned HTTP ${resp.status}`);
  }
  let data: any;
  try {
    data = await resp.json();
  } catch {
    throw httpError(502, 'Mock I/O returned invalid JSON');
  }
  if (data?.approved === false || typeof data?.auth_code !== 'string') {
    throw httpError(502, 'Mock I/O did not authorize the order');
  }
  return data.auth_code;
}

export function ordersRouter(db: Db, mockIoUrl: string): Router {
  const router = Router();

  router.post('/', async (req, res) => {
    const base = parseOrderBase((req.body ?? {}) as Record<string, unknown>);
    const order = await db.transaction(async (tx) => {
      const product = await lockProduct(db, tx, base.productId);
      if (product.stock < base.quantity) {
        throw httpError(409, 'Insufficient stock');
      }
      await tx.execute('UPDATE products SET stock = stock - ? WHERE id = ?', [
        base.quantity,
        base.productId,
      ]);
      return insertOrder(db, tx, { ...base, productPriceCents: product.price_cents });
    });
    res.status(201).json(order);
  });

  router.post('/with-io', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const base = parseOrderBase(body);
    const rawDelay = body.delay_ms === undefined ? 25 : parseInteger(body.delay_ms);
    if (rawDelay === null) throw httpError(400, 'Invalid delay_ms');
    const delayMs = Math.min(5000, Math.max(0, rawDelay));

    const order = await db.transaction(async (tx) => {
      const product = await lockProduct(db, tx, base.productId);
      if (product.stock < base.quantity) {
        throw httpError(409, 'Insufficient stock');
      }
      await tx.execute('UPDATE products SET stock = stock - ? WHERE id = ?', [
        base.quantity,
        base.productId,
      ]);

      // Transaction stays open across this external HTTP round-trip.
      const authCode = await authorize(mockIoUrl, delayMs);

      return insertOrder(db, tx, {
        ...base,
        notes: `auth:${authCode}`,
        productPriceCents: product.price_cents,
      });
    });
    res.status(201).json(order);
  });

  return router;
}
