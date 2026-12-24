import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, '..');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForHealth(baseUrl, child) {
  const deadline = Date.now() + 15_000;
  let lastError;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`server exited early with code ${child.exitCode}`);
    }
    try {
      const res = await fetch(`${baseUrl}/health`);
      if (res.ok) return;
      lastError = new Error(`health returned ${res.status}`);
    } catch (err) {
      lastError = err;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw lastError ?? new Error('server did not become healthy');
}

test('manybench node-express API (sqlite)', async (t) => {
  const workDir = mkdtempSync(path.join(tmpdir(), 'manybench-node-express-'));
  const dbPath = path.join(workDir, 'test.db');
  const uploadDir = path.join(workDir, 'uploads');
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;

  let mockIoStatus = 200;
  const mockIo = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const delayMs = Number.parseInt(url.searchParams.get('delay_ms') ?? '25', 10);
    setTimeout(() => {
      if (mockIoStatus !== 200) {
        res.writeHead(mockIoStatus, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'mock io failure' }));
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ approved: true, auth_code: 'AUTH-00000001' }));
    }, Number.isFinite(delayMs) ? delayMs : 25);
  });
  await new Promise((resolve) => mockIo.listen(0, '127.0.0.1', resolve));
  const mockPort = mockIo.address().port;

  const child = spawn(process.execPath, ['dist/index.js'], {
    cwd: appDir,
    env: {
      ...process.env,
      PORT: String(port),
      DB_DRIVER: 'sqlite',
      DATABASE_URL: `sqlite://${dbPath}`,
      UPLOAD_DIR: uploadDir,
      MOCK_IO_URL: `http://127.0.0.1:${mockPort}/authorize`,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLogs = '';
  child.stdout.on('data', (d) => (serverLogs += d.toString()));
  child.stderr.on('data', (d) => (serverLogs += d.toString()));

  t.after(async () => {
    child.kill('SIGTERM');
    await Promise.race([
      new Promise((resolve) => child.once('exit', resolve)),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
    if (child.exitCode === null) child.kill('SIGKILL');
    await new Promise((resolve) => mockIo.close(resolve));
    rmSync(workDir, { recursive: true, force: true });
  });

  try {
    await waitForHealth(baseUrl, child);
  } catch (err) {
    throw new Error(`${err.message}\nserver logs:\n${serverLogs}`);
  }

  // Seed prerequisite category + user rows directly (the seeder owns bulk data).
  const seed = new Database(dbPath);
  seed.pragma('busy_timeout = 5000');
  seed
    .prepare(
      'INSERT INTO categories (slug, name, description, created_at) VALUES (?, ?, ?, ?)',
    )
    .run('electronics', 'Electronics', 'Electronic goods', new Date().toISOString());
  seed
    .prepare(
      'INSERT INTO users (email, name, region, tier, created_at) VALUES (?, ?, ?, ?, ?)',
    )
    .run('test@example.com', 'Test User', 'us-east', 'pro', new Date().toISOString());
  seed.close();

  const jsonReq = async (method, urlPath, body) => {
    const res = await fetch(baseUrl + urlPath, {
      method,
      headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        // leave null
      }
    }
    return { res, json, text };
  };

  await t.test('GET /health', async () => {
    const { res, json } = await jsonReq('GET', '/health');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('etag'), null);
    assert.deepEqual(json, { status: 'ok', stack: 'node-express', db: 'sqlite' });
  });

  let productId;
  await t.test('products CRUD + pagination', async () => {
    const created = await jsonReq('POST', '/api/products', {
      category_id: 1,
      sku: 'SKU-TEST-1',
      name: 'Quantum Mechanical Keyboard',
      description: 'Wireless bluetooth mechanical keyboard for testing',
      price_cents: 2500,
      stock: 100,
      status: 'active',
    });
    assert.equal(created.res.status, 201, created.text);
    assert.equal(created.json.id, 1);
    assert.equal(created.json.price_cents, 2500);
    assert.equal(created.json.stock, 100);
    productId = created.json.id;

    const got = await jsonReq('GET', `/api/products/${productId}`);
    assert.equal(got.res.status, 200);
    assert.equal(got.json.sku, 'SKU-TEST-1');

    const missing = await jsonReq('GET', '/api/products/99999');
    assert.equal(missing.res.status, 404);

    const list = await jsonReq('GET', '/api/products?limit=5&offset=0');
    assert.equal(list.res.status, 200);
    assert.equal(list.json.limit, 5);
    assert.equal(list.json.offset, 0);
    assert.equal(list.json.items.length, 1);

    const updated = await jsonReq('PUT', `/api/products/${productId}`, {
      name: 'Quantum Mechanical Keyboard v2',
      description: 'Updated waterproof bluetooth keyboard description',
      price_cents: 3000,
      stock: 80,
      status: 'active',
    });
    assert.equal(updated.res.status, 200, updated.text);
    assert.equal(updated.json.name, 'Quantum Mechanical Keyboard v2');
    assert.equal(updated.json.price_cents, 3000);
    assert.equal(updated.json.stock, 80);

    const temp = await jsonReq('POST', '/api/products', {
      category_id: 1,
      sku: 'SKU-TEMP-DELETE',
      name: 'Temporary Product',
      description: 'Will be deleted',
      price_cents: 100,
      stock: 1,
      status: 'active',
    });
    assert.equal(temp.res.status, 201);
    const del = await jsonReq('DELETE', `/api/products/${temp.json.id}`);
    assert.equal(del.res.status, 204);
    assert.equal(del.text, '');
    const gone = await jsonReq('GET', `/api/products/${temp.json.id}`);
    assert.equal(gone.res.status, 404);
    const negPrice = await jsonReq('POST', '/api/products', {
      category_id: 1,
      sku: 'SKU-NEG-PRICE',
      name: 'Negative Price',
      description: 'Should fail validation',
      price_cents: -100,
      stock: 10,
      status: 'active',
    });
    assert.equal(negPrice.res.status, 400);

    const negPricePut = await jsonReq('PUT', `/api/products/${productId}`, {
      name: 'Quantum Mechanical Keyboard v2',
      description: 'Negative price update',
      price_cents: -1,
      stock: 80,
      status: 'active',
    });
    assert.equal(negPricePut.res.status, 400);

    const delMissing = await jsonReq('DELETE', '/api/products/99999');
    assert.equal(delMissing.res.status, 404);
  });

  await t.test('products full-text search', async () => {
    const result = await jsonReq(
      'GET',
      '/api/products/search?q=quantum%20keyboard&limit=10',
    );
    assert.equal(result.res.status, 200, result.text);
    assert.equal(result.json.query, 'quantum keyboard');
    assert.ok(result.json.count >= 1);
    assert.ok(result.json.items.some((p) => p.id === productId));

    const punctuation = await jsonReq(
      'GET',
      '/api/products/search?q=' + encodeURIComponent('quantum "keyboard"!'),
    );
    assert.equal(punctuation.res.status, 200, punctuation.text);

    const empty = await jsonReq('GET', '/api/products/search?q=');
    assert.equal(empty.res.status, 400);
  });

  let orderId;
  await t.test('POST /api/orders transactional decrement', async () => {
    const before = await jsonReq('GET', `/api/products/${productId}`);
    const result = await jsonReq('POST', '/api/orders', {
      user_id: 1,
      product_id: productId,
      quantity: 2,
      notes: 'bench-test',
    });
    assert.equal(result.res.status, 201, result.text);
    assert.equal(result.json.status, 'confirmed');
    assert.equal(result.json.quantity, 2);
    assert.equal(result.json.total_cents, before.json.price_cents * 2);
    assert.equal(result.json.notes, 'bench-test');
    orderId = result.json.id;

    const after = await jsonReq('GET', `/api/products/${productId}`);
    assert.equal(after.json.stock, before.json.stock - 2);

    const conflict = await jsonReq('POST', '/api/orders', {
      user_id: 1,
      product_id: productId,
      quantity: 999999,
      notes: 'too much',
    });
    assert.equal(conflict.res.status, 409);

    const missingProduct = await jsonReq('POST', '/api/orders', {
      user_id: 1,
      product_id: 99999,
      quantity: 1,
      notes: 'missing',
    });
    assert.equal(missingProduct.res.status, 404);
  });

  await t.test('GET /api/reports/orders 4-table join', async () => {
    const result = await jsonReq(
      'GET',
      '/api/reports/orders?region=us-east&category_slug=electronics&status=confirmed&limit=50&offset=0',
    );
    assert.equal(result.res.status, 200, result.text);
    assert.equal(result.json.limit, 50);
    assert.equal(result.json.offset, 0);
    assert.equal(result.json.count, result.json.items.length);
    assert.ok(result.json.items.length >= 1);
    for (const item of result.json.items) {
      assert.equal(item.user_region, 'us-east');
      assert.equal(item.category_slug, 'electronics');
      assert.equal(item.status, 'confirmed');
      assert.equal(item.user_id, 1);
      assert.equal(item.order_id, orderId);
    }
  });

  await t.test('GET /api/exports/orders.csv streaming', async () => {
    const res = await fetch(`${baseUrl}/api/exports/orders.csv?limit=100`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /text\/csv/);
    assert.match(
      res.headers.get('content-disposition') ?? '',
      /attachment; filename="orders\.csv"/,
    );
    const text = await res.text();
    const lines = text.trimEnd().split('\n');
    assert.equal(
      lines[0],
      'order_id,user_email,user_region,category_slug,product_sku,product_name,quantity,total_cents,status,created_at',
    );
    assert.equal(lines.length, 2);
    assert.match(lines[1], /^1,test@example\.com,us-east,electronics,SKU-TEST-1,/);
  });

  await t.test('POST/DELETE /api/uploads', async () => {
    const payload = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47]),
      Buffer.alloc(32 * 1024, 7),
    ]);
    const sha = createHash('sha256').update(payload).digest('hex');

    const res = await fetch(`${baseUrl}/api/uploads`, {
      method: 'POST',
      headers: {
        'content-type': 'image/png',
        'x-filename': 'verify.png',
      },
      body: payload,
    });
    const body = await res.json();
    assert.equal(res.status, 201);
    assert.ok(body.id > 0);
    assert.equal(body.filename, 'verify.png');
    assert.equal(body.content_type, 'image/png');
    assert.equal(body.size_bytes, payload.length);
    assert.equal(body.sha256, sha);
    assert.equal(existsSync(uploadDir), true);
    assert.equal(readdirSync(uploadDir).length, 1);

    const del = await fetch(`${baseUrl}/api/uploads/${body.id}`, { method: 'DELETE' });
    assert.equal(del.status, 204);
    assert.equal(readdirSync(uploadDir).length, 0);

    const delAgain = await fetch(`${baseUrl}/api/uploads/${body.id}`, {
      method: 'DELETE',
    });
    assert.equal(delAgain.status, 404);
  });

  await t.test('POST /api/orders/with-io holds transaction open during I/O', async () => {
    const before = await jsonReq('GET', `/api/products/${productId}`);
    const started = Date.now();
    const result = await jsonReq('POST', '/api/orders/with-io', {
      user_id: 1,
      product_id: productId,
      quantity: 1,
      delay_ms: 60,
    });
    const elapsed = Date.now() - started;
    assert.equal(result.res.status, 201, result.text);
    assert.ok(elapsed >= 45, `expected I/O delay, elapsed=${elapsed}ms`);
    assert.equal(result.json.notes, 'auth:AUTH-00000001');
    assert.equal(result.json.total_cents, before.json.price_cents);
    assert.equal(result.json.status, 'confirmed');

    const after = await jsonReq('GET', `/api/products/${productId}`);
    assert.equal(after.json.stock, before.json.stock - 1);
  });

  await t.test('concurrent SQLite write transactions serialize cleanly', async () => {
    const before = await jsonReq('GET', `/api/products/${productId}`);
    const withIo = Array.from({ length: 3 }, () =>
      jsonReq('POST', '/api/orders/with-io', {
        user_id: 1,
        product_id: productId,
        quantity: 1,
        delay_ms: 10,
      }),
    );
    const normal = Array.from({ length: 3 }, () =>
      jsonReq('POST', '/api/orders', {
        user_id: 1,
        product_id: productId,
        quantity: 1,
        notes: 'concurrent',
      }),
    );
    const results = await Promise.all([...withIo, ...normal]);
    for (const result of results) {
      assert.equal(result.res.status, 201, result.text);
    }
    const after = await jsonReq('GET', `/api/products/${productId}`);
    assert.equal(after.json.stock, before.json.stock - 6);
  });

  await t.test('GET /api/reports/analytics aggregates by category', async () => {
    const result = await jsonReq(
      'GET',
      '/api/reports/analytics?region=us-east&status=confirmed',
    );
    assert.equal(result.res.status, 200, result.text);
    assert.equal(result.json.region, 'us-east');
    assert.equal(result.json.status, 'confirmed');
    assert.equal(result.json.count, result.json.categories.length);
    assert.equal(result.json.categories.length, 1);
    const cat = result.json.categories[0];
    assert.equal(cat.category_id, 1);
    assert.equal(cat.category_slug, 'electronics');
    assert.equal(cat.category_name, 'Electronics');
    assert.ok(cat.order_count >= 8);
    assert.ok(cat.total_units >= 9);
    assert.equal(cat.total_revenue_cents, cat.total_units * 3000);
    assert.equal(cat.unique_buyers, 1);
    assert.ok(Number.isInteger(cat.avg_order_cents));
  });

  await t.test('GET /api/reports/top-products ranks products with window functions', async () => {
    const result = await jsonReq('GET', '/api/reports/top-products?tier=pro&limit=20');
    assert.equal(result.res.status, 200, result.text);
    assert.equal(result.json.tier, 'pro');
    assert.equal(result.json.limit, 20);
    assert.equal(result.json.count, result.json.items.length);
    assert.equal(result.json.items.length, 1);
    const item = result.json.items[0];
    assert.equal(item.product_id, productId);
    assert.equal(item.product_sku, 'SKU-TEST-1');
    assert.equal(item.category_id, 1);
    assert.equal(item.category_slug, 'electronics');
    assert.equal(item.category_rank, 1);
    assert.equal(item.category_share_pct, 100);
    assert.ok(item.order_count >= 8);
  });

  await t.test('POST /api/uploads rejects payloads > 10MB with 413', async () => {
    const oversized = Buffer.alloc(10 * 1024 * 1024 + 1024, 1);
    const res = await fetch(`${baseUrl}/api/uploads`, {
      method: 'POST',
      headers: {
        'content-type': 'application/octet-stream',
        'x-filename': 'too-big.bin',
      },
      body: oversized,
    });
    assert.equal(res.status, 413);
    assert.equal(readdirSync(uploadDir).length, 0);
  });

  await t.test('POST /api/orders/with-io rolls back when mock-io returns HTTP 500', async () => {
    const beforeProduct = await jsonReq('GET', `/api/products/${productId}`);
    const beforeCsv = await fetch(`${baseUrl}/api/exports/orders.csv?limit=100`).then((r) =>
      r.text(),
    );
    const beforeOrderLines = beforeCsv.trimEnd().split('\n').length;

    mockIoStatus = 500;
    try {
      const failed = await jsonReq('POST', '/api/orders/with-io', {
        user_id: 1,
        product_id: productId,
        quantity: 3,
        delay_ms: 10,
      });
      assert.equal(failed.res.status, 502, failed.text);
    } finally {
      mockIoStatus = 200;
    }

    const afterProduct = await jsonReq('GET', `/api/products/${productId}`);
    assert.equal(afterProduct.json.stock, beforeProduct.json.stock);

    const afterCsv = await fetch(`${baseUrl}/api/exports/orders.csv?limit=100`).then((r) =>
      r.text(),
    );
    const afterOrderLines = afterCsv.trimEnd().split('\n').length;
    assert.equal(afterOrderLines, beforeOrderLines);
  });
});
