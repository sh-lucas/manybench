import { Inject, Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { clampInt } from '../../common/pagination.util';
import { normalizeTimestamp, type AppConfig } from '../../config/app-config';
import { APP_CONFIG, DatabaseService } from '../../database/database.service';
import { Order } from '../../database/entities/order.entity';

export interface OrderReportItem {
  order_id: number;
  quantity: number;
  total_cents: number;
  status: string;
  order_created_at: string;
  user_id: number;
  user_name: string;
  user_region: string;
  product_id: number;
  product_sku: string;
  product_name: string;
  product_price_cents: number;
  category_id: number;
  category_slug: string;
  category_name: string;
}

export interface AnalyticsCategoryItem {
  category_id: number;
  category_slug: string;
  category_name: string;
  order_count: number;
  total_units: number;
  total_revenue_cents: number;
  avg_order_cents: number;
  unique_buyers: number;
}

export interface TopProductItem {
  product_id: number;
  product_sku: string;
  product_name: string;
  category_id: number;
  category_slug: string;
  order_count: number;
  total_units: number;
  total_revenue_cents: number;
  category_rank: number;
  category_share_pct: number;
}

const SQLITE_ORDERS_REPORT_SQL = `SELECT
  o.id AS order_id,
  o.quantity AS quantity,
  o.total_cents AS total_cents,
  o.status AS status,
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
LIMIT ? OFFSET ?`;

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly databaseService: DatabaseService,
    @Inject(APP_CONFIG)
    private readonly config: AppConfig,
  ) {}

  async getOrdersReport(params: {
    region?: string;
    categorySlug?: string;
    status?: string;
    limit?: string;
    offset?: string;
  }): Promise<{
    items: OrderReportItem[];
    count: number;
    limit: number;
    offset: number;
  }> {
    const region = params.region?.trim() || 'us-east';
    const categorySlug = params.categorySlug?.trim() || 'electronics';
    const status = params.status?.trim() || 'confirmed';
    const limit = clampInt(params.limit, 50, 1, 200);
    const offset = clampInt(params.offset, 0, 0, Number.MAX_SAFE_INTEGER);

    const rows: Record<string, unknown>[] =
      this.config.dbDriver === 'sqlite'
        ? this.databaseService.sqliteReadAll(SQLITE_ORDERS_REPORT_SQL, [
            region,
            categorySlug,
            status,
            limit,
            offset,
          ])
        : await this.orderRepo
            .createQueryBuilder('o')
            .innerJoin('o.user', 'u')
            .innerJoin('o.product', 'p')
            .innerJoin('p.category', 'c')
            .select([
              'o.id AS order_id',
              'o.quantity AS quantity',
              'o.total_cents AS total_cents',
              'o.status AS status',
              'o.created_at AS order_created_at',
              'u.id AS user_id',
              'u.name AS user_name',
              'u.region AS user_region',
              'p.id AS product_id',
              'p.sku AS product_sku',
              'p.name AS product_name',
              'p.price_cents AS product_price_cents',
              'c.id AS category_id',
              'c.slug AS category_slug',
              'c.name AS category_name',
            ])
            .where('u.region = :region', { region })
            .andWhere('c.slug = :categorySlug', { categorySlug })
            .andWhere('o.status = :status', { status })
            .orderBy('p.price_cents', 'DESC')
            .addOrderBy('o.created_at', 'DESC')
            .limit(limit)
            .offset(offset)
            .getRawMany<Record<string, unknown>>();

    const items: OrderReportItem[] = rows.map((r) => ({
      order_id: Number(r.order_id),
      quantity: Number(r.quantity),
      total_cents: Number(r.total_cents),
      status: String(r.status ?? ''),
      order_created_at: normalizeTimestamp(r.order_created_at),
      user_id: Number(r.user_id),
      user_name: String(r.user_name ?? ''),
      user_region: String(r.user_region ?? ''),
      product_id: Number(r.product_id),
      product_sku: String(r.product_sku ?? ''),
      product_name: String(r.product_name ?? ''),
      product_price_cents: Number(r.product_price_cents),
      category_id: Number(r.category_id),
      category_slug: String(r.category_slug ?? ''),
      category_name: String(r.category_name ?? ''),
    }));

    return {
      items,
      count: items.length,
      limit,
      offset,
    };
  }

  async getAnalyticsReport(params: {
    region?: string;
    status?: string;
  }): Promise<{
    region: string;
    status: string;
    categories: AnalyticsCategoryItem[];
    count: number;
  }> {
    const region = params.region?.trim() || 'us-east';
    const status = params.status?.trim() || 'confirmed';
    const isPostgres = this.config.dbDriver === 'postgres';
    const intType = this.config.dbDriver === 'mysql' ? 'SIGNED' : 'INTEGER';
    const p1 = isPostgres ? '$1' : '?';
    const p2 = isPostgres ? '$2' : '?';

    const sql = `SELECT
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
      WHERE u.region = ${p1}
        AND o.status = ${p2}
      GROUP BY c.id, c.slug, c.name
      ORDER BY total_revenue_cents DESC, c.id ASC
      LIMIT 10`;

    const rows: Record<string, unknown>[] =
      this.config.dbDriver === 'sqlite'
        ? this.databaseService.sqliteReadAll(sql, [region, status])
        : ((await this.dataSource.query(sql, [region, status])) as Record<string, unknown>[]);

    const categories: AnalyticsCategoryItem[] = rows.map((r) => ({
      category_id: Number(r.category_id),
      category_slug: String(r.category_slug ?? ''),
      category_name: String(r.category_name ?? ''),
      order_count: Number(r.order_count),
      total_units: Number(r.total_units),
      total_revenue_cents: Number(r.total_revenue_cents),
      avg_order_cents: Number(r.avg_order_cents),
      unique_buyers: Number(r.unique_buyers),
    }));

    return {
      region,
      status,
      categories,
      count: categories.length,
    };
  }

  async getTopProducts(params: {
    tier?: string;
    limit?: string;
  }): Promise<{
    tier: string;
    limit: number;
    items: TopProductItem[];
    count: number;
  }> {
    const tier = params.tier?.trim() || 'enterprise';
    const limit = clampInt(params.limit, 20, 1, 100);
    const isPostgres = this.config.dbDriver === 'postgres';
    const p1 = isPostgres ? '$1' : '?';
    const p2 = isPostgres ? '$2' : '?';

    const sql = `WITH product_sales AS (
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
        WHERE u.tier = ${p1}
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
      LIMIT ${p2}`;

    const rows: Record<string, unknown>[] =
      this.config.dbDriver === 'sqlite'
        ? this.databaseService.sqliteReadAll(sql, [tier, limit])
        : ((await this.dataSource.query(sql, [tier, limit])) as Record<string, unknown>[]);

    const items: TopProductItem[] = rows.map((r) => ({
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

    return {
      tier,
      limit,
      items,
      count: items.length,
    };
  }
}
