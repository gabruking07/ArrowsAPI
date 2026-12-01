import { Router } from 'express';
import { z } from 'zod';
import { Cosmetic } from '../../database/models/Content.js';
import { ArrowsAudit } from '../../database/models/Operations.js';

export const cosmeticRouter = Router();
cosmeticRouter.get('/cosmetics', async (_req, res) => {
  const items = await Cosmetic.find({ available: true, $or: [{ releaseAt: null }, { releaseAt: { $lte: new Date() } }], $and: [{ $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }] }).sort({ displayOrder: 1 }).lean();
  res.json({ data: { items } });
});

const cosmeticSchema = z.object({ cosmeticId: z.string().regex(/^[a-z0-9_-]{2,80}$/), name: z.string().trim().min(2).max(100), description: z.string().max(1000).default(''), category: z.enum(['arrow_color','board_style','board_theme']), assetRef: z.string().max(300).default(''), rarity: z.enum(['common','rare','epic','legendary','mythic','exclusive']).default('common'), coinPrice: z.number().int().min(10_000).max(100_000_000), available: z.boolean().default(false), releaseAt: z.string().datetime().optional(), expiresAt: z.string().datetime().optional(), limitedEdition: z.boolean().default(false), displayOrder: z.number().int().min(0).max(100_000).default(0) }).strict();
export const adminCosmeticRouter = Router();
adminCosmeticRouter.get('/cosmetics', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
  const [items, total] = await Promise.all([Cosmetic.find().sort({ displayOrder: 1 }).skip((page - 1) * limit).limit(limit).lean(), Cosmetic.countDocuments()]);
  res.json({ data: { items, page, limit, total } });
});
adminCosmeticRouter.post('/cosmetics', async (req, res) => {
  const parsed = cosmeticSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues.map((i) => i.message).join(' ') } });
  const item = await Cosmetic.create({ ...parsed.data, releaseAt: parsed.data.releaseAt ? new Date(parsed.data.releaseAt) : undefined, expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : undefined });
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'cosmetic.create', target: item.cosmeticId, after: { name: item.name, available: item.available }, requestId: req.get('x-request-id') || '' });
  res.status(201).json({ data: { item } });
});
adminCosmeticRouter.patch('/cosmetics/:id', async (req, res) => {
  const parsed = cosmeticSchema.partial().omit({ cosmeticId: true }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues.map((i) => i.message).join(' ') } });
  const before = await Cosmetic.findOne({ cosmeticId: req.params.id });
  if (!before) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Cosmetic was not found.' } });
  const item = await Cosmetic.findOneAndUpdate({ cosmeticId: req.params.id }, { $set: { ...parsed.data, ...(parsed.data.releaseAt ? { releaseAt: new Date(parsed.data.releaseAt) } : {}), ...(parsed.data.expiresAt ? { expiresAt: new Date(parsed.data.expiresAt) } : {}) } }, { new: true, runValidators: true });
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'cosmetic.update', target: req.params.id, before: { name: before.name, available: before.available, coinPrice: before.coinPrice }, after: { name: item?.name, available: item?.available, coinPrice: item?.coinPrice }, requestId: req.get('x-request-id') || '' });
  res.json({ data: { item } });
});
