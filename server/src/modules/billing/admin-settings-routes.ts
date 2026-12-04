import { Router } from 'express';
import { z } from 'zod';
import { ArrowsAudit } from '../../database/models/Operations.js';
import { getBillingSettingsSummary, removeBillingSettings, updateBillingSettings } from './settings.js';

export const billingSettingsAdminRouter = Router();

billingSettingsAdminRouter.get('/billing-settings', async (_req, res) => {
  res.json({ data: await getBillingSettingsSummary() });
});

billingSettingsAdminRouter.patch('/billing-settings', async (req, res) => {
  const parsed = z.object({
    packageName: z.string().trim().regex(/^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)+$/, 'Enter a valid Android application ID.').max(255).optional(),
    serviceAccountJson: z.string().trim().min(2).max(16_384).optional(),
    reason: z.string().trim().min(8).max(500),
  }).strict().refine((value) => value.packageName !== undefined || value.serviceAccountJson !== undefined).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a valid package name or service account JSON.' } });
  if (parsed.data.serviceAccountJson !== undefined) {
    let credentials: { client_email?: unknown; private_key?: unknown };
    try { credentials = JSON.parse(parsed.data.serviceAccountJson) as typeof credentials; }
    catch { return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'The service account must be valid JSON with client_email and private_key fields.' } }); }
    if (typeof credentials.client_email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(credentials.client_email) || typeof credentials.private_key !== 'string' || !credentials.private_key.includes('PRIVATE KEY')) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'The service account must contain a valid client_email and private_key.' } });
    }
  }
  const { reason, ...settings } = parsed.data;
  await updateBillingSettings(settings, req.serviceAdmin!.id);
  const changed = Object.keys(settings);
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'billing.settings.update', target: 'google-play', reason, after: { changed }, requestId: req.get('x-request-id') || '' });
  res.json({ data: await getBillingSettingsSummary() });
});

billingSettingsAdminRouter.delete('/billing-settings', async (req, res) => {
  const parsed = z.object({ reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a reason of at least eight characters.' } });
  await removeBillingSettings(req.serviceAdmin!.id);
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'billing.settings.remove', target: 'google-play', reason: parsed.data.reason, after: { configured: false }, requestId: req.get('x-request-id') || '' });
  res.json({ data: await getBillingSettingsSummary() });
});
