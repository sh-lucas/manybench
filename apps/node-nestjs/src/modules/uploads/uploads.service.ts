import * as crypto from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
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
export class UploadsService {
  constructor(
    @InjectRepository(MediaFile)
    private readonly mediaRepo: Repository<MediaFile>,
    private readonly databaseService: DatabaseService,
    @Inject(APP_CONFIG)
    private readonly config: AppConfig,
  ) {}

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

    await fs.mkdir(this.config.uploadDir, { recursive: true });
    const storagePath = path.join(this.config.uploadDir, `${crypto.randomUUID()}.bin`);
    await fs.writeFile(storagePath, body);

    const entity = this.mediaRepo.create({
      filename,
      contentType,
      sizeBytes: body.length,
      sha256,
      storagePath,
      createdAt: formatDbTimestamp(this.config.dbDriver),
    });
    const saved =
      this.config.dbDriver === 'sqlite'
        ? await this.databaseService.runSqliteWriteExclusive(() => this.mediaRepo.save(entity))
        : await this.mediaRepo.save(entity);

    return {
      id: Number(saved.id),
      filename: saved.filename,
      content_type: saved.contentType,
      size_bytes: Number(saved.sizeBytes),
      sha256: saved.sha256,
    };
  }

  async deleteUpload(id: number): Promise<void> {
    const existing = await this.mediaRepo.findOneBy({ id });
    if (!existing) {
      throw new NotFoundException(`Upload ${id} not found`);
    }

    try {
      await fs.unlink(existing.storagePath);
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
