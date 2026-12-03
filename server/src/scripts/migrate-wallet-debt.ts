import mongoose from 'mongoose';
import { env } from '../config/env.js';
import '../database/models/Operations.js';
import { DatabaseMigration } from '../database/models/Operations.js';
import { Wallet } from '../database/models/Economy.js';

const migrationId = '2026-12-wallet-debt-balance-v1';
const apply = process.argv.includes('--apply');
if (apply && env.NODE_ENV === 'production' && process.env.ARROWS_ALLOW_PRODUCTION_MIGRATIONS !== 'true') throw new Error('Production migration requires ARROWS_ALLOW_PRODUCTION_MIGRATIONS=true after a verified backup and maintenance window.');
await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
try {
  const existing = await DatabaseMigration.exists({ migrationId });
  const missing = await Wallet.countDocuments({ debtBalance: { $exists: false } });
  console.info(JSON.stringify({ migrationId, mode: apply ? 'apply' : 'dry_run', alreadyApplied: Boolean(existing), walletsToUpdate: existing ? 0 : missing, writesPerformed: false }));
  if (apply && !existing) {
    await Wallet.updateMany({ debtBalance: { $exists: false } }, { $set: { debtBalance: 0 } });
    await DatabaseMigration.create({ migrationId, description: 'Initialize coin wallet recovery debt balances to zero.' });
    console.info(JSON.stringify({ migrationId, applied: true, walletsUpdated: missing }));
  }
} finally { await mongoose.disconnect(); }
