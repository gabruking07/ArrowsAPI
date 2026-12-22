import { randomUUID } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { databaseReady } from './database/firestore.js';
import { env } from './config/env.js';
import { createPrivacyPolicyHtml } from './legal/privacy-policy.js';
import { adminRouter } from './routes/admin.js';
import { playerRouter } from './modules/players/routes.js';
import { playGamesRouter } from './modules/players/play-games-routes.js';
import { economyRouter } from './modules/economy/routes.js';
import { cosmeticRouter } from './modules/cosmetics/routes.js';
import { redeemRouter } from './modules/redeem-codes/routes.js';
import { configRouter } from './modules/configuration/routes.js';
import { billingRouter } from './modules/billing/routes.js';
import { billingConfigured } from './modules/billing/google-play.js';
import { gameplayRouter } from './modules/gameplay/routes.js';
import { admobSsvRouter } from './modules/rewards/admob-ssv.js';
import { googlePlayRtdnRouter } from './modules/billing/rtdn.js';
import { achievementRouter } from './modules/achievement-routes.js';
import { analyticsRouter } from './modules/analytics-routes.js';
import { giveawayRouter } from './modules/giveaway-routes.js';
import { OPENAPI_DOCUMENT } from './openapi.js';
import { isTrustedBrowserOrigin } from './middleware/player.js';
import { accountDeletionHtml } from './legal/account-deletion.js';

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
app.get('/privacy-policy', (_req, res) => {
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    'Content-Language': 'en',
    'X-Robots-Tag': 'index, follow',
  });
  res.type('html').send(createPrivacyPolicyHtml());
});
app.use((req, res, next) => {
  const origin = req.get('origin');
  if (origin && !isTrustedBrowserOrigin(origin)) return res.status(403).json({ error: { code: 'CORS_ORIGIN_DENIED', message: 'Request origin is not allowed.' } });
  next();
});
app.use(cors({ origin: (origin, callback) => callback(null, !origin || isTrustedBrowserOrigin(origin)), credentials: true, methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'], allowedHeaders: ['Content-Type','Authorization','X-Request-Id','X-Arrows-Client','X-Kt-Key-Id','X-Kt-Timestamp','X-Kt-Nonce','X-Kt-Admin','X-Kt-Permission','X-Kt-App','X-Kt-Signature','X-Firebase-AppCheck'], maxAge: 600 }));
app.use(express.json({ limit: '128kb', strict: true }));
app.use('/api/v1', (req, res, next) => {
  if (env.NODE_ENV === 'production' && !req.secure) return res.status(426).json({ error: { code: 'HTTPS_REQUIRED', message: 'Use the HTTPS API endpoint.' } });
  next();
});
app.use('/api/v1', rateLimit({ windowMs: 60_000, limit: 180, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/player/auth/email/request', rateLimit({ windowMs: 15 * 60_000, limit: 5, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/player/auth/email/verify', rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/player/auth/email/link', rateLimit({ windowMs: 15 * 60_000, limit: 12, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/player/auth/play-games', rateLimit({ windowMs: 60_000, limit: 12, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/redeem', rateLimit({ windowMs: 60_000, limit: 8, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/billing', rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/gameplay', rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/ad-rewards', rateLimit({ windowMs: 60_000, limit: 12, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/webhooks/google-play/rtdn', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/analytics', rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/admin', rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false }));
app.use('/api/v1/player/daily-reward', rateLimit({ windowMs: 60_000, limit: 5, standardHeaders: true, legacyHeaders: false }));

app.get('/health/live', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'arrows-api', timestamp: new Date().toISOString() });
});

async function sendReadiness(_req: express.Request, res: express.Response) {
  const databaseConnected = await databaseReady();
  const billing = databaseConnected && await billingConfigured();
  res.status(databaseConnected ? 200 : 503).json({ status: databaseConnected ? 'ok' : 'degraded', service: 'arrows-api', database: databaseConnected ? 'connected' : 'disconnected', datastore: 'firestore', billing: billing ? 'configured' : 'unconfigured', timestamp: new Date().toISOString() });
}
app.get('/health/ready', sendReadiness);
// Keep the existing Render and client health-check path as a readiness alias.
app.get('/health', sendReadiness);
app.get('/delete-account', (_req, res) => {
  res.set({
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    'Content-Language': 'en',
    'X-Robots-Tag': 'index, follow',
  });
  res.type('html').send(accountDeletionHtml);
});
app.use('/api/v1/player/auth/play-games', playGamesRouter);
app.use('/api/v1/player', playerRouter);
app.use('/api/v1', economyRouter);
app.use('/api/v1', gameplayRouter);
app.use('/api/v1/ad-rewards', admobSsvRouter);
app.use('/api/v1/shop', cosmeticRouter);
app.use('/api/v1', redeemRouter);
app.use('/api/v1', billingRouter);
app.use('/api/v1', googlePlayRtdnRouter);
app.use('/api/v1', configRouter);
app.use('/api/v1', achievementRouter);
app.use('/api/v1', analyticsRouter);
app.use('/api/v1', giveawayRouter);
app.use('/api/v1/admin', adminRouter);
app.get('/api/v1/openapi.json', (_req, res) => res.json(OPENAPI_DOCUMENT));
app.use((_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'API route not found.' }, requestId: res.getHeader('x-request-id') }));
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const err = error as Error & { status?: number; code?: number };
  if (err.code === 11000) return res.status(409).json({ error: { code: 'DUPLICATE', message: 'Request was already processed.' } });
  res.status(err.status && err.status < 500 ? err.status : 500).json({ error: { code: 'INTERNAL_ERROR', message: 'Request could not be completed.' } });
});
