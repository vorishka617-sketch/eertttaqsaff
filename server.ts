import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import type { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DIST_DIR = path.resolve(__dirname, 'dist');
const LAYOUT_PATH = path.resolve(__dirname, 'src/game/map/defaultSceneLayout.json');
const isDevFlag = process.argv.includes('--dev') || process.env.NODE_ENV === 'development';
const isProd = !isDevFlag && (process.env.NODE_ENV === 'production' || fs.existsSync(path.join(DIST_DIR, 'index.html')));

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, mode: isProd ? 'production' : 'development', port: PORT });
  });

  app.get('/api/scene-layout', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    try {
      if (!fs.existsSync(LAYOUT_PATH)) {
        res.status(404).json({ ok: false, error: 'Layout file not found' });
        return;
      }
      const raw = fs.readFileSync(LAYOUT_PATH, 'utf-8');
      res.type('application/json').send(raw);
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to read layout',
      });
    }
  });

  app.post('/api/scene-layout', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (isProd) {
      res.status(403).json({ ok: false, error: 'Disk persistence disabled in production' });
      return;
    }
    const body = req.body as { objects?: unknown[]; subtractions?: unknown[]; version?: number } | null;
    if (!body || typeof body !== 'object' || !Array.isArray(body.objects) || body.objects.length === 0) {
      res.status(400).json({ ok: false, error: 'Invalid layout payload: expected non-empty objects array' });
      return;
    }
    try {
      const formatted = JSON.stringify(body, null, 2);
      fs.writeFileSync(LAYOUT_PATH, `${formatted}\n`, 'utf-8');
      res.json({
        ok: true,
        objects: body.objects.length,
        subtractions: Array.isArray(body.subtractions) ? body.subtractions.length : 0,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to write layout file',
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/') && !path.extname(req.path)) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(DIST_DIR, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[server] listening on http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'})`);
  });
}

void startServer();
