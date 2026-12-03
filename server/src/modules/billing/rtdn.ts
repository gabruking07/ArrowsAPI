import { OAuth2Client } from 'google-auth-library';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { PlayNotification, Purchase } from '../../database/models/Operations.js';
import { getGooglePlayConfiguration } from './settings.js';
import { getProductPurchaseStatus } from './google-play.js';
import { enqueuePlayBillingJob } from './jobs.js';
import { applyPlayPurchaseRefund, hashPlayPurchaseToken } from './play-refunds.js';

const oidcClient = new OAuth2Client();
const pubSubPushSchema = z.object({
  message: z.object({ messageId: z.string().min(1).max(200), data: z.string().min(1).max(100_000) }).passthrough(),
  subscription: z.string().max(500).optional(),
}).passthrough();

async function authenticatedGooglePush(authorization: string | undefined) {
  if (!env.GOOGLE_PUBSUB_PUSH_AUDIENCE || !env.GOOGLE_PUBSUB_SERVICE_ACCOUNT_EMAIL || !authorization?.startsWith('Bearer ')) return false;
  try {
    const ticket = await oidcClient.verifyIdToken({ idToken: authorization.slice(7), audience: env.GOOGLE_PUBSUB_PUSH_AUDIENCE });
    const payload = ticket.getPayload();
    return Boolean(payload && payload.email === env.GOOGLE_PUBSUB_SERVICE_ACCOUNT_EMAIL && payload.email_verified === true && ['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss ?? ''));
  } catch { return false; }
}

export const googlePlayRtdnRouter = Router();
googlePlayRtdnRouter.post('/webhooks/google-play/rtdn', async (req, res) => {
  if (!env.GOOGLE_PUBSUB_PUSH_AUDIENCE || !env.GOOGLE_PUBSUB_SERVICE_ACCOUNT_EMAIL) {
    return res.status(503).json({ error: { code: 'RTDN_UNCONFIGURED', message: 'Google Play notification authentication is not configured.' } });
  }
  if (!await authenticatedGooglePush(req.get('authorization'))) return res.status(401).json({ error: { code: 'RTDN_AUTH_INVALID', message: 'Notification authorization is invalid.' } });
  const envelope = pubSubPushSchema.safeParse(req.body);
  if (!envelope.success || !/^[A-Za-z0-9+/]+={0,2}$/.test(envelope.data?.message.data ?? '')) return res.status(400).json({ error: { code: 'RTDN_PAYLOAD_INVALID', message: 'Notification payload is invalid.' } });

  let payload: Record<string, unknown>;
  try { payload = JSON.parse(Buffer.from(envelope.data.message.data, 'base64').toString('utf8')) as Record<string, unknown>; }
  catch { return res.status(400).json({ error: { code: 'RTDN_PAYLOAD_INVALID', message: 'Notification data is not valid JSON.' } }); }
  const messageId = envelope.data.message.messageId;
  const configuration = await getGooglePlayConfiguration();
  if (payload.packageName !== configuration.packageName) return res.status(204).end();

  const existing = await PlayNotification.findOne({ messageId }).lean();
  if (existing?.status === 'processed' || existing?.status === 'ignored') return res.status(204).end();
  const oneTime = payload.oneTimeProductNotification as { sku?: unknown; purchaseToken?: unknown; notificationType?: unknown } | undefined;
  const test = payload.testNotification as Record<string, unknown> | undefined;
  const productId = typeof oneTime?.sku === 'string' ? oneTime.sku : '';
  const purchaseToken = typeof oneTime?.purchaseToken === 'string' ? oneTime.purchaseToken : '';
  const notificationType = oneTime ? `one_time_${String(oneTime.notificationType ?? 'unknown')}` : test ? 'test' : Object.keys(payload).some((key) => key.endsWith('Notification')) ? 'unsupported' : 'unknown';
  const tokenHash = purchaseToken && purchaseToken.length <= 4096 ? hashPlayPurchaseToken(purchaseToken) : '';
  try {
    if (!existing) await PlayNotification.create({ messageId, notificationType, packageName: String(payload.packageName), productId, tokenHash, eventTimeMillis: String(payload.eventTimeMillis ?? '') });
    else await PlayNotification.updateOne({ messageId }, { $set: { status: 'received', lastErrorCode: '', notificationType, productId, tokenHash, eventTimeMillis: String(payload.eventTimeMillis ?? '') } });

    if (test || !oneTime || !productId || !purchaseToken || !tokenHash) {
      await PlayNotification.updateOne({ messageId }, { $set: { status: test ? 'processed' : 'ignored', processedAt: new Date() } });
      return res.status(204).end();
    }

    // The authenticated push is only a signal. Google Play remains the purchase authority.
    const purchaseStatus = await getProductPurchaseStatus(productId, purchaseToken);
    if (purchaseStatus.purchaseState === 1) {
      await applyPlayPurchaseRefund({ tokenHash, eventKey: `google-rtdn:${tokenHash}`, orderId: purchaseStatus.orderId, voidedTimeMillis: String(payload.eventTimeMillis ?? '') });
    } else if (purchaseStatus.purchaseState === 0) {
      const purchase = await Purchase.findOne({ tokenHash }).select('+tokenHash');
      if (purchase && purchase.productId === productId && (purchase.state === 'consume_pending' || purchase.state === 'acknowledge_pending')) {
        await enqueuePlayBillingJob({ type: purchase.state === 'consume_pending' ? 'consume' : 'acknowledge', purchaseId: purchase._id, productId, tokenHash, purchaseToken });
      }
    }
    await PlayNotification.updateOne({ messageId }, { $set: { status: 'processed', processedAt: new Date(), lastErrorCode: '' } });
    return res.status(204).end();
  } catch (error) {
    const issue = error as Error & { code?: string | number };
    await PlayNotification.updateOne({ messageId }, { $set: { status: 'failed', lastErrorCode: String(issue.code ?? 'PROCESSING_ERROR').slice(0, 80) } }).catch(() => undefined);
    console.error(JSON.stringify({ level: 'error', event: 'play.rtdn.processing_failed', requestId: req.requestId, code: issue.code ?? 'PROCESSING_ERROR' }));
    return res.status(500).json({ error: { code: 'RTDN_PROCESSING_FAILED', message: 'Notification could not be processed.' } });
  }
});
