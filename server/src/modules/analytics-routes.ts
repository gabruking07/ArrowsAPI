import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { AnalyticsEvent } from '../database/models/Content.js';
import { requirePlayer } from '../middleware/player.js';

const scalar = z.union([z.string().max(200), z.number().finite(), z.boolean()]);
const eventSchema = z.object({ eventId: z.string().uuid(), eventType: z.string().regex(/^[a-z][a-z0-9_.-]{1,79}$/), properties: z.record(z.string().regex(/^[a-z][a-z0-9_]{0,39}$/), scalar).default({}) }).strict();
const batchSchema = z.object({ events: z.array(eventSchema).min(1).max(50) }).strict();
const restrictedKeyParts = ['email', 'token', 'credential', 'password', 'device', 'player', 'user', 'session', 'phone', 'address', 'ip'];

export const analyticsRouter = Router();
analyticsRouter.post('/analytics/events/batch', requirePlayer, async (req, res) => {
  const parsed = batchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Analytics event batch is invalid.' } });
  try {
    const operations = parsed.data.events.map((event) => {
      const properties = Object.fromEntries(Object.entries(event.properties).filter(([key]) => !restrictedKeyParts.some((part) => key.replace(/_/g, '').includes(part))));
      if (Object.keys(properties).length > 20 || Buffer.byteLength(JSON.stringify(properties), 'utf8') > 2_048) throw Object.assign(new Error('Event properties are too large.'), { status: 400, code: 'ANALYTICS_PROPERTIES_INVALID' });
      const playerId = new mongoose.Types.ObjectId(req.player!.id);
      return { updateOne: { filter: { playerId, eventId: event.eventId }, update: { $setOnInsert: { playerId, eventId: event.eventId, eventType: event.eventType, properties, createdAt: new Date() } }, upsert: true } };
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
