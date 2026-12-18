import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { clampInt } from '../../common/pagination.util';
import { normalizeTimestamp } from '../../config/app-config';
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

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepo: Repository<Order>,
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

    const rows = await this.orderRepo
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
}
