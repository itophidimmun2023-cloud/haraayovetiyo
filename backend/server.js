import cors from 'cors';
import express from 'express';
import fs from 'fs';
import helmet from 'helmet';
import http from 'http';
import { createRequire } from 'module';
import path from 'path';
import { pathToFileURL } from 'url';
import {
  DIST_DIR,
  FRONTEND_DIR,
  FRONTEND_URL,
  IS_PRODUCTION,
  IS_UNIFIED_MODE,
  PORT,
  UPLOADS_DIR,
} from './config/env.js';
import { setupSocketServer } from './config/socket.js';
import { apiNotFoundHandler, errorHandler } from './middleware/errorMiddleware.js';
import { apiLimiter } from './middleware/rateLimitMiddleware.js';
import apiRoutes from './routes/index.js';

const VITE_CLIENT_SHIM = `const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {
  constructor(err) {
    super();
    console.error('[vite]', err);
  }
}
`;

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );
  app.use(
    cors({
      origin: [FRONTEND_URL, 'http://localhost:3000', 'http://localhost:5173'],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '10mb' }));
  app.use('/api/', apiLimiter);

  // Serve uploaded files safely
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

  // Mount modular REST API routes
  app.use('/api', apiRoutes);
  app.use('/api/*', apiNotFoundHandler);

  // Initialize Socket.IO real-time messaging & notifications
  setupSocketServer(httpServer);

  // When running in unified workspace mode, serve frontend dev/prod from Express on PORT
  if (IS_UNIFIED_MODE) {
    if (!IS_PRODUCTION) {
      const frontendRequire = createRequire(path.join(FRONTEND_DIR, 'package.json'));
      const viteEntry = frontendRequire.resolve('vite');
      const { createServer: createViteServer } = await import(pathToFileURL(viteEntry).href);
      const vite = await createViteServer({
        root: FRONTEND_DIR,
        configFile: path.join(FRONTEND_DIR, 'vite.config.js'),
        server: { middlewareMode: true, hmr: false, ws: false },
        appType: 'spa',
      });

      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(VITE_CLIENT_SHIM);
      });

      app.use(vite.middlewares);
    } else if (fs.existsSync(DIST_DIR)) {
      app.use(express.static(DIST_DIR));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(DIST_DIR, 'index.html'));
      });
    }
  } else {
    app.get('/', (_req, res) => {
      res.json({
        service: 'Haraayo Vetiyo Backend API',
        status: 'running',
        endpoints: ['/api/health', '/api/locations/provinces', '/api/reports', '/api/ai/match', '/api/upload'],
      });
    });
  }

  app.use(errorHandler);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Haraayo Vetiyo backend running on http://0.0.0.0:${PORT} (${IS_UNIFIED_MODE ? 'unified' : 'api-only'} mode)`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start backend server:', err);
  process.exit(1);
});
