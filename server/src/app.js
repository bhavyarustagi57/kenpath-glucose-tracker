import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { query } from './db.js';
import { HttpError } from './errors.js';
import authRouter from './auth/routes.js';
import { sessionSecret } from './auth/session.js';
import readingsRouter from './routes/readings.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  sessionSecret();
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', async (req, res, next) => {
    try { await query('SELECT 1'); res.json({ status: 'ok', database: 'up' }); }
    catch { next(new HttpError(503, 'Database is not reachable.')); }
  });

  app.use('/api/auth', authRouter);
  app.use('/api/readings', readingsRouter);
  app.use('/api', (req, res, next) => next(new HttpError(404, `No API route matches ${req.method} ${req.originalUrl}.`)));

  const clientDist = path.resolve(here, '../../client/dist');
  const indexHtml = path.join(clientDist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res) => res.sendFile(indexHtml));
  }
  app.use((req, res, next) => next(new HttpError(404, `Nothing is served at ${req.method} ${req.originalUrl}.`)));
  app.use((error, req, res, next) => {
    if (error instanceof HttpError) return res.status(error.status).json({ error: { message: error.message, fields: error.fields } });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: { message: 'Request body is not valid JSON.' } });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: { message: 'Request body is too large.' } });
    if (error.code === '23514') return res.status(400).json({ error: { message: 'A value failed a database constraint.' } });
    console.error('Unhandled error', error);
    return res.status(500).json({ error: { message: 'Something went wrong on the server.' } });
  });
  return app;
}
