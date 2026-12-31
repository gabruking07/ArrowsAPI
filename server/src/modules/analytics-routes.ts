import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { AnalyticsConsent, AnalyticsEvent } from '../database/models/Content.js';
import { requirePlayer } from '../middleware/player.js';

const eventSchema = z.object({ eventId: z.string().uuid(), schemaVersion: z.literal(1).default(1), eventType: z.literal('gameplay.completion_submitted'), occurredAt: z.string().datetime().optional(), properties: z.object({ mode: z.enum(['campaign', 'daily', 'challenge', 'custom']) }).strict() }).strict();
const boundedEventSchema = eventSchema.superRefine((event, context) => {
  if (!event.occurredAt) return;
  const occurredAt = new Date(event.occurredAt).getTime();
  if (occurredAt > Date.now() + 5 * 60_000 || occurredAt < Date.now() - 90 * 86_400_000) context.addIssue({ code: 'custom', message: 'Event timestamp is outside the accepted range.', path: ['occurredAt'] });
});
const batchSchema = z.object({ events: z.array(boundedEventSchema).min(1).max(50) }).strict();
const restrictedKeyParts = ['email', 'token', 'credential', 'password', 'device', 'player', 'user', 'session', 'phone', 'address', 'ip'];

export const analyticsRouter = Router();
analyticsRouter.get('/analytics/consent', requirePlayer, async (req, res) => {
  const consent = await AnalyticsConsent.findOne({ playerId: req.player!.id }).select('consent updatedAt').lean();
  res.json({ data: { consent: consent?.consent ?? false, updatedAt: consent?.updatedAt ?? null } });
});

analyticsRouter.post('/analytics/consent', requirePlayer, async (req, res) => {
  const parsed = z.object({ consent: z.boolean() }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Analytics consent must be true or false.' } });
  const updatedAt = new Date();
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await AnalyticsConsent.updateOne({ playerId: req.player!.id }, { $set: { consent: parsed.data.consent, updatedAt }, $setOnInsert: { playerId: req.player!.id } }, { upsert: true, session });
      if (!parsed.data.consent) await AnalyticsEvent.deleteMany({ playerId: req.player!.id }, { session });
    });
  } finally { await session.endSession(); }
  res.json({ data: { consent: parsed.data.consent, updatedAt, deletedEvents: !parsed.data.consent } });
});

analyticsRouter.post('/analytics/events/batch', requirePlayer, async (req, res) => {
  const consent = await AnalyticsConsent.exists({ playerId: req.player!.id, consent: true });
  if (!consent) return res.status(403).json({ error: { code: 'ANALYTICS_CONSENT_REQUIRED', message: 'Analytics collection is disabled for this account.' } });
  const parsed = batchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Analytics event batch is invalid.' } });
  try {
    const operations = parsed.data.events.map((event) => {
      const properties = Object.fromEntries(Object.entries(event.properties).filter(([key]) => !restrictedKeyParts.some((part) => key.replace(/_/g, '').includes(part))));
      if (Object.keys(properties).length > 20 || Buffer.byteLength(JSON.stringify(properties), 'utf8') > 2_048) throw Object.assign(new Error('Event properties are too large.'), { status: 400, code: 'ANALYTICS_PROPERTIES_INVALID' });
      const playerId = new mongoose.Types.ObjectId(req.player!.id);
      const now = new Date();
      return { updateOne: { filter: { playerId, eventId: event.eventId }, update: { $setOnInsert: { playerId, eventId: event.eventId, schemaVersion: event.schemaVersion, eventType: event.eventType, properties, occurredAt: event.occurredAt ? new Date(event.occurredAt) : now, createdAt: now } }, upsert: true } };
    });
    const result = await AnalyticsEvent.bulkWrite(operations, { ordered: false });
    const accepted = result.upsertedCount;
    return res.json({ data: { accepted, duplicates: parsed.data.events.length - accepted, serverTime: new Date().toISOString() } });
  } catch (error) {
    const issue = error as Error & { code?: string | number; status?: number };
    return res.status(issue.status ?? (issue.code === 11000 ? 409 : 503)).json({ error: { code: issue.status ? issue.code : 'ANALYTICS_INGEST_FAILED', message: issue.status ? issue.message : 'Analytics events could not be stored.' } });
  }
});

export const adminAnalyticsRouter = Router();
adminAnalyticsRouter.get('/analytics/summary', async (req, res) => {
  const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
  const since = new Date(Date.now() - days * 86_400_000);
  const [groups, total] = await Promise.all([
    AnalyticsEvent.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: '$eventType', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 100 }]),
    AnalyticsEvent.countDocuments({ createdAt: { $gte: since } }),
  ]);
  res.json({ data: { since, days, totalEvents: total, eventTypes: groups.map((item) => ({ eventType: item._id, count: item.count })), retentionDays: 90 } });
});
