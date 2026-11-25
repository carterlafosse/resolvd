// GET /api/health: reports whether the API is up and can reach the database (used by Render).
import { Router } from 'express';
import { env } from '../../config/env.js';
import { pool } from '../../db/pool.js';

export const healthRouter = Router();

// No tenant data is read, so pool.query (no withOrg) is correct here.
healthRouter.get('/', async (req, res) => {
  // Off by default. After deploying, Carter turns it on, opens /api/health and compares the
  // logged ip with his public IP to check TRUST_PROXY_HOPS (docs/deployment.md). The raw
  // header shows every hop, so a wrong setting is easy to correct.
  if (env.LOG_CLIENT_IP) {
    req.log.info(
      { clientIp: req.ip, forwardedFor: req.get('x-forwarded-for') ?? null },
      'Health check client IP',
    );
  }

  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'up' });
  } catch (err) {
    req.log.warn({ err }, 'Health check: database unreachable');
    res.status(503).json({ status: 'degraded', database: 'down' });
  }
});
