import {
  BadGatewayException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type QueryRunner } from 'typeorm';
import { clampInt } from '../../common/pagination.util';
import {
  formatDbTimestamp,
  normalizeTimestamp,
  type AppConfig,
} from '../../config/app-config';
import { APP_CONFIG, DatabaseService } from '../../database/database.service';
import type { CreateOrderDto } from './dto/create-order.dto';
import type { CreateOrderWithIoDto } from './dto/create-order-with-io.dto';

export interface OrderResponse {
  id: number;
  user_id: number;
  product_id: number;
  quantity: number;
  total_cents: number;
  status: string;
  notes: string;
  created_at: string;
}

interface ProductLockRow {
  price_cents: number | string;
  stock: number | string;
}

@Injectable()
export class OrdersService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly databaseService: DatabaseService,
    @Inject(APP_CONFIG)
    private readonly config: AppConfig,
  ) {}

  async createOrder(dto: CreateOrderDto): Promise<OrderResponse> {
    const notes = dto.notes ?? '';
    return this.executeOrderTransaction(dto.user_id, dto.product_id, dto.quantity, async () => notes);
  }

  async createOrderWithIo(dto: CreateOrderWithIoDto): Promise<OrderResponse> {
    const delayMs = clampInt(dto.delay_ms, 25, 0, 5000);
    return this.executeOrderTransaction(dto.user_id, dto.product_id, dto.quantity, async () => {
      const authCode = await this.callMockIo(delayMs);
      return `auth:${authCode}`;
    });
  }

  private async callMockIo(delayMs: number): Promise<string> {
    const sep = this.config.mockIoUrl.includes('?') ? '&' : '?';
    const url = `${this.config.mockIoUrl}${sep}delay_ms=${delayMs}`;

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'GET',
        signal: AbortSignal.timeout(Math.max(5000, delayMs + 5000)),
      });
    } catch (err) {
      throw new BadGatewayException(`Mock I/O request failed: ${(err as Error).message}`);
    }

    if (response.status !== 200) {
      throw new BadGatewayException(`Mock I/O returned HTTP ${response.status}`);
    }

    const bodyText = await response.text();
    let parsed: { approved?: unknown; auth_code?: unknown } | undefined;
    try {
      parsed = JSON.parse(bodyText) as { approved?: unknown; auth_code?: unknown };
    } catch {
      // Non-JSON response fallback
    }
    if (parsed !== undefined) {
      if (parsed?.approved === false) {
        throw new BadGatewayException('Mock I/O did not authorize the order');
      }
      if (typeof parsed?.auth_code === 'string' && parsed.auth_code.length > 0) {
        return parsed.auth_code;
      }
      if (parsed?.auth_code !== undefined) {
        return String(parsed.auth_code);
      }
    }
    return bodyText.trim() || 'ok';
  }

  private async executeOrderTransaction(
    userId: number,
    productId: number,
    quantity: number,
    resolveNotes: () => Promise<string>,
  ): Promise<OrderResponse> {
    if (this.config.dbDriver === 'sqlite') {
      return this.databaseService.runSqliteWriteExclusive(() =>
        this.runSqliteOrderTx(userId, productId, quantity, resolveNotes),
      );
    }
    return this.runServerOrderTx(userId, productId, quantity, resolveNotes);
  }

  private async runSqliteOrderTx(
    userId: number,
    productId: number,
    quantity: number,
    resolveNotes: () => Promise<string>,
  ): Promise<OrderResponse> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.query('BEGIN IMMEDIATE');
    try {
      const rows = (await queryRunner.query(
        'SELECT price_cents, stock FROM products WHERE id = ?',
        [productId],
      )) as ProductLockRow[];
      if (rows.length === 0) {
        throw new NotFoundException(`Product ${productId} not found`);
      }

      const priceCents = Number(rows[0].price_cents);
      const stock = Number(rows[0].stock);
      if (stock < quantity) {
        throw new ConflictException(`Insufficient stock for product ${productId}`);
      }

      await queryRunner.query(
        'UPDATE products SET stock = stock - ? WHERE id = ?',
        [quantity, productId],
      );

      // Hold the SQLite write lock across any external I/O inside resolveNotes().
      const notes = await resolveNotes();
      const totalCents = priceCents * quantity;
      const createdAt = formatDbTimestamp('sqlite');

      const idRows = (await queryRunner.query(
        `INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at)
         VALUES (?, ?, ?, ?, 'confirmed', ?, ?)
         RETURNING id`,
        [userId, productId, quantity, totalCents, notes, createdAt],
      )) as Array<{ id: number | string }>;
      const orderId = Number(idRows[0].id);

      await queryRunner.query('COMMIT');
      return {
        id: orderId,
        user_id: userId,
        product_id: productId,
        quantity,
        total_cents: totalCents,
        status: 'confirmed',
        notes,
        created_at: createdAt,
      };
    } catch (err) {
      await queryRunner.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  private async runServerOrderTx(
    userId: number,
    productId: number,
    quantity: number,
    resolveNotes: () => Promise<string>,
  ): Promise<OrderResponse> {
    const isPostgres = this.config.dbDriver === 'postgres';
    const queryRunner: QueryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const lockSql = isPostgres
        ? 'SELECT price_cents, stock FROM products WHERE id = $1 FOR UPDATE'
        : 'SELECT price_cents, stock FROM products WHERE id = ? FOR UPDATE';
      const rows = (await queryRunner.query(lockSql, [productId])) as ProductLockRow[];
      if (rows.length === 0) {
        throw new NotFoundException(`Product ${productId} not found`);
      }

      const priceCents = Number(rows[0].price_cents);
      const stock = Number(rows[0].stock);
      if (stock < quantity) {
        throw new ConflictException(`Insufficient stock for product ${productId}`);
      }

      const updateSql = isPostgres
        ? 'UPDATE products SET stock = stock - $1 WHERE id = $2'
        : 'UPDATE products SET stock = stock - ? WHERE id = ?';
      await queryRunner.query(updateSql, [quantity, productId]);

      // Perform external I/O while the DB transaction and row lock remain open.
      const notes = await resolveNotes();
      const totalCents = priceCents * quantity;
      const now = new Date();
      const createdAt = formatDbTimestamp(this.config.dbDriver, now);

      let orderId: number;
      let finalCreatedAt = now.toISOString();
      if (isPostgres) {
        const inserted = (await queryRunner.query(
          `INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at)
           VALUES ($1, $2, $3, $4, 'confirmed', $5, $6)
           RETURNING id, created_at`,
          [userId, productId, quantity, totalCents, notes, createdAt],
        )) as Array<{ id: number | string; created_at: unknown }>;
        orderId = Number(inserted[0].id);
        finalCreatedAt = normalizeTimestamp(inserted[0].created_at);
      } else {
        const result = (await queryRunner.query(
          `INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at)
           VALUES (?, ?, ?, ?, 'confirmed', ?, ?)`,
          [userId, productId, quantity, totalCents, notes, createdAt],
        )) as { insertId?: number | string };
        orderId = Number(result.insertId);
      }

      await queryRunner.commitTransaction();
      return {
        id: orderId,
        user_id: userId,
        product_id: productId,
        quantity,
        total_cents: totalCents,
        status: 'confirmed',
        notes,
        created_at: finalCreatedAt,
      };
    } catch (err) {
      await queryRunner.rollbackTransaction().catch(() => undefined);
      throw err;
    } finally {
      await queryRunner.release();
    }
  }
}
