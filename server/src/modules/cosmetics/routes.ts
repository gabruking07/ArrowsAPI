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
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'name_asc';
  const sortBy: Record<string, 1 | -1> = sort === 'za' ? { name: -1, _id: -1 } : sort === 'newest' ? { createdAt: -1, _id: -1 } : sort === 'oldest' ? { createdAt: 1, _id: 1 } : { name: 1, _id: 1 };
  const [items, total] = await Promise.all([Cosmetic.find().sort(sortBy).skip((page - 1) * limit).limit(limit).lean(), Cosmetic.countDocuments()]);
  res.json({ data: { items, page, limit, total } });
});
adminCosmeticRouter.post('/cosmetics', async (req, res) => {
  const parsed = cosmeticSchema.extend({ reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues.map((i) => i.message).join(' ') } });
  const { reason, ...data } = parsed.data;
  const item = await Cosmetic.create({ ...data, releaseAt: data.releaseAt ? new Date(data.releaseAt) : undefined, expiresAt: data.expiresAt ? new Date(data.expiresAt) : undefined });
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'cosmetic.create', target: item.cosmeticId, reason, after: { name: item.name, description: item.description, category: item.category, coinPrice: item.coinPrice, rarity: item.rarity, available: item.available, releaseAt: item.releaseAt, expiresAt: item.expiresAt, limitedEdition: item.limitedEdition, displayOrder: item.displayOrder }, requestId: req.get('x-request-id') || '' });
  res.status(201).json({ data: { item } });
});
adminCosmeticRouter.patch('/cosmetics/:id', async (req, res) => {
  const parsed = cosmeticSchema.partial().omit({ cosmeticId: true }).extend({ reason: z.string().trim().min(8).max(500) }).strict().refine((value) => Object.keys(value).some((key) => key !== 'reason')).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues.map((i) => i.message).join(' ') } });
  const before = await Cosmetic.findOne({ cosmeticId: req.params.id });
  if (!before) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Cosmetic was not found.' } });
  const { reason, ...changes } = parsed.data;
  const item = await Cosmetic.findOneAndUpdate({ cosmeticId: req.params.id }, { $set: { ...changes, ...(changes.releaseAt ? { releaseAt: new Date(changes.releaseAt) } : {}), ...(changes.expiresAt ? { expiresAt: new Date(changes.expiresAt) } : {}) } }, { new: true, runValidators: true });
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'cosmetic.update', target: req.params.id, reason, before: { name: before.name, description: before.description, category: before.category, coinPrice: before.coinPrice, rarity: before.rarity, available: before.available, releaseAt: before.releaseAt, expiresAt: before.expiresAt, limitedEdition: before.limitedEdition, displayOrder: before.displayOrder }, after: { name: item?.name, description: item?.description, category: item?.category, coinPrice: item?.coinPrice, rarity: item?.rarity, available: item?.available, releaseAt: item?.releaseAt, expiresAt: item?.expiresAt, limitedEdition: item?.limitedEdition, displayOrder: item?.displayOrder }, requestId: req.get('x-request-id') || '' });
  res.json({ data: { item } });
});
