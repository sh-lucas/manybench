import { once } from 'node:events';
import { Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Response } from 'express';
import { DataSource } from 'typeorm';
import { formatCsvRow } from '../../common/csv.util';
import { clampInt } from '../../common/pagination.util';
import type { AppConfig } from '../../config/app-config';
import { APP_CONFIG } from '../../database/database.service';
import { getSqliteNativeConnection } from '../../database/schema-loader';

const CSV_HEADER =
  'order_id,user_email,user_region,category_slug,product_sku,product_name,quantity,total_cents,status,created_at\n';

const BASE_EXPORT_SELECT = `
  SELECT
    o.id AS order_id,
    u.email AS user_email,
    u.region AS user_region,
    c.slug AS category_slug,
    p.sku AS product_sku,
    p.name AS product_name,
    o.quantity AS quantity,
    o.total_cents AS total_cents,
    o.status AS status,
    o.created_at AS created_at
  FROM orders o
  INNER JOIN users u ON o.user_id = u.id
  INNER JOIN products p ON o.product_id = p.id
  INNER JOIN categories c ON p.category_id = c.id
  ORDER BY o.id ASC
`;

const FLUSH_BATCH_SIZE = 256;

interface SqliteStatement {
  iterate: (...params: unknown[]) => IterableIterator<Record<string, unknown>>;
}

interface SqlitePreparable {
  prepare: (sql: string) => SqliteStatement;
}

function rowToCsvLine(row: Record<string, unknown>): string {
  return formatCsvRow([
    row.order_id,
    row.user_email,
    row.user_region,
    row.category_slug,
    row.product_sku,
    row.product_name,
    row.quantity,
    row.total_cents,
    row.status,
    row.created_at,
  ]);
}

@Injectable()
export class ExportsService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @Inject(APP_CONFIG)
    private readonly config: AppConfig,
  ) {}

  async streamOrdersCsv(res: Response, limitRaw?: string): Promise<void> {
    const limit = clampInt(limitRaw, 50000, 1, 100000);

    res.status(200);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="orders.csv"');
    res.write(CSV_HEADER);

    if (this.config.dbDriver === 'sqlite') {
      await this.streamSqlite(res, limit);
    } else {
      await this.streamServerDb(res, limit);
    }

    res.end();
  }

  private async streamSqlite(res: Response, limit: number): Promise<void> {
    const db = getSqliteNativeConnection(this.dataSource) as unknown as SqlitePreparable;
    const stmt = db.prepare(`${BASE_EXPORT_SELECT} LIMIT ?`);
    let chunk = '';
    let count = 0;

    for (const row of stmt.iterate(limit)) {
      if (res.destroyed) return;
      chunk += rowToCsvLine(row);
      count += 1;
      if (count >= FLUSH_BATCH_SIZE) {
        if (!res.write(chunk)) {
          await once(res, 'drain');
        }
        chunk = '';
        count = 0;
      }
    }
    if (chunk.length > 0 && !res.destroyed) {
      if (!res.write(chunk)) {
        await once(res, 'drain');
      }
    }
  }

  private async streamServerDb(res: Response, limit: number): Promise<void> {
    const sql =
      this.config.dbDriver === 'postgres'
        ? `${BASE_EXPORT_SELECT} LIMIT $1`
        : `${BASE_EXPORT_SELECT} LIMIT ?`;

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    try {
      const stream = await queryRunner.stream(sql, [limit]);
      let chunk = '';
      let count = 0;

      for await (const rawRow of stream) {
        if (res.destroyed) {
          stream.destroy();
          return;
        }
        chunk += rowToCsvLine(rawRow as Record<string, unknown>);
        count += 1;
        if (count >= FLUSH_BATCH_SIZE) {
          if (!res.write(chunk)) {
            await once(res, 'drain');
          }
          chunk = '';
          count = 0;
        }
      }
      if (chunk.length > 0 && !res.destroyed) {
        if (!res.write(chunk)) {
          await once(res, 'drain');
        }
      }
    } finally {
      await queryRunner.release();
    }
  }
}
