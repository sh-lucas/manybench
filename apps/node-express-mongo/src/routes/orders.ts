import { Router } from 'express';
import type { ClientSession, Document } from 'mongodb';
import type { MongoDb } from '../db.js';
import { httpError, parseInteger } from '../http.js';

interface ProductDoc extends Document {
  id: number;
  price_cents: number;
  stock: number;
}

interface OrderDoc extends Document {
  id: number;
  user_id: number;
  product_id: number;
  quantity: number;
  total_cents: number;
  status: string;
  notes: string;
  created_at: Date;
}

interface OrderBase {
  userId: number;
  productId: number;
  quantity: number;
  notes: string;
}

function parseOrderBase(body: Record<string, unknown>): OrderBase {
  const userId = parseInteger(body.user_id);
  const productId = parseInteger(body.product_id);
  const quantity = parseInteger(body.quantity);
  if (userId === null || productId === null || quantity === null || quantity < 1) {
    throw httpError(400, 'user_id, product_id and quantity >= 1 are required');
  }
  const notes = typeof body.notes === 'string' ? body.notes : '';
  return { userId, productId, quantity, notes };
}

async function reserveProductInTx(
  db: MongoDb,
  session: ClientSession,
  productId: number,
  quantity: number,
): Promise<{ price_cents: number }> {
  const products = db.collection<ProductDoc>('products');
  const updated = await products.findOneAndUpdate(
    { id: productId, stock: { $gte: quantity } },
    { $inc: { stock: -quantity } },
    {
      session,
      returnDocument: 'after',
      projection: { _id: 0, price_cents: 1, stock: 1 },
    },
  );
  if (!updated) {
    const exists = await products.findOne(
      { id: productId },
      { session, projection: { _id: 1 } },
    );
    if (!exists) throw httpError(404, 'Product not found');
    throw httpError(409, 'Insufficient stock');
  }
  return updated;
}

async function insertOrderInTx(
  db: MongoDb,
  session: ClientSession,
  id: number,
  base: OrderBase,
  priceCents: number,
  notes = base.notes,
): Promise<OrderDoc> {
  const order: OrderDoc = {
    id,
    user_id: base.userId,
    product_id: base.productId,
    quantity: base.quantity,
    total_cents: priceCents * base.quantity,
    status: 'confirmed',
    notes,
    created_at: new Date(),
  };
  await db.collection<OrderDoc>('orders').insertOne({ ...order }, { session });
  return order;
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

export function ordersRouter(db: MongoDb, mockIoUrl: string): Router {
  const router = Router();

  router.post('/', async (req, res) => {
    const base = parseOrderBase((req.body ?? {}) as Record<string, unknown>);
    const session = db.startSession();
    let order!: OrderDoc;
    let orderId: number | undefined;
    try {
      await session.withTransaction(async () => {
        const product = await reserveProductInTx(db, session, base.productId, base.quantity);
        if (orderId === undefined) {
          orderId = await db.nextId('orders');
        }
        order = await insertOrderInTx(db, session, orderId, base, product.price_cents);
      });
    } finally {
      await session.endSession();
    }
    res.status(201).json(order);
  });

  router.post('/with-io', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const base = parseOrderBase(body);
    const rawDelay = body.delay_ms === undefined ? 25 : parseInteger(body.delay_ms);
    if (rawDelay === null) throw httpError(400, 'Invalid delay_ms');
    const delayMs = Math.min(5000, Math.max(0, rawDelay));

    const session = db.startSession();
    let order!: OrderDoc;
    try {
      // Run an explicit transaction without withTransaction's automatic retry loop so
      // external mock-io HTTP calls are never duplicated on transient write conflicts.
      session.startTransaction();
      try {
        const product = await reserveProductInTx(db, session, base.productId, base.quantity);
        // External HTTP call runs while the MongoDB multi-document ACID transaction is open.
        const authCode = await authorize(mockIoUrl, delayMs);
        const orderId = await db.nextId('orders');
        order = await insertOrderInTx(
          db,
          session,
          orderId,
          base,
          product.price_cents,
          `auth:${authCode}`,
        );
        await session.commitTransaction();
      } catch (err: any) {
        if (session.inTransaction()) {
          await session.abortTransaction().catch(() => {});
        }
        if (err?.hasErrorLabel?.('TransientTransactionError') || err?.code === 112) {
          throw httpError(409, 'Transaction write conflict');
        }
        throw err;
      }
    } finally {
      await session.endSession();
    }
    res.status(201).json(order);
  });

  return router;
}
