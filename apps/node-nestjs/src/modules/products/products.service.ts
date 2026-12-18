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
import { APP_CONFIG } from '../../database/database.service';
import { Product } from '../../database/entities/product.entity';
import type { CreateProductDto } from './dto/create-product.dto';
import type { UpdateProductDto } from './dto/update-product.dto';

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
    @Inject(APP_CONFIG)
    private readonly config: AppConfig,
  ) {}

  async findById(id: number): Promise<ProductResponse> {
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
    const entity = this.productRepo.create({
      categoryId: dto.category_id,
      sku: dto.sku,
      name: dto.name,
      description: dto.description,
      priceCents: dto.price_cents,
      stock: dto.stock,
      status: dto.status ?? 'active',
      createdAt: formatDbTimestamp(this.config.dbDriver),
    });
    const saved = await this.productRepo.save(entity);
    return mapEntityToResponse(saved);
  }

  async update(id: number, dto: UpdateProductDto): Promise<ProductResponse> {
    const existing = await this.productRepo.findOneBy({ id });
    if (!existing) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    if (dto.name !== undefined) existing.name = dto.name;
    if (dto.description !== undefined) existing.description = dto.description;
    if (dto.price_cents !== undefined) existing.priceCents = dto.price_cents;
    if (dto.stock !== undefined) existing.stock = dto.stock;
    if (dto.status !== undefined) existing.status = dto.status;

    const saved = await this.productRepo.save(existing);
    return mapEntityToResponse(saved);
  }

  async remove(id: number): Promise<void> {
    const result = await this.productRepo.delete({ id });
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
      rows = await this.dataSource.query(
        'SELECT p.* FROM products_fts f JOIN products p ON p.id = f.rowid WHERE products_fts MATCH ? ORDER BY bm25(products_fts) LIMIT ?',
        [matchQuery, limit],
      );
    } else if (this.config.dbDriver === 'postgres') {
      rows = await this.dataSource.query(
        `SELECT * FROM products
         WHERE to_tsvector('english', name || ' ' || description) @@ plainto_tsquery('english', $1)
         ORDER BY ts_rank(to_tsvector('english', name || ' ' || description), plainto_tsquery('english', $1)) DESC
         LIMIT $2`,
        [query, limit],
      );
    } else {
      rows = await this.dataSource.query(
        'SELECT * FROM products WHERE MATCH(name, description) AGAINST(? IN NATURAL LANGUAGE MODE) LIMIT ?',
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
