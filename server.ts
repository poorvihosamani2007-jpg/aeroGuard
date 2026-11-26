import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getAppDataMode, getMySqlConfig, getServerPort } from './server/config/env';
import { initializeDatabase } from './server/db/init';
import { apiRouter } from './server/routes/api';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Mount REST API routes
  app.use('/api', apiRouter);

  // Return clean 404 JSON for unknown /api paths
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  return app;
}

async function start() {
  const port = getServerPort();
  const app = await createServer();
  const mode = getAppDataMode();

  if (mode === 'demo') {
    console.log(
      '[AeroGuard Server] Running in isolated Preview Demo Mode (in-memory Bengaluru dataset). Set DB_MODE=mysql and configure .env locally to use MySQL 8.'
    );
  } else {
    const dbCfg = getMySqlConfig();
    if (dbCfg) {
      const init = await initializeDatabase();
      if (init.success) {
        console.log(`[AeroGuard MySQL] ${init.message}`);
      } else {
        console.warn(`[AeroGuard MySQL] ${init.message}`);
      }
    } else {
      console.warn(
        '[AeroGuard MySQL] DB_MODE=mysql is active, but database variables (DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD) are incomplete in .env.'
      );
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`[AeroGuard Server] Listening on http://0.0.0.0:${port}`);
  });
}

if (process.env.AEROGUARD_DISABLE_AUTOSTART !== 'true') {
  void start();
}
