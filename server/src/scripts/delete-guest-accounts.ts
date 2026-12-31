import mongoose from 'mongoose';
import { env } from '../config/env.js';

const confirmationFlag = '--confirm-delete-guest-accounts';
if (!process.argv.includes(confirmationFlag)) {
  throw new Error(`Pass ${confirmationFlag} to permanently delete legacy guest accounts and their player data.`);
}

const playerCollections = [
  'player_sessions',
  'player_identities',
  'player_email_identities',
  'player_email_otp_challenges',
  'player_progress',
  'coin_wallets',
  'coin_transactions',
  'player_inventory',
  'purchases',
  'entitlements',
  'redemptions',
  'migration_records',
  'synchronization_events',
  'player_achievements',
  'reward_claims',
  'analytics_events',
  'giveaway_participants',
];

function connectionDiagnostics(error: unknown): string[] {
  const details: string[] = [];
  const visited = new Set<object>();
  const queue: unknown[] = [error];

  while (queue.length && details.length < 5) {
    const current = queue.shift();
    if (!current || typeof current !== 'object' || visited.has(current)) continue;
    visited.add(current);

    const value = current as Record<string, unknown>;
    const name = typeof value.name === 'string' ? value.name : undefined;
    const code = typeof value.code === 'string' ? value.code : undefined;
    const message = typeof value.message === 'string' ? value.message : undefined;
    if (message && (code || name !== 'MongooseServerSelectionError')) {
      const safeMessage = message
        .replace(/mongodb(?:\+srv)?:\/\/[^\s"']+/gi, '[redacted MongoDB URI]')
        .replace(/\s+/g, ' ')
        .slice(0, 240);
      details.push([name, code, safeMessage].filter(Boolean).join(': '));
    }

    for (const key of ['cause', 'reason', 'error', 'errors']) {
      const child = value[key];
      if (child instanceof Map) queue.push(...child.values());
      else if (Array.isArray(child)) queue.push(...child);
      else if (child && typeof child === 'object') queue.push(child);
    }

    const servers = (value.reason as Record<string, unknown> | undefined)?.servers;
    if (servers instanceof Map) {
      for (const server of servers.values()) {
        if (!server || typeof server !== 'object') continue;
        const serverValue = server as Record<string, unknown>;
        if (serverValue.error && typeof serverValue.error === 'object') queue.push(serverValue.error);
        const description = serverValue.description;
        if (description && typeof description === 'object') {
          const serverError = (description as Record<string, unknown>).error;
          if (serverError && typeof serverError === 'object') queue.push(serverError);
        }
      }
    }
  }

  return [...new Set(details)];
}

console.info('Connecting to the configured Arrows database for guest cleanup.');
let connected = false;
let deleted = 0;
try {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
  connected = true;
  console.info('Connected. Looking up legacy guest accounts.');
  const players = mongoose.connection.collection('players');
  const legacyGuests = await players.find({ accountType: 'guest' }, { projection: { _id: 1 } }).toArray();
  console.info(`Found ${legacyGuests.length} legacy guest account(s).`);

  let processed = 0;
  for (const guest of legacyGuests) {
    const session = await mongoose.startSession();
    let removed = false;
    try {
      await session.withTransaction(async () => {
        const stillGuest = await players.findOne({ _id: guest._id, accountType: 'guest' }, { session });
        if (!stillGuest) return;
        for (const name of playerCollections) {
          await mongoose.connection.collection(name).deleteMany({ playerId: guest._id }, { session });
        }
        const result = await players.deleteOne({ _id: guest._id, accountType: 'guest' }, { session });
        removed = result.deletedCount === 1;
      });
      if (removed) deleted += 1;
      processed += 1;
      console.info(`Processed ${processed}/${legacyGuests.length}; deleted ${deleted}.`);
    } finally {
      await session.endSession();
    }
  }

  console.info(`Deleted ${deleted} legacy guest account(s) and associated player data.`);
} catch (error) {
  if (!connected) console.error('Could not connect to the configured database. No guest accounts were changed.');
  else console.error(`Cleanup stopped after deleting ${deleted} legacy guest account(s).`);
  console.error(`Failure type: ${error instanceof Error ? error.name : 'unknown'}`);
  if (!connected) {
    const diagnostics = connectionDiagnostics(error);
    if (diagnostics.length) {
      console.error('Connection details (MongoDB URIs are redacted):');
      for (const detail of diagnostics) console.error(`- ${detail}`);
    }
  }
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
