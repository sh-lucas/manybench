import { Router } from 'express';
import type { Db } from '../db.js';

export function healthRouter(db: Db): Router {
  const router = Router();
  router.get('/', (_req, res) => {
    res.status(200).json({ status: 'ok', stack: 'node-express', db: db.driver });
  });
  return router;
}
