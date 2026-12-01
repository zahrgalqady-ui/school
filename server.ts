import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { coreRouter } from './src/server/routes/coreRoutes.ts';
import { academicRouter } from './src/server/routes/academicRoutes.ts';
import { operationsRouter } from './src/server/routes/operationsRoutes.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  // Health endpoint (lightweight, no DB startup probe)
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'EduManage' });
  });

  // Domain API Routes
  app.use('/api', coreRouter);
  app.use('/api', academicRouter);
  app.use('/api', operationsRouter);

  // Vite Dev Middleware or Static Production Assets
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduManage server running on port ${PORT}`);
  });
}

startServer();
