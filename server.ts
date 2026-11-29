import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { extractAuth } from './server/security.ts';
import publicRoutes from './server/routes/publicRoutes.ts';
import authRoutes from './server/routes/authRoutes.ts';
import adminRoutes from './server/routes/adminRoutes.ts';
import { getDb } from './server/store.ts';
import { isAwsConfigured } from './server/awsAdapter.ts';
import { validateDemoEnvironment } from './server/env.ts';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Validate required Demo Mode variables (SESSION_SECRET, ADMIN_BOOTSTRAP_PASSCODE)
  const envStatus = validateDemoEnvironment();
  if (!envStatus.valid) {
    console.warn(
      `[Demo Mode Env Check] ${envStatus.missingRequired.join(', ')} not set in sandbox env; using non-blocking preview fallbacks.`
    );
  }

  // Initialize persistent database state on boot
  getDb();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));
  app.use(extractAuth);

  // API Routes
  app.use('/api/public', publicRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/admin', adminRoutes);

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    const awsConfigured = isAwsConfigured();
    const currentEnv = validateDemoEnvironment();
    res.json({
      status: 'ok',
      service: 'albaraka-platform',
      mode: currentEnv.mode,
      demoMode: !awsConfigured,
      awsConfigured,
      envValidation: {
        requiredDemoVariables: currentEnv.requiredVariables,
        missingRequiredDemoVariables: currentEnv.missingRequired,
      },
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const mode = isAwsConfigured() ? 'AWS Connected Mode' : 'Demo Mode (AWS Optional)';
    console.log(`Al-Baraka Humanitarian Platform listening on http://0.0.0.0:${PORT} [${mode}]`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
