import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { clampInt } from '../../common/pagination.util';
import {
  formatDbTimestamp,
  normalizeTimestamp,
  type AppConfig,
} from '../../config/app-config';
import { APP_CONFIG, DatabaseService } from '../../database/database.service';
import { Product } from '../../database/entities/product.entity';
import type { CreateProductDto } from './dto/create-product.dto';
import type { UpdateProductDto } from './dto/update-product.dto';

const PRODUCT_COLUMNS = 'id, category_id, sku, name, description, price_cents, stock, status, created_at';
const PRODUCT_COLUMNS_P =
  'p.id, p.category_id, p.sku, p.name, p.description, p.price_cents, p.stock, p.status, p.created_at';

export interface ProductResponse {
  id: number;
  category_id: number;
  sku: string;
  name: string;
  description: string;
  price_cents: number;
  stock: number;
  status: string;
  created_at: string;
}

function mapEntityToResponse(entity: Product): ProductResponse {
  return {
    id: Number(entity.id),
    category_id: Number(entity.categoryId),
    sku: entity.sku,
    name: entity.name,
    description: entity.description,
    price_cents: Number(entity.priceCents),
    stock: Number(entity.stock),
    status: entity.status,
    created_at: normalizeTimestamp(entity.createdAt),
  };
}

function mapRowToResponse(row: Record<string, unknown>): ProductResponse {
  return {
    id: Number(row.id),
    category_id: Number(row.category_id),
    sku: String(row.sku ?? ''),
    name: String(row.name ?? ''),
    description: String(row.description ?? ''),
    price_cents: Number(row.price_cents),
    stock: Number(row.stock),
    status: String(row.status ?? 'active'),
    created_at: normalizeTimestamp(row.created_at),
  };
}

function sanitizeFts5Query(raw: string): string {
  const tokens = raw
    .trim()
    .split(/\s+/)
    .map((token) => token.replace(/"/g, '""'))
    .filter((token) => token.length > 0);
  if (tokens.length === 0) {
    return '';
  }
  return tokens.map((token) => `"${token}"`).join(' ');
}

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly databaseService: DatabaseService,
    @Inject(APP_CONFIG)
    private readonly config: AppConfig,
  ) {}

  async findById(id: number): Promise<ProductResponse> {
    if (this.config.dbDriver === 'sqlite') {
      const row = this.databaseService.sqliteReadGet(
        `SELECT ${PRODUCT_COLUMNS} FROM products WHERE id = ?`,
        [id],
      );
      if (!row) {
        throw new NotFoundException(`Product ${id} not found`);
      }
      return mapRowToResponse(row);
    }
    const product = await this.productRepo.findOneBy({ id });
    if (!product) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    return mapEntityToResponse(product);
  }

  async list(
    limitRaw: string | undefined,
    offsetRaw: string | undefined,
  ): Promise<{ items: ProductResponse[]; limit: number; offset: number }> {
    const limit = clampInt(limitRaw, 20, 1, 100);
    const offset = clampInt(offsetRaw, 0, 0, Number.MAX_SAFE_INTEGER);
    if (this.config.dbDriver === 'sqlite') {
      const rows = this.databaseService.sqliteReadAll(
        `SELECT ${PRODUCT_COLUMNS} FROM products ORDER BY id ASC LIMIT ? OFFSET ?`,
        [limit, offset],
      );
      return {
        items: rows.map(mapRowToResponse),
        limit,
        offset,
      };
    }
    const products = await this.productRepo.find({
      order: { id: 'ASC' },
      take: limit,
      skip: offset,
    });
    return {
      items: products.map(mapEntityToResponse),
      limit,
      offset,
    };
  }

  async create(dto: CreateProductDto): Promise<ProductResponse> {
    const status = dto.status ?? 'active';
    const now = new Date();
    const isoCreatedAt = now.toISOString();
    const dbCreatedAt = formatDbTimestamp(this.config.dbDriver, now);

    if (this.config.dbDriver === 'sqlite') {
      const rows = (await this.databaseService.runSqliteWriteExclusive(() =>
        this.dataSource.query(
          `INSERT INTO products (category_id, sku, name, description, price_cents, stock, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           RETURNING id`,
          [
            dto.category_id,
            dto.sku,
            dto.name,
            dto.description,
            dto.price_cents,
            dto.stock,
            status,
            dbCreatedAt,
          ],
        ),
      )) as Array<{ id: number | string }>;
      return {
        id: Number(rows[0].id),
        category_id: dto.category_id,
        sku: dto.sku,
        name: dto.name,
        description: dto.description,
        price_cents: dto.price_cents,
        stock: dto.stock,
        status,
        created_at: isoCreatedAt,
      };
    }

    if (this.config.dbDriver === 'postgres') {
      const rows = (await this.dataSource.query(
        `INSERT INTO products (category_id, sku, name, description, price_cents, stock, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, created_at`,
        [
          dto.category_id,
          dto.sku,
          dto.name,
          dto.description,
          dto.price_cents,
          dto.stock,
          status,
          dbCreatedAt,
        ],
      )) as Array<{ id: number | string; created_at: unknown }>;
      return {
        id: Number(rows[0].id),
        category_id: dto.category_id,
        sku: dto.sku,
        name: dto.name,
        description: dto.description,
        price_cents: dto.price_cents,
        stock: dto.stock,
        status,
        created_at: normalizeTimestamp(rows[0].created_at),
      };
    }

    const result = (await this.dataSource.query(
      `INSERT INTO products (category_id, sku, name, description, price_cents, stock, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        dto.category_id,
        dto.sku,
        dto.name,
        dto.description,
        dto.price_cents,
        dto.stock,
        status,
        dbCreatedAt,
      ],
    )) as { insertId?: number | string };
    return {
      id: Number(result.insertId),
      category_id: dto.category_id,
      sku: dto.sku,
      name: dto.name,
      description: dto.description,
      price_cents: dto.price_cents,
      stock: dto.stock,
      status,
      created_at: isoCreatedAt,
    };
  }

  async update(id: number, dto: UpdateProductDto): Promise<ProductResponse> {
    const isPostgres = this.config.dbDriver === 'postgres';
    const setClauses: string[] = [];
    const params: unknown[] = [];

    const addField = (column: string, value: unknown): void => {
      if (value !== undefined) {
        params.push(value);
        setClauses.push(`${column} = ${isPostgres ? `$${params.length}` : '?'}`);
      }
    };

    addField('name', dto.name);
    addField('description', dto.description);
    addField('price_cents', dto.price_cents);
    addField('stock', dto.stock);
    addField('status', dto.status);

    if (setClauses.length === 0) {
      if (this.config.dbDriver === 'sqlite') {
        const row = this.databaseService.sqliteReadGet(
          `SELECT ${PRODUCT_COLUMNS} FROM products WHERE id = ?`,
          [id],
        );
        if (!row) {
          throw new NotFoundException(`Product ${id} not found`);
        }
        return mapRowToResponse(row);
      }
      const placeholder = isPostgres ? '$1' : '?';
      const rows = (await this.dataSource.query(
        `SELECT ${PRODUCT_COLUMNS} FROM products WHERE id = ${placeholder}`,
        [id],
      )) as Record<string, unknown>[];
      if (rows.length === 0) {
        throw new NotFoundException(`Product ${id} not found`);
      }
      return mapRowToResponse(rows[0]);
    }

    params.push(id);
    const idPlaceholder = isPostgres ? `$${params.length}` : '?';

    let rows: Record<string, unknown>[];
    if (this.config.dbDriver === 'mysql') {
      await this.dataSource.query(
        `UPDATE products SET ${setClauses.join(', ')} WHERE id = ?`,
        params,
      );
      rows = (await this.dataSource.query(
        `SELECT ${PRODUCT_COLUMNS} FROM products WHERE id = ?`,
        [id],
      )) as Record<string, unknown>[];
    } else if (this.config.dbDriver === 'sqlite') {
      const sql = `UPDATE products SET ${setClauses.join(', ')} WHERE id = ? RETURNING ${PRODUCT_COLUMNS}`;
      rows = (await this.databaseService.runSqliteWriteExclusive(() =>
        this.dataSource.query(sql, params),
      )) as Record<string, unknown>[];
    } else {
      const [pgRows] = (await this.dataSource.query(
        `UPDATE products SET ${setClauses.join(', ')} WHERE id = ${idPlaceholder} RETURNING ${PRODUCT_COLUMNS}`,
        params,
      )) as [Record<string, unknown>[], number];
      rows = pgRows;
    }

    if (rows.length === 0) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    return mapRowToResponse(rows[0]);
  }

  async remove(id: number): Promise<void> {
    const result =
      this.config.dbDriver === 'sqlite'
        ? await this.databaseService.runSqliteWriteExclusive(() =>
            this.productRepo.delete({ id }),
          )
        : await this.productRepo.delete({ id });
    if (!result.affected) {
      throw new NotFoundException(`Product ${id} not found`);
    }
  }

  async search(
    q: string | undefined,
    limitRaw: string | undefined,
  ): Promise<{ items: ProductResponse[]; query: string; count: number }> {
    const query = (q ?? '').trim();
    if (query.length === 0) {
      throw new BadRequestException('Query parameter "q" is required');
    }
    const limit = clampInt(limitRaw, 20, 1, 100);

    let rows: Record<string, unknown>[];
    if (this.config.dbDriver === 'sqlite') {
      const matchQuery = sanitizeFts5Query(query);
      if (matchQuery.length === 0) {
        return { items: [], query, count: 0 };
      }
      rows = this.databaseService.sqliteReadAll(
        `SELECT ${PRODUCT_COLUMNS_P} FROM products_fts f JOIN products p ON p.id = f.rowid WHERE products_fts MATCH ? ORDER BY bm25(products_fts) LIMIT ?`,
        [matchQuery, limit],
      );
    } else if (this.config.dbDriver === 'postgres') {
      rows = await this.dataSource.query(
        `SELECT ${PRODUCT_COLUMNS}
         FROM products, plainto_tsquery('english', $1) AS q
         WHERE search_tsv @@ q
         ORDER BY ts_rank(search_tsv, q) DESC
         LIMIT $2`,
        [query, limit],
      );
    } else {
      rows = await this.dataSource.query(
        `SELECT ${PRODUCT_COLUMNS} FROM products WHERE MATCH(name, description) AGAINST(? IN NATURAL LANGUAGE MODE) LIMIT ?`,
        [query, limit],
      );
    }

    const items = rows.map(mapRowToResponse);
    return {
      items,
      query,
      count: items.length,
    };
  }
}
