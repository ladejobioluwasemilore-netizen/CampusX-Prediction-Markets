import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { pool } from './db/pool.js';
import { initLiveMarketWs } from './ws/liveMarkets.js';
import { authRouter } from './routes/auth.js';
import { marketsRouter } from './routes/markets.js';
import { tradesRouter } from './routes/trades.js';
import { walletRouter } from './routes/wallet.js';
import { communityRouter } from './routes/community.js';
import { adminRouter } from './routes/admin.js';

const PUBLIC_DIR = fileURLToPath(new URL('../../public/', import.meta.url));

export const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com', 'https://esm.sh'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'", 'https://accounts.google.com', 'https://*.supabase.co', 'wss://*.supabase.co', 'ws:', 'wss:'],
        frameSrc: ['https://accounts.google.com'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
  })
);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || env.allowedOrigins.includes(origin)) {
        cb(null, true);
      } else {
        cb(null, false);
      }
    },
    credentials: true,
  })
);

// Preserve raw body for Paystack webhook signature check; parse JSON elsewhere
app.use((req, res, next) => {
  if (req.originalUrl.startsWith('/api/wallet/webhooks/paystack')) {
    next();
  } else {
    express.json({ limit: '64kb' })(req, res, next);
  }
});

app.use('/api', rateLimit({ windowMs: 60_000, limit: 150, standardHeaders: true, legacyHeaders: false }));

app.get('/api/health', async (_req, res) => {
  let dbConnected = false;
  if (env.DATABASE_URL) {
    try {
      await pool.query('SELECT 1');
      dbConnected = true;
    } catch {
      dbConnected = false;
    }
  }
  res.status(dbConnected || !env.DATABASE_URL ? 200 : 503).json({
    ok: true,
    service: 'CampusX 2.0 API',
    paymentsMode: env.PAYMENTS_MODE,
    database: dbConnected ? 'connected' : env.DATABASE_URL ? 'disconnected' : 'not_configured',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRouter);
app.use('/api/markets', marketsRouter);
app.use('/api/trades', tradesRouter);
app.use('/api/portfolio', (req, res, next) => {
  if (req.url === '/' || req.url === '') {
    req.url = '/portfolio';
  }
  tradesRouter(req, res, next);
});
app.use('/api/wallet', walletRouter);
app.use('/api/community', communityRouter);
app.use('/api/admin', adminRouter);

app.use(express.static(PUBLIC_DIR, { extensions: ['html'], index: 'index.html', maxAge: env.NODE_ENV === 'production' ? '1h' : 0 }));

app.use((err: Error & { status?: number; code?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err.code === '22P02') {
    res.status(400).json({ error: 'Invalid identifier format' });
    return;
  }
  const status = typeof err.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status >= 500) {
    console.error('Unhandled API error:', err);
  }
  res.status(status).json({ error: status >= 500 ? 'Unexpected server error' : err.message });
});

if (process.env.NODE_ENV !== 'test') {
  process.on('unhandledRejection', (reason) => console.error('Unhandled rejection:', reason));
  const server = http.createServer(app);
  initLiveMarketWs(server);
  server.listen(env.PORT, () => {
    console.log(`CampusX 2.0 API listening on port ${env.PORT} (paymentsMode=${env.PAYMENTS_MODE})`);
  });
}
