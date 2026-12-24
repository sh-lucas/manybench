import * as crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { formatDbTimestamp, type AppConfig } from '../../config/app-config';
import { APP_CONFIG, DatabaseService } from '../../database/database.service';
import { MediaFile } from '../../database/entities/media-file.entity';

export interface UploadResponse {
  id: number;
  filename: string;
  content_type: string;
  size_bytes: number;
  sha256: string;
}

@Injectable()
export class UploadsService implements OnModuleInit {
  constructor(
    @InjectRepository(MediaFile)
    private readonly mediaRepo: Repository<MediaFile>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly databaseService: DatabaseService,
    @Inject(APP_CONFIG)
    private readonly config: AppConfig,
  ) {}

  async onModuleInit(): Promise<void> {
    await fs.mkdir(this.config.uploadDir, { recursive: true });
  }

  async saveUpload(
    body: unknown,
    rawFilename?: string,
    rawContentType?: string,
  ): Promise<UploadResponse> {
    if (!Buffer.isBuffer(body) || body.length === 0) {
      throw new BadRequestException('Request body must contain non-empty binary data');
    }

    const filename = rawFilename ? path.basename(rawFilename) : 'upload.bin';
    const contentType = rawContentType?.trim() || 'application/octet-stream';
    const sha256 = crypto.createHash('sha256').update(body).digest('hex');

    const storagePath = path.join(this.config.uploadDir, `${crypto.randomUUID()}.bin`);
    await fs.writeFile(storagePath, body);

    const createdAt = formatDbTimestamp(this.config.dbDriver);
    let id: number;
    try {
      if (this.config.dbDriver === 'sqlite') {
        const rows = (await this.databaseService.runSqliteWriteExclusive(() =>
          this.dataSource.query(
            `INSERT INTO media_files (filename, content_type, size_bytes, sha256, storage_path, created_at)
             VALUES (?, ?, ?, ?, ?, ?)
             RETURNING id`,
            [filename, contentType, body.length, sha256, storagePath, createdAt],
          ),
        )) as Array<{ id: number | string }>;
        id = Number(rows[0].id);
      } else if (this.config.dbDriver === 'postgres') {
        const rows = (await this.dataSource.query(
          `INSERT INTO media_files (filename, content_type, size_bytes, sha256, storage_path, created_at)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id`,
          [filename, contentType, body.length, sha256, storagePath, createdAt],
        )) as Array<{ id: number | string }>;
        id = Number(rows[0].id);
      } else {
        const result = (await this.dataSource.query(
          `INSERT INTO media_files (filename, content_type, size_bytes, sha256, storage_path, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [filename, contentType, body.length, sha256, storagePath, createdAt],
        )) as { insertId?: number | string };
        id = Number(result.insertId);
      }
    } catch (err) {
      await fs.unlink(storagePath).catch(() => undefined);
      throw err;
    }

    return {
      id,
      filename,
      content_type: contentType,
      size_bytes: body.length,
      sha256,
    };
  }

  async deleteUpload(id: number): Promise<void> {
    let storagePath: string | undefined;
    if (this.config.dbDriver === 'sqlite') {
      const existing = this.databaseService.sqliteReadGet<{ storage_path: string }>(
        'SELECT storage_path FROM media_files WHERE id = ?',
        [id],
      );
      storagePath = existing?.storage_path;
    } else {
      const existing = await this.mediaRepo.findOneBy({ id });
      storagePath = existing?.storagePath;
    }
    if (!storagePath) {
      throw new NotFoundException(`Upload ${id} not found`);
    }

    try {
      await fs.unlink(storagePath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw err;
      }
    }

    if (this.config.dbDriver === 'sqlite') {
      await this.databaseService.runSqliteWriteExclusive(() => this.mediaRepo.delete({ id }));
    } else {
      await this.mediaRepo.delete({ id });
    }
  }
}
