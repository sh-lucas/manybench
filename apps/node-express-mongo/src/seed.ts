import type { Collection, Document } from 'mongodb';
import { loadConfig } from './config.js';
import { createDb, type CounterDoc, type MongoDb } from './db.js';

const numCategories = 50;
const numUsers = 5000;
const numProducts = 10000;
const numOrders = 50000;

const baseCategories = [
  'electronics',
  'books',
  'home',
  'sports',
  'clothing',
  'toys',
  'garden',
  'automotive',
  'music',
  'office',
];
const regions = ['us-east', 'us-west', 'eu-west', 'sa-east', 'ap-south'];
const tiers = ['free', 'pro', 'enterprise'];
const adjs = [
  'Quantum',
  'Wireless',
  'Ergonomic',
  'Ceramic',
  'Portable',
  'Bluetooth',
  'Titanium',
  'Mechanical',
  'Ultra',
  'Precision',
  'Waterproof',
  'Modular',
  'Solar',
  'Acoustic',
  'Carbon',
  'Thermal',
  'Compact',
  'Magnetic',
  'Optical',
  'Digital',
];
const nouns = [
  'Keyboard',
  'Headphones',
  'Monitor',
  'Speaker',
  'Backpack',
  'Thermos',
  'Lamp',
  'Router',
  'Camera',
  'Charger',
  'Sensor',
  'Microphone',
  'Stand',
  'Dock',
  'Adapter',
  'Notebook',
  'Scanner',
  'Controller',
  'Projector',
  'Watch',
];
const descFragments = [
  'engineered for daily reliability with aerospace aluminum frame',
  'designed for low latency performance and silent operation',
  'features rapid charging battery and durable braided cable',
  'built for studio audio clarity and crisp dynamic range',
  'weather sealed enclosure suitable for outdoor adventure',
  'compact travel friendly profile with magnetic quick mount',
  'precision calibrated sensor array for accurate telemetry',
  'sustainable recycled materials with modular replacement parts',
];

const baseTime = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));

function addMinutes(base: Date, minutes: number): Date {
  return new Date(base.getTime() + minutes * 60_000);
}

function createRng(seed: number): (maxExclusive: number) => number {
  let state = seed >>> 0;
  return (maxExclusive: number): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return Math.floor(value * maxExclusive);
  };
}

async function insertBatches(
  collection: Collection,
  docs: Document[],
  batchSize: number,
): Promise<void> {
  for (let start = 0; start < docs.length; start += batchSize) {
    const end = Math.min(start + batchSize, docs.length);
    await collection.insertMany(docs.slice(start, end), { ordered: true });
  }
}

function buildCategories(): Document[] {
  const docs: Document[] = [];
  for (let i = 1; i <= numCategories; i++) {
    let slug: string;
    let name: string;
    if (i <= baseCategories.length) {
      slug = baseCategories[i - 1];
      name = slug.slice(0, 1).toUpperCase() + slug.slice(1);
    } else {
      const suffix = String(i).padStart(2, '0');
      slug = `category-${suffix}`;
      name = `Category ${suffix}`;
    }
    docs.push({
      id: i,
      slug,
      name,
      description: `Curated catalog items in ${name}`,
      created_at: new Date(baseTime.getTime() + i * 3_600_000),
    });
  }
  return docs;
}

function buildUsers(rng: (maxExclusive: number) => number): Document[] {
  const docs: Document[] = [];
  for (let i = 1; i <= numUsers; i++) {
    const suffix = String(i).padStart(5, '0');
    docs.push({
      id: i,
      email: `user${suffix}@example.test`,
      name: `User ${suffix}`,
      region: regions[i % regions.length],
      tier: tiers[rng(tiers.length)],
      created_at: addMinutes(baseTime, i),
    });
  }
  return docs;
}

function buildProducts(rng: (maxExclusive: number) => number): Document[] {
  const docs: Document[] = [];
  for (let i = 1; i <= numProducts; i++) {
    const categoryId = ((i - 1) % numCategories) + 1;
    const a1 = adjs[rng(adjs.length)];
    const a2 = adjs[rng(adjs.length)];
    const noun = nouns[rng(nouns.length)];
    const f1 = descFragments[rng(descFragments.length)];
    const f2 = descFragments[rng(descFragments.length)];
    const priceCents = 500 + rng(249500);
    docs.push({
      id: i,
      category_id: categoryId,
      sku: `SKU-${String(i).padStart(6, '0')}`,
      name: `${a1} ${a2} ${noun} ${i}`,
      description: `${a1} ${noun}; ${f1} and ${f2}.`,
      price_cents: priceCents,
      stock: 1_000_000,
      status: 'active',
      created_at: addMinutes(baseTime, i),
    });
  }
  return docs;
}

function buildOrders(rng: (maxExclusive: number) => number): Document[] {
  const docs: Document[] = [];
  for (let i = 1; i <= numOrders; i++) {
    const userId = 1 + rng(numUsers);
    const productId = 1 + rng(numProducts);
    const quantity = 1 + rng(5);
    const totalCents = quantity * (1000 + rng(50000));
    const r = rng(100);
    let status = 'confirmed';
    if (r >= 70 && r < 85) {
      status = 'shipped';
    } else if (r >= 85 && r < 95) {
      status = 'pending';
    } else if (r >= 95) {
      status = 'cancelled';
    }
    docs.push({
      id: i,
      user_id: userId,
      product_id: productId,
      quantity,
      total_cents: totalCents,
      status,
      notes: `seed-order-${i}`,
      created_at: addMinutes(baseTime, rng(365 * 24 * 60)),
    });
  }
  return docs;
}

async function seed(db: MongoDb): Promise<void> {
  const rng = createRng(42);

  for (const name of ['orders', 'media_files', 'products', 'users', 'categories', 'counters']) {
    await db.dropCollection(name);
  }

  const categories = buildCategories();
  const users = buildUsers(rng);
  const products = buildProducts(rng);
  const orders = buildOrders(rng);

  await insertBatches(db.collection('categories'), categories, 50);
  await insertBatches(db.collection('users'), users, 500);
  await insertBatches(db.collection('products'), products, 500);
  await insertBatches(db.collection('orders'), orders, 1000);

  const counters: CounterDoc[] = [
    { _id: 'categories', seq: numCategories },
    { _id: 'users', seq: numUsers },
    { _id: 'products', seq: numProducts },
    { _id: 'orders', seq: numOrders },
    { _id: 'media_files', seq: 0 },
  ];
  await db.collection<CounterDoc>('counters').insertMany(counters);

  await db.ensureIndexes();
}

async function main(): Promise<void> {
  const start = Date.now();
  const config = loadConfig();
  const db = await createDb(config, { ensureIndexes: false });
  try {
    await seed(db);
    const elapsed = ((Date.now() - start) / 1000).toFixed(3);
    console.log(
      `seeded mongodb (${numCategories} categories, ${numUsers} users, ${numProducts} products, ${numOrders} orders) in ${elapsed}s`,
    );
  } finally {
    await db.close();
  }
}

main().catch((err) => {
  console.error('fatal seed error:', err);
  process.exit(1);
});
