import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import express, { Router } from 'express';
import type { Db } from '../db.js';
import { httpError, nowIso, parseId } from '../http.js';

interface MediaRow {
  id: number;
  filename: string;
  content_type: string;
  size_bytes: number;
  sha256: string;
  storage_path: string;
  created_at: string;
}

export function uploadsRouter(db: Db, uploadDir: string): Router {
  mkdirSync(uploadDir, { recursive: true });
  const router = Router();
  const rawBody = express.raw({ type: '*/*', limit: '10mb' });

  router.post('/', rawBody, async (req, res) => {
    const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const filenameHeader = req.get('X-Filename');
    const filename = filenameHeader && filenameHeader.trim() !== '' ? filenameHeader : 'upload.bin';
    const contentTypeHeader = req.get('Content-Type');
    const contentType =
      contentTypeHeader && contentTypeHeader.trim() !== ''
        ? contentTypeHeader.split(';')[0].trim()
        : 'application/octet-stream';

    const sha256 = createHash('sha256').update(body).digest('hex');
    const sizeBytes = body.length;
    const storagePath = join(uploadDir, `${randomUUID()}.bin`);

    await writeFile(storagePath, body);

    let id: number;
    try {
      if (db.driver === 'sqlite') {
        id = await db.insert(
          'INSERT INTO media_files (filename, content_type, size_bytes, sha256, storage_path, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          [filename, contentType, sizeBytes, sha256, storagePath, nowIso()],
        );
      } else {
        id = await db.insert(
          'INSERT INTO media_files (filename, content_type, size_bytes, sha256, storage_path) VALUES (?, ?, ?, ?, ?)',
          [filename, contentType, sizeBytes, sha256, storagePath],
        );
      }
    } catch (err) {
      await unlink(storagePath).catch(() => {});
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

    const row = await db.get<MediaRow>('SELECT * FROM media_files WHERE id = ?', [id]);
    if (!row) throw httpError(404, 'Media file not found');

    try {
      await unlink(row.storage_path);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    }

    const result = await db.execute('DELETE FROM media_files WHERE id = ?', [id]);
    if (result.changes === 0) throw httpError(404, 'Media file not found');
    res.status(204).end();
  });

  return router;
}
