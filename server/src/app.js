import express from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { authRoutes } from './routes/auth.js';
import { checkinRoutes } from './routes/checkins.js';
import { caseRoutes } from './routes/cases.js';
import { adminRoutes } from './routes/admin.js';
import { mentorRoutes } from './routes/mentor.js';

export function createApp(store, { clientDist } = {}) {
  const app = express();
  app.use(express.json({ limit: '50kb' }));

  const api = express.Router();
  api.get('/health', (_req, res) => res.json({ ok: true }));
  api.use(authRoutes(store));
  api.use(checkinRoutes(store));
  api.use(caseRoutes(store));
  api.use(mentorRoutes(store));
  api.use(adminRoutes(store));
  api.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use('/api', api);

  // In production, serve the built React app from the same origin.
  if (clientDist && existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.use((req, res, next) => (req.method === 'GET' ? res.sendFile(join(clientDist, 'index.html')) : next()));
  }

  app.use((err, _req, res, _next) => {
    const status = err.status ?? 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Something went wrong' : err.message });
  });
  return app;
}
