import { Router } from 'express';
import type { MongoDb } from '../db.js';

export function healthRouter(_db: MongoDb): Router {
  const router = Router();
  router.get('/', (_req, res) => {
    res.status(200).json({ status: 'ok', stack: 'node-express-mongo', db: 'mongodb' });
  });
  return router;
}
