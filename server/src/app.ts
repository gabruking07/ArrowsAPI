import { randomUUID } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { env, corsOrigins } from './config/env.js';
import { adminRouter } from './routes/admin.js';
import { playerRouter } from './modules/players/routes.js';
import { economyRouter } from './modules/economy/routes.js';
import { cosmeticRouter } from './modules/cosmetics/routes.js';
import { redeemRouter } from './modules/redeem-codes/routes.js';
import { configRouter } from './modules/configuration/routes.js';
import { billingRouter } from './modules/billing/routes.js';
import { billingConfigured } from './modules/billing/google-play.js';

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', env.NODE_ENV === 'production' ? 1 : false);
app.use((req, res, next) => {
  const incomingId = req.get('x-request-id') || '';
  req.requestId = /^[A-Za-z0-9_.:-]{1,100}$/.test(incomingId) ? incomingId : randomUUID();
  res.setHeader('x-request-id', req.requestId);
  const startedAt = performance.now();
  res.once('finish', () => {
    const route = req.route?.path ? `${req.baseUrl}${String(req.route.path)}` : 'unmatched';
    console.info(JSON.stringify({
      level: 'info', event: 'http.request', requestId: req.requestId,
      method: req.method, route, statusCode: res.statusCode,
      durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
    }));
  });
  next();
});
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: (origin, callback) => !origin || corsOrigins.includes(origin) || ['capacitor://localhost','https://localhost','http://localhost:3000'].includes(origin) ? callback(null, true) : callback(new Error('Origin not allowed')), methods: ['GET','POST','PATCH','DELETE','OPTIONS'], allowedHeaders: ['Content-Type','Authorization','X-Request-Id','X-Kt-Key-Id','X-Kt-Timestamp','X-Kt-Nonce','X-Kt-Admin','X-Kt-Permission','X-Kt-App','X-Kt-Signature'], maxAge: 600 }));
app.use(express.json({ limit: '128kb', strict: true }));
app.use('/api/v1', (req, res, next) => {
  if (env.NODE_ENV === 'production' && !req.secure) return res.status(426).json({ error: { code: 'HTTPS_REQUIRED', message: 'Use the HTTPS API endpoint.' } });
  next();
});
app.use('/api/v1', rateLimit({ windowMs: 60_000, limit: 180, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/player/auth/email/request', rateLimit({ windowMs: 15 * 60_000, limit: 5, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/player/auth/email/verify', rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/player/auth/email/link', rateLimit({ windowMs: 15 * 60_000, limit: 12, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/redeem', rateLimit({ windowMs: 60_000, limit: 8, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/billing', rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/admin', rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/player/daily-reward', rateLimit({ windowMs: 60_000, limit: 5, standardHeaders: true, legacyHeaders: false }));

app.get('/health/live', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'arrows-api', timestamp: new Date().toISOString() });
});

async function sendReadiness(_req: express.Request, res: express.Response) {
  const databaseConnected = mongoose.connection.readyState === 1;
  const billing = await billingConfigured().catch(() => false);
  res.status(databaseConnected ? 200 : 503).json({ status: databaseConnected ? 'ok' : 'degraded', service: 'arrows-api', database: databaseConnected ? 'connected' : 'disconnected', billing: billing ? 'configured' : 'unconfigured', timestamp: new Date().toISOString() });
}
app.get('/health/ready', sendReadiness);
// Keep the existing Render and client health-check path as a readiness alias.
app.get('/health', sendReadiness);
app.get('/api/v1/game/configuration', async (_req, res) => {
  const { GameConfig } = await import('./database/models/Content.js');
  const config = await GameConfig.findOne({ key: 'active' }).lean();
  res.json({ data: { configuration: config?.values ?? { maintenanceMode: false, shopAvailable: true, redeemCodesAvailable: true }, version: config?.version ?? 0, availability: config ? 'configured' : 'safe_defaults' } });
});
app.use('/api/v1/player', playerRouter);
app.use('/api/v1', economyRouter);
app.use('/api/v1/shop', cosmeticRouter);
app.use('/api/v1', redeemRouter);
app.use('/api/v1', billingRouter);
app.use('/api/v1/admin', adminRouter);
app.get('/api/v1/openapi.json', (_req, res) => res.json({ openapi: '3.1.0', info: { title: 'Arrows API', version: '1.1.0' }, paths: Object.fromEntries(['/health','/api/v1/player/auth/status','/api/v1/player/auth/email/request','/api/v1/player/auth/email/verify','/api/v1/player/auth/email/link/request','/api/v1/player/auth/email/link/verify','/api/v1/player/identity','/api/v1/player/me','/api/v1/player/sync','/api/v1/player/migrate','/api/v1/player/daily-reward/claim','/api/v1/player/me/delete','/api/v1/wallet','/api/v1/shop/cosmetics','/api/v1/shop/purchase','/api/v1/redeem','/api/v1/billing/verify','/api/v1/billing/restore','/api/v1/game/configuration','/api/v1/admin/overview','/api/v1/admin/players','/api/v1/admin/players/{id}','/api/v1/admin/players/{id}/inventory','/api/v1/admin/players/{id}/migration','/api/v1/admin/cosmetics','/api/v1/admin/redeem-codes','/api/v1/admin/transactions','/api/v1/admin/configuration','/api/v1/admin/billing-settings'].map((path) => [path, {}])) }));
app.use((_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'API route not found.' }, requestId: res.getHeader('x-request-id') }));
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const err = error as Error & { status?: number; code?: number };
  if (err.code === 11000) return res.status(409).json({ error: { code: 'DUPLICATE', message: 'Request was already processed.' } });
  res.status(err.status && err.status < 500 ? err.status : 500).json({ error: { code: 'INTERNAL_ERROR', message: 'Request could not be completed.' } });
});
