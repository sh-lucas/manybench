import { Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Response } from 'express';
import type * as pg from 'pg';
import QueryStream from 'pg-query-stream';
import { DataSource } from 'typeorm';
import { formatCsvRow } from '../../common/csv.util';
import { clampInt } from '../../common/pagination.util';
import type { AppConfig } from '../../config/app-config';
import { APP_CONFIG, DatabaseService } from '../../database/database.service';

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

interface MysqlStreamConnection {
  query: (
    sql: string,
    params: unknown[],
  ) => {
    stream: (opts?: Record<string, unknown>) => AsyncIterable<Record<string, unknown>> & {
      destroy?: () => void;
    };
  };
  release: () => void;
  destroy: () => void;
}

interface MysqlPoolLike {
  getConnection: (cb: (err: Error | null, conn: MysqlStreamConnection) => void) => void;
}

function waitDrainOrClose(res: Response): Promise<boolean> {
  if (res.destroyed || res.writableEnded) {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    const onDrain = () => {
      cleanup();
      resolve(true);
    };
    const onClose = () => {
      cleanup();
      resolve(false);
    };
    const cleanup = () => {
      res.off('drain', onDrain);
      res.off('close', onClose);
      res.off('error', onClose);
    };
    res.once('drain', onDrain);
    res.once('close', onClose);
    res.once('error', onClose);
  });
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
    private readonly databaseService: DatabaseService,
    @Inject(APP_CONFIG)
    private readonly config: AppConfig,
  ) {}

  async streamOrdersCsv(res: Response, limitRaw?: string): Promise<void> {
    const limit = clampInt(limitRaw, 50000, 1, 100000);

    res.status(200);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="orders.csv"');
    res.setHeader('Cache-Control', 'private, no-store');
    res.flushHeaders();

    if (!res.write(CSV_HEADER)) {
      if (!(await waitDrainOrClose(res))) return;
    }

    try {
      if (this.config.dbDriver === 'sqlite') {
        await this.streamSqlite(res, limit);
      } else if (this.config.dbDriver === 'postgres') {
        await this.streamPostgres(res, limit);
      } else {
        await this.streamMysql(res, limit);
      }

      if (!res.destroyed && !res.writableEnded) {
        res.end();
      }
    } catch (err) {
      if (!res.destroyed && !res.writableEnded) {
        res.destroy(err as Error);
      }
    }
  }

  private async streamSqlite(res: Response, limit: number): Promise<void> {
    // Prepare a fresh Statement on the dedicated read-only connection so each export
    // runs on a single consistent snapshot cursor and concurrent exports never collide.
    const stmt = this.databaseService.sqlitePrepareFreshReader(
      `${BASE_EXPORT_SELECT} LIMIT ?`,
    );

    let chunk = '';
    let count = 0;
    for (const rawRow of stmt.iterate(limit)) {
      if (res.destroyed || res.writableEnded) {
        return;
      }
      chunk += rowToCsvLine(rawRow as Record<string, unknown>);
      count += 1;
      if (count >= FLUSH_BATCH_SIZE) {
        if (!res.write(chunk)) {
          const ok = await waitDrainOrClose(res);
          if (!ok) return;
        }
        chunk = '';
        count = 0;
      }
    }
    if (chunk.length > 0 && !res.destroyed && !res.writableEnded) {
      if (!res.write(chunk)) {
        await waitDrainOrClose(res);
      }
    }
  }

  private async streamPostgres(res: Response, limit: number): Promise<void> {
    const pool = (this.dataSource.driver as unknown as { master?: pg.Pool }).master;
    if (!pool) {
      throw new Error('Postgres pool is not initialized');
    }
    const client = await pool.connect();
    const qs = new QueryStream(`${BASE_EXPORT_SELECT} LIMIT $1`, [limit], {
      batchSize: 2000,
    });
    const stream = client.query(qs);
    let completed = false;
    let destroyErr: Error | undefined;
    try {
      let chunk = '';
      let count = 0;

      for await (const rawRow of stream) {
        if (res.destroyed || res.writableEnded) {
          return;
        }
        chunk += rowToCsvLine(rawRow as Record<string, unknown>);
        count += 1;
        if (count >= FLUSH_BATCH_SIZE) {
          if (!res.write(chunk)) {
            const ok = await waitDrainOrClose(res);
            if (!ok) return;
          }
          chunk = '';
          count = 0;
        }
      }
      if (chunk.length > 0 && !res.destroyed && !res.writableEnded) {
        if (!res.write(chunk)) {
          await waitDrainOrClose(res);
        }
      }
      completed = true;
    } catch (err) {
      destroyErr = err instanceof Error ? err : new Error(String(err));
      throw err;
    } finally {
      if (completed) {
        client.release();
      } else {
        stream.destroy();
        client.release(
          destroyErr ?? new Error('Postgres CSV stream aborted before completion'),
        );
      }
    }
  }

  private async streamMysql(res: Response, limit: number): Promise<void> {
    const pool = (this.dataSource.driver as unknown as { pool?: MysqlPoolLike }).pool;
    if (!pool) {
      throw new Error('MySQL pool is not initialized');
    }
    const conn = await new Promise<MysqlStreamConnection>((resolve, reject) => {
      pool.getConnection((err, connection) => {
        if (err) reject(err);
        else resolve(connection);
      });
    });

    const stream = conn
      .query(`${BASE_EXPORT_SELECT} LIMIT ?`, [limit])
      .stream({ highWaterMark: 1000 });
    let completed = false;
    try {
      let chunk = '';
      let count = 0;

      for await (const rawRow of stream) {
        if (res.destroyed || res.writableEnded) {
          return;
        }
        chunk += rowToCsvLine(rawRow);
        count += 1;
        if (count >= FLUSH_BATCH_SIZE) {
          if (!res.write(chunk)) {
            const ok = await waitDrainOrClose(res);
            if (!ok) return;
          }
          chunk = '';
          count = 0;
        }
      }
      if (chunk.length > 0 && !res.destroyed && !res.writableEnded) {
        if (!res.write(chunk)) {
          await waitDrainOrClose(res);
        }
      }
      completed = true;
    } finally {
      if (completed) {
        conn.release();
      } else {
        stream.destroy?.();
        conn.destroy();
      }
    }
  }
}
