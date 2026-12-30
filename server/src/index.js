import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { openDatabase } from './db.js';
import { seedDatabase } from './seed.js';
import { attachAuth } from './auth.js';
import { createStorefrontRouter } from './routes/storefront.js';
import { createCartRouter } from './routes/cart.js';
import { createAuthRouter } from './routes/auth.js';
import { createOrdersRouter } from './routes/orders.js';
import { createEngagementRouter } from './routes/engagement.js';
import { createAdminRouter } from './routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(__dirname, '../../client/dist');

export function createApp({ dbPath } = {}) {
  const db = openDatabase(dbPath);
  seedDatabase(db);

  const app = express();
  app.disable('x-powered-by');
  app.use(
    cors({
      origin: (origin, cb) => cb(null, origin || true),
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(attachAuth(db));
  app.use((req, res, next) => {
    res.on('finish', () => {
      if (res.statusCode >= 400) {
        console.warn(`[HTTP ${res.statusCode}] ${req.method} ${req.originalUrl}`);
      }
    });
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'tread-lab-api', db: 'sqlite' });
  });

  app.use('/api', createStorefrontRouter(db));
  app.use('/api', createCartRouter(db));
  app.use('/api', createAuthRouter(db));
  app.use('/api', createOrdersRouter(db));
  app.use('/api', createEngagementRouter(db));
  app.use('/api', createAdminRouter(db));

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  }

  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return { app, db };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT || 4000);
  const { app } = createApp();
  app.listen(port, '0.0.0.0', () => {
    console.log(`TREAD LAB server running at http://localhost:${port}`);
  });
}
