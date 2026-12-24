import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import express, { Router } from 'express';
import type { Document } from 'mongodb';
import type { MongoDb } from '../db.js';
import { httpError, parseId } from '../http.js';

interface MediaFileDoc extends Document {
  id: number;
  filename: string;
  content_type: string;
  size_bytes: number;
  sha256: string;
  storage_path: string;
  created_at: Date;
}

export function uploadsRouter(db: MongoDb, uploadDir: string): Router {
  mkdirSync(uploadDir, { recursive: true });
  const router = Router();
  const rawBody = express.raw({ type: '*/*', limit: '10mb' });
  const mediaFiles = () => db.collection<MediaFileDoc>('media_files');

  router.post('/', rawBody, async (req, res) => {
    const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const filenameHeader = req.get('X-Filename');
    const filename =
      filenameHeader && filenameHeader.trim() !== '' ? filenameHeader : 'upload.bin';
    const contentTypeHeader = req.get('Content-Type');
    const contentType =
      contentTypeHeader && contentTypeHeader.trim() !== ''
        ? contentTypeHeader.split(';')[0].trim()
        : 'application/octet-stream';

    const sha256 = createHash('sha256').update(body).digest('hex');
    const sizeBytes = body.length;
    const storagePath = join(uploadDir, `${randomUUID()}.bin`);

    await writeFile(storagePath, body);

    const id = await db.nextId('media_files');
    const media: MediaFileDoc = {
      id,
      filename,
      content_type: contentType,
      size_bytes: sizeBytes,
      sha256,
      storage_path: storagePath,
      created_at: new Date(),
    };

    try {
      await mediaFiles().insertOne({ ...media });
    } catch (err) {
      try {
        await unlink(storagePath);
      } catch {
        // Ignore cleanup errors.
      }
      throw err;
    }

    res.status(201).json({
      id,
      filename,
      content_type: contentType,
      size_bytes: sizeBytes,
      sha256,
    });
  });

  router.delete('/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) throw httpError(404, 'Media file not found');

    const row = await mediaFiles().findOne({ id }, { projection: { _id: 0 } });
    if (!row) throw httpError(404, 'Media file not found');

    try {
      await unlink(row.storage_path);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    }

    const result = await mediaFiles().deleteOne({ id });
    if (result.deletedCount === 0) throw httpError(404, 'Media file not found');
    res.status(204).end();
  });

  return router;
}
