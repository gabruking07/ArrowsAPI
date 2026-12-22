import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, open, readFile, realpath, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import mongoose from 'mongoose';

const { BSON, MongoClient } = mongoose.mongo;
const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
const collections = JSON.parse(await readFile(new URL('./migration-collections.json', import.meta.url), 'utf8'));
const sourceConfig = {
  arrows: { uri: 'ARROWS_MIGRATION_MONGO_URI', database: 'arrows_prod' },
  admin: { uri: 'ADMIN_MIGRATION_MONGO_URI', database: 'kenoratech_admin_prod' },
};
const arrowsPlayerReferences = [
  'ad_reward_sessions', 'analytics_consent', 'analytics_events', 'coin_transactions', 'coin_wallets', 'entitlements',
  'gameplay_completions', 'gameplay_risk_signals', 'giveaway_participants', 'migration_records', 'player_achievements',
  'player_email_identities', 'player_email_otp_challenges', 'player_identities', 'player_inventory', 'player_progress',
  'player_sessions', 'purchases', 'redemptions', 'reward_claims', 'synchronization_events', 'verified_player_progress',
];
const relationships = {
  arrows: [
    ...arrowsPlayerReferences.map((source) => [source, 'playerId', 'players']),
    ...['entitlements', 'play_billing_jobs', 'play_voided_purchases'].map((source) => [source, 'purchaseId', 'purchases']),
    ['giveaway_participants', 'giveawayId', 'giveaways'],
    ['redemptions', 'codeId', 'redeem_codes'],
  ],
  admin: [
    ['admin_sessions', 'adminId', 'admin_accounts'],
    ['admin_account_tokens', 'adminId', 'admin_accounts'],
  ],
};
const maximumBsonBytes = 16 * 1024 * 1024;
const firestoreChunkBytes = 640 * 1024;
const digestPattern = /^[a-f0-9]{64}$/;
const snapshotPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const archiveName = (collection) => sha256(collection) + '.ndjson';
const canonical = (value) => BSON.EJSON.stringify(value, { relaxed: false });

export function describeBson(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 5 || bytes.length > maximumBsonBytes || bytes.readInt32LE(0) !== bytes.length) {
    throw new Error('Invalid BSON document size.');
  }
  const value = BSON.deserialize(bytes, { promoteValues: false, promoteLongs: false });
  if (!Object.hasOwn(value, '_id')) throw new Error('Source document has no _id.');
  return {
    key: sha256(canonical({ _id: value._id })),
    hash: sha256(bytes),
    size: bytes.length,
    fields: Object.keys(value),
  };
}

async function sourceConnection(scope) {
  if (!Object.hasOwn(sourceConfig, scope)) throw new Error('Source must be arrows or admin.');
  const config = sourceConfig[scope];
  const uri = process.env[config.uri];
  if (!uri) throw new Error('Set ' + config.uri + ' to a read-only MongoDB connection URI.');
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000, retryWrites: false });
  return { client, database: client.db(config.database), config };
}

export async function auditSource(database, scope) {
  const listed = await database.listCollections({}, { nameOnly: true, maxTimeMS: 10000 }).toArray();
  const observed = [];
  for (const entry of listed.sort((a, b) => a.name.localeCompare(b.name))) {
    const data = { name: entry.name, type: entry.type, hasSchema: collections[scope].includes(entry.name) };
    if (entry.type === 'collection' || entry.type === 'timeseries') {
      data.estimatedCount = await database.collection(entry.name).estimatedDocumentCount({ maxTimeMS: 15000 });
    }
    observed.push(data);
  }
  const names = new Set(listed.map(({ name }) => name));
  return { scope, observed, absentSchemaCollections: collections[scope].filter((name) => !names.has(name)) };
}

export async function snapshotSource(client, database, scope, directory) {
  const parent = await realpath(dirname(resolve(directory)));
  const location = join(parent, relative(dirname(resolve(directory)), resolve(directory)));
  const workspaceFolders = [projectRoot, resolve(projectRoot, '..', 'KenoraTech Admin')];
  if (workspaceFolders.some((root) => {
    const path = relative(root, location);
    return !path || (path !== '..' && !path.startsWith('..' + sep) && !path.includes(':'));
  })) throw new Error('Use a private snapshot directory outside both Git repositories.');

  await mkdir(location, { mode: 0o700 });
  const manifest = { version: 1, snapshotId: randomUUID(), scope, database: database.databaseName, startedAt: new Date().toISOString(), collections: [] };
  const session = client.startSession({ snapshot: true });
  try {
    const listed = await database.listCollections({}, { nameOnly: false, maxTimeMS: 10000 }).toArray();
    for (const entry of listed.sort((a, b) => a.name.localeCompare(b.name))) {
      if (!['collection', 'view', 'timeseries'].includes(entry.type)) {
        throw new Error('Unsupported MongoDB collection type: ' + entry.type);
      }
      const metadata = { name: entry.name, type: entry.type, knownSchema: collections[scope].includes(entry.name), options: canonical(entry.options ?? {}) };
      if (entry.type === 'view') {
        manifest.collections.push(metadata);
        continue;
      }

      const collection = database.collection(entry.name);
      const indexes = canonical(await collection.indexes());
      const expectedCount = await collection.countDocuments({}, { session, maxTimeMS: 60000 });
      const file = archiveName(entry.name);
      const handle = await open(join(location, file), 'wx', 0o600);
      const digest = createHash('sha256');
      const fields = new Set();
      let count = 0;
      try {
        const cursor = collection.find({}, { session, raw: true, sort: { _id: 1 }, batchSize: 100 });
        for await (const bytes of cursor) {
          const record = describeBson(bytes);
          for (const field of record.fields) fields.add(field);
          const line = JSON.stringify({ key: record.key, hash: record.hash, bson: bytes.toString('base64') }) + '\n';
          await handle.writeFile(line, 'utf8');
          digest.update(line);
          count += 1;
        }
        await handle.sync();
      } finally {
        await handle.close();
      }
      if (count !== expectedCount) throw new Error('Snapshot document count differs from MongoDB for ' + entry.name + '.');
      manifest.collections.push({ ...metadata, indexes, file, count, digest: digest.digest('hex'), fields: [...fields].sort() });
    }
    const initial = listed.map(({ name, type, options }) => canonical({ name, type, options })).sort();
    const final = (await database.listCollections({}, { nameOnly: false, maxTimeMS: 10000 }).toArray())
      .map(({ name, type, options }) => canonical({ name, type, options })).sort();
    if (JSON.stringify(initial) !== JSON.stringify(final)) throw new Error('Collection metadata changed during the snapshot. Restart the export.');
    manifest.completedAt = new Date().toISOString();
    await validateContent(location, manifest);
    await writeFile(join(location, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    return summary(manifest);
  } finally {
    await session.endSession();
  }
}

async function readManifest(directory) {
  const bytes = await readFile(join(directory, 'manifest.json'));
  const manifest = JSON.parse(bytes.toString('utf8'));
  if (manifest.version !== 1 || !snapshotPattern.test(manifest.snapshotId) || !Object.hasOwn(sourceConfig, manifest.scope)
      || !manifest.completedAt || !Array.isArray(manifest.collections)) throw new Error('Invalid or incomplete snapshot manifest.');
  const names = new Set();
  for (const entry of manifest.collections) {
    if (typeof entry.name !== 'string' || !entry.name || names.has(entry.name)) throw new Error('Invalid collection name in manifest.');
    names.add(entry.name);
    if (entry.type === 'view') continue;
    if (!['collection', 'timeseries'].includes(entry.type) || entry.file !== archiveName(entry.name)
        || !Number.isSafeInteger(entry.count) || entry.count < 0 || !digestPattern.test(entry.digest)) {
      throw new Error('Invalid archive metadata for ' + entry.name + '.');
    }
  }
  return { manifest, manifestDigest: sha256(bytes) };
}

async function scanCollection(directory, entry, visit) {
  const input = createReadStream(join(directory, entry.file));
  const digest = createHash('sha256');
  input.on('data', (part) => digest.update(part));
  const lines = createInterface({ input, crlfDelay: Infinity });
  let count = 0;
  const keys = new Set();
  try {
    for await (const line of lines) {
      if (line.length > Math.ceil(maximumBsonBytes / 3) * 4 + 200) throw new Error('Archive record exceeds MongoDB document limit.');
      const record = JSON.parse(line);
      if (typeof record.bson !== 'string') throw new Error('Missing BSON payload.');
      const bytes = Buffer.from(record.bson, 'base64');
      const actual = describeBson(bytes);
      if (bytes.toString('base64') !== record.bson || actual.key !== record.key || actual.hash !== record.hash || keys.has(actual.key)) {
        throw new Error('Corrupt or duplicate record in ' + entry.name + '.');
      }
      keys.add(actual.key);
      count += 1;
      if (visit) await visit(actual, bytes);
    }
    if (entry.count !== count || entry.digest !== digest.digest('hex')) throw new Error('Count or checksum mismatch in ' + entry.name + '.');
  } finally {
    lines.close();
    input.destroy();
  }
}

async function validateContent(directory, manifest) {
  for (const entry of manifest.collections) {
    if (entry.type !== 'view') await scanCollection(directory, entry);
  }
}

function summary(manifest) {
  return {
    snapshotId: manifest.snapshotId,
    scope: manifest.scope,
    collections: manifest.collections.map(({ name, type, count, knownSchema, fields }) => ({ name, type, count, knownSchema, fields })),
    records: manifest.collections.reduce((total, collection) => total + (collection.count ?? 0), 0),
  };
}

export async function verifyArchive(directory) {
  const { manifest } = await readManifest(directory);
  await validateContent(directory, manifest);
  return summary(manifest);
}

export async function checkSnapshotRestore(directory, endpoint) {
  if (!endpoint) throw new Error('Set ARROWS_RESTORE_CHECK_MONGO_URI to an isolated, local MongoDB instance.');
  const target = new URL(endpoint);
  if (target.protocol !== 'mongodb:' || !['127.0.0.1', '[::1]'].includes(target.hostname)
      || (target.pathname && target.pathname !== '/') || target.username || target.password || target.search || target.hash) {
    throw new Error('Restore checks require a plain loopback MongoDB URL without credentials, options or a database name.');
  }
  const { manifest } = await readManifest(directory);
  await validateContent(directory, manifest);
  for (const entry of manifest.collections) {
    if (!['view', 'collection'].includes(entry.type) || typeof entry.options !== 'string'
        || (entry.type === 'collection' && typeof entry.indexes !== 'string')) {
      throw new Error('Restore rehearsal needs complete collection or view metadata for ' + entry.name + '.');
    }
  }

  const client = new MongoClient(target.href, { directConnection: true, retryWrites: false, serverSelectionTimeoutMS: 5000 });
  const scratchName = 'restore_check_' + randomUUID().replaceAll('-', '');
  const database = client.db(scratchName);
  const viewCatalog = manifest.collections.find(({ name }) => name === 'system.views');
  let scratchConfirmedEmpty = false;
  try {
    if ((await database.listCollections({}, { nameOnly: true }).toArray()).length) throw new Error('The generated restore database already exists.');
    scratchConfirmedEmpty = true;
    for (const entry of manifest.collections) {
      if (entry.type !== 'collection' || entry.name === 'system.views') continue;
      const collection = await database.createCollection(entry.name, BSON.EJSON.parse(entry.options));
      let batch = [];
      let batchBytes = 0;
      await scanCollection(directory, entry, async (_record, bytes) => {
        if (batchBytes + bytes.length > 8 * 1024 * 1024 && batch.length) {
          await collection.insertMany(batch);
          batch = [];
          batchBytes = 0;
        }
        batch.push(BSON.deserialize(bytes, { promoteValues: false, bsonRegExp: true }));
        batchBytes += bytes.length;
      });
      if (batch.length) await collection.insertMany(batch);

      const restored = collection.find({}, { raw: true, sort: { _id: 1 }, batchSize: 100 });
      try {
        await scanCollection(directory, entry, async (_record, bytes) => {
          const actual = await restored.next();
          if (!Buffer.isBuffer(actual) || !actual.equals(bytes)) {
            throw new Error('Restored BSON differs from the snapshot for ' + entry.name + '.');
          }
        });
        if (await restored.hasNext()) throw new Error('The restore contains extra documents in ' + entry.name + '.');
      } finally { await restored.close(); }

      // Verify document contents before enabling TTL indexes on historical data.
      const indexes = BSON.EJSON.parse(entry.indexes);
      const secondaryIndexes = indexes.filter((index) => index.name !== '_id_').map(({ ns: _namespace, ...index }) => index);
      if (secondaryIndexes.length) await collection.createIndexes(secondaryIndexes);
      const actualIndexes = await collection.indexes();
      if (indexes.length !== actualIndexes.length || indexes.some((index) => {
        const actual = actualIndexes.find(({ name }) => name === index.name);
        return !actual || Object.entries(index).some(([field, value]) => field !== 'ns' && !isDeepStrictEqual(actual[field], value));
      })) throw new Error('Restored indexes differ from the snapshot for ' + entry.name + '.');
    }

    for (const entry of manifest.collections.filter(({ type }) => type === 'view')) {
      await database.createCollection(entry.name, BSON.EJSON.parse(entry.options));
    }
    if (viewCatalog) {
      // MongoDB owns this collection. Creating views regenerates their catalog
      // records with the scratch database prefix in each identifier.
      const collection = database.collection(viewCatalog.name);
      await scanCollection(directory, viewCatalog, async (_record, bytes) => {
        const source = BSON.deserialize(bytes, { promoteValues: false, bsonRegExp: true });
        const sourcePrefix = manifest.database + '.';
        if (typeof source._id !== 'string' || !source._id.startsWith(sourcePrefix)) {
          throw new Error('The archived view catalog contains an unexpected view identifier.');
        }
        const restoredId = scratchName + '.' + source._id.slice(sourcePrefix.length);
        const actual = await collection.findOne({ _id: restoredId }, { raw: true });
        if (!Buffer.isBuffer(actual) || !actual.equals(BSON.serialize({ ...source, _id: restoredId }))) {
          throw new Error('Restored view definitions differ from the snapshot.');
        }
      });
      if (await collection.countDocuments() !== viewCatalog.count) throw new Error('The restored view catalog count differs from the snapshot.');
    }
    const restoredCatalog = await database.listCollections({}, { nameOnly: false }).toArray();
    if (restoredCatalog.length !== manifest.collections.length || manifest.collections.some((entry) => {
      const actual = restoredCatalog.find(({ name }) => name === entry.name);
      return !actual || actual.type !== entry.type || !isDeepStrictEqual(BSON.EJSON.parse(entry.options), actual.options ?? {});
    })) throw new Error('Restored collection metadata differs from the snapshot.');
    return { ...summary(manifest), restore: 'verified' };
  } finally {
    try {
      if (scratchConfirmedEmpty) await database.dropDatabase();
    } finally { await client.close(); }
  }
}

export async function compareArchives(baselineDirectory, candidateDirectory) {
  const [{ manifest: baseline }, { manifest: candidate }] = await Promise.all([
    readManifest(baselineDirectory), readManifest(candidateDirectory),
  ]);
  if (baseline.scope !== candidate.scope || baseline.database !== candidate.database) {
    throw new Error('Both snapshots must come from the same database.');
  }
  const earlier = new Map(baseline.collections.map((entry) => [entry.name, entry]));
  const later = new Map(candidate.collections.map((entry) => [entry.name, entry]));
  const names = [...new Set([...earlier.keys(), ...later.keys()])].sort();
  const rows = [];
  for (const name of names) {
    const before = earlier.get(name);
    const after = later.get(name);
    const previous = new Map();
    const row = { name, inserted: 0, updated: 0, deleted: 0, unchanged: 0,
      metadataChanged: before?.type !== after?.type || before?.options !== after?.options || before?.indexes !== after?.indexes };
    if (before && before.type !== 'view') {
      await scanCollection(baselineDirectory, before, ({ key, hash }) => previous.set(key, hash));
    }
    if (after && after.type !== 'view') {
      await scanCollection(candidateDirectory, after, ({ key, hash }) => {
        if (!previous.has(key)) row.inserted += 1;
        else if (previous.get(key) !== hash) row.updated += 1;
        else row.unchanged += 1;
        previous.delete(key);
      });
    }
    row.deleted = previous.size;
    rows.push(row);
  }
  return {
    scope: baseline.scope, database: baseline.database,
    baseline: baseline.snapshotId, candidate: candidate.snapshotId,
    identical: rows.every(({ inserted, updated, deleted, metadataChanged }) => !inserted && !updated && !deleted && !metadataChanged),
    collections: rows,
  };
}

export async function auditRelationships(directory) {
  const { manifest } = await readManifest(directory);
  const entries = new Map(manifest.collections.filter(({ type }) => type !== 'view').map((entry) => [entry.name, entry]));
  const mapping = relationships[manifest.scope];
  const targets = new Map();
  for (const target of new Set(mapping.map(([, , name]) => name))) {
    const keys = new Set();
    const entry = entries.get(target);
    if (entry) await scanCollection(directory, entry, ({ key }) => keys.add(key));
    targets.set(target, keys);
  }

  const rows = [];
  for (const [source, field, target] of mapping) {
    const entry = entries.get(source);
    if (!entry) continue;
    const row = { source, field, target, linked: 0, absent: 0, invalidType: 0, unresolved: 0 };
    await scanCollection(directory, entry, (_record, bytes) => {
      const reference = BSON.deserialize(bytes, { promoteValues: false })[field];
      if (reference === null || reference === undefined) row.absent += 1;
      else if (!(reference instanceof BSON.ObjectId)) row.invalidType += 1;
      else if (targets.get(target).has(sha256(canonical({ _id: reference })))) row.linked += 1;
      else row.unresolved += 1;
    });
    rows.push(row);
  }
  return { scope: manifest.scope, snapshotId: manifest.snapshotId, relationships: rows };
}

export function requireEmulator(projectId, endpoint) {
  if (!/^demo-[a-z0-9-]{1,24}$/.test(projectId ?? '') || !/^(?:127\.0\.0\.1|localhost|\[::1\]):[1-9]\d{0,4}$/.test(endpoint ?? '')) {
    throw new Error('Staging requires a demo project ID and a loopback FIRESTORE_EMULATOR_HOST.');
  }
}

async function verifyStoredRecord(recordRef, observed, bytes) {
  const collection = recordRef.collection('bsonChunks');
  let offset = 0;
  let index = 0;
  for await (const chunk of collection.orderBy('index').stream()) {
    const content = chunk.get('bytes');
    const expected = bytes.subarray(offset, offset + firestoreChunkBytes);
    if (chunk.id !== String(index) || chunk.get('index') !== index || !expected.length || !Buffer.isBuffer(content) || !expected.equals(content)) {
      throw new Error('Firestore BSON chunk does not match the snapshot.');
    }
    offset += content.length;
    index += 1;
  }
  const stored = await recordRef.get();
  if (!stored.exists || stored.get('hash') !== observed.hash || stored.get('size') !== bytes.length
      || stored.get('chunks') !== index || offset !== bytes.length) throw new Error('Firestore record is missing or does not match the snapshot.');
}

async function stageRecord(recordRef, database, observed, bytes) {
  const stored = await recordRef.get();
  if (stored.exists) {
    await verifyStoredRecord(recordRef, observed, bytes);
    return;
  }

  let index = 0;
  let batch = database.batch();
  for (let offset = 0; offset < bytes.length; offset += firestoreChunkBytes) {
    batch.set(recordRef.collection('bsonChunks').doc(String(index)), { index, bytes: bytes.subarray(offset, offset + firestoreChunkBytes) });
    index += 1;
    if (index % 8 === 0) {
      await batch.commit();
      batch = database.batch();
    }
  }
  batch.set(recordRef, { hash: observed.hash, size: observed.size, chunks: index });
  await batch.commit();
}

async function withEmulator(projectId, task) {
  requireEmulator(projectId, process.env.FIRESTORE_EMULATOR_HOST);
  const [{ initializeApp, deleteApp }, { getFirestore }] = await Promise.all([
    import('firebase-admin/app'), import('firebase-admin/firestore'),
  ]);
  const app = initializeApp({ projectId }, 'migration-' + randomUUID());
  const database = getFirestore(app);
  try {
    return await task(database);
  } finally {
    try { await database.terminate(); }
    finally { await deleteApp(app); }
  }
}

async function stageOrReconcile(directory, projectId, write) {
  requireEmulator(projectId, process.env.FIRESTORE_EMULATOR_HOST);
  const { manifest, manifestDigest } = await readManifest(directory);
  await validateContent(directory, manifest);
  return withEmulator(projectId, async (database) => {
    const run = database.collection('migrationRecords').doc(manifest.snapshotId);
    if (write) {
      await database.runTransaction(async (tx) => {
        const current = await tx.get(run);
        if (current.exists && current.get('manifestDigest') !== manifestDigest) throw new Error('Snapshot ID belongs to a different manifest.');
        if (current.exists) tx.update(run, { state: 'staging' });
        else tx.create(run, { manifestDigest, scope: manifest.scope, state: 'staging', startedAt: new Date() });
      });
    }
    const active = await run.get();
    if (active.get('manifestDigest') !== manifestDigest || (!write && active.get('state') !== 'verified')) {
      throw new Error('No completed stage exists for this exact snapshot manifest.');
    }

    const targetCollections = run.collection('sourceCollections');
    for (const entry of manifest.collections) {
      const collectionDoc = targetCollections.doc(sha256(entry.name));
      if (write) {
        await collectionDoc.set({ name: entry.name, type: entry.type, count: entry.count ?? 0 });
      }
      const stored = await collectionDoc.get();
      if (!stored.exists || stored.get('name') !== entry.name || stored.get('type') !== entry.type || stored.get('count') !== (entry.count ?? 0)) {
        throw new Error('Missing or conflicting Firestore collection metadata.');
      }
      const records = collectionDoc.collection('sourceRecords');
      if (entry.type !== 'view') {
        await scanCollection(directory, entry, async (observed, bytes) => {
          const target = records.doc(observed.key);
          if (write) await stageRecord(target, database, observed, bytes);
          await verifyStoredRecord(target, observed, bytes);
        });
      }
      if ((await records.count().get()).data().count !== (entry.count ?? 0)) throw new Error('Firestore record count mismatch.');
    }
    if ((await targetCollections.count().get()).data().count !== manifest.collections.length) throw new Error('Firestore collection count mismatch.');
    if (write) await run.update({ state: 'verified', verifiedAt: new Date() });
    return { ...summary(manifest), stage: 'verified', projectId };
  });
}

async function seedPlayerUids(directory, projectId) {
  await stageOrReconcile(directory, projectId, false);
  const { manifest, manifestDigest } = await readManifest(directory);
  const players = manifest.collections.find(({ name, type }) => name === 'players' && type === 'collection');
  if (manifest.scope !== 'arrows' || !players) throw new Error('An Arrows snapshot containing players is required.');

  function legacyId(bytes) {
    const { _id } = BSON.deserialize(bytes, { promoteValues: false });
    if (!(_id instanceof BSON.ObjectId)) throw new Error('Every Arrows player must have a MongoDB ObjectId.');
    return _id.toHexString();
  }
  await scanCollection(directory, players, (_record, bytes) => { legacyId(bytes); });
  const { reserveLegacyUid } = await import('../dist/server/src/modules/players/play-games-identity.js');
  return withEmulator(projectId, async (database) => {
    const run = database.collection('migrationRecords').doc(manifest.snapshotId);
    await database.runTransaction(async (tx) => {
      const snapshot = await tx.get(run);
      if (snapshot.get('state') !== 'verified' || snapshot.get('manifestDigest') !== manifestDigest) {
        throw new Error('The matching raw snapshot must be staged and verified first.');
      }
      tx.update(run, { playerUidState: 'seeding' });
    });
    let seeded = 0;
    await scanCollection(directory, players, async (_record, bytes) => {
      const link = await reserveLegacyUid(database, legacyId(bytes));
      const user = await database.collection('users').doc(link.uid).get();
      if (user.get('uid') !== link.uid) throw new Error('An existing player mapping has no matching user record.');
      seeded += 1;
    });
    await run.update({ playerUidState: 'verified', playerUidCount: seeded, playerUidVerifiedAt: new Date() });
    return { snapshotId: manifest.snapshotId, projectId, playerUids: seeded };
  });
}

const playerStateCollections = {
  players: [],
  player_progress: ['state', 'reportedProgress'],
  verified_player_progress: ['state', 'verifiedProgress'],
  coin_wallets: ['state', 'wallet'],
  player_inventory: ['inventory'],
  player_achievements: ['achievements'],
  entitlements: ['entitlements'],
};

const gameStateCollections = {
  ...playerStateCollections,
  analytics_consent: ['state', 'analyticsConsent'],
  achievements: 'achievements',
  ad_reward_sessions: 'adRewardSessions',
  analytics_events: 'analyticsEvents',
  audit_logs: 'auditLogs',
  coin_packages: 'coinPackages',
  coin_transactions: 'coinTransactions',
  configuration_drafts: 'configurationDrafts',
  configuration_versions: 'configurationVersions',
  cosmetics: 'cosmetics',
  daily_rewards: 'dailyRewards',
  database_migrations: 'databaseMigrations',
  game_configurations: 'configuration',
  gameplay_completions: 'gameplayCompletions',
  gameplay_risk_signals: 'gameplayRiskSignals',
  giveaway_participants: 'giveawayParticipants',
  giveaways: 'giveaways',
  migration_records: 'legacyImportRecords',
  play_billing_jobs: 'playBillingJobs',
  play_notifications: 'playNotifications',
  play_reconciliation_state: 'playReconciliationState',
  play_voided_purchases: 'playVoidedPurchases',
  player_email_identities: 'playerEmailIdentities',
  player_email_otp_challenges: 'playerEmailChallenges',
  player_email_otp_cooldowns: 'playerEmailCooldowns',
  player_identities: 'legacyPlayerIdentities',
  player_sessions: 'playerSessions',
  purchases: 'purchases',
  redeem_codes: 'redeemCodes',
  redemptions: 'redemptions',
  reward_claims: 'rewardClaims',
  service_nonces: 'serviceNonces',
  synchronization_events: 'synchronizationEvents',
  system_settings: 'systemSettings',
};

function requireProjectionCoverage(manifest, destinations) {
  const unsupported = manifest.collections.filter(({ name, type }) => type !== 'collection' || !Object.hasOwn(destinations, name));
  if (unsupported.length) {
    throw new Error('Resolve unsupported source collections before staging: ' + unsupported.map(({ name, type }) => `${name} (${type})`).join(', '));
  }
}

function normalizeProjection(value, Timestamp) {
  if (value === null || ['string', 'boolean'].includes(typeof value)) return value;
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (!Number.isInteger(value) || Number.isSafeInteger(value)) return value;
  }
  if (value instanceof BSON.ObjectId) return value.toHexString();
  if (value instanceof Date && Number.isFinite(value.getTime())) return Timestamp.fromDate(value);
  if (Array.isArray(value)) return value.map((field) => normalizeProjection(field, Timestamp));
  if (value && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([key, field]) => [key, normalizeProjection(field, Timestamp)]));
  }
  throw new Error('A field needs an explicit BSON conversion. Its original bytes are in the archive.');
}

async function verifyProjection(database, ref, expected) {
  await database.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    if (!existing.exists) tx.create(ref, expected);
    else if (existing.get('sourceHash') !== expected.sourceHash) throw new Error('Duplicate or conflicting projected record.');
  });
  const actual = await ref.get();
  if (actual.get('uid') !== expected.uid || actual.get('legacyId') !== expected.legacyId
      || actual.get('sourceHash') !== expected.sourceHash || !isDeepStrictEqual(actual.get('source'), expected.source)) {
    throw new Error('Projected values differ from the source archive.');
  }
}

async function verifyProjectionCount(collection, expected) {
  const { count } = (await collection.count().get()).data();
  if (count !== expected) throw new Error('The projected document count differs from the snapshot in ' + collection.id + '.');
}

async function stageArrowsState(directory, projectId, wholeGame) {
  const { manifest, manifestDigest } = await readManifest(directory);
  if (manifest.scope !== 'arrows') throw new Error('Game and player state staging require an Arrows snapshot.');
  const destinations = wholeGame ? gameStateCollections : playerStateCollections;
  const stateKey = wholeGame ? 'gameState' : 'playerState';
  if (wholeGame) requireProjectionCoverage(manifest, destinations);
  await stageOrReconcile(directory, projectId, false);
  const { Timestamp } = await import('firebase-admin/firestore');
  return withEmulator(projectId, async (database) => {
    const run = database.collection('migrationRecords').doc(manifest.snapshotId);
    await database.runTransaction(async (tx) => {
      const snapshot = await tx.get(run);
      if (snapshot.get('state') !== 'verified' || snapshot.get('manifestDigest') !== manifestDigest
          || snapshot.get('playerUidState') !== 'verified') {
        throw new Error('Verify the archive and seed player UIDs before staging player state.');
      }
      tx.update(run, { [stateKey]: 'staging' });
    });
    const game = run.collection('operationalGames').doc('arrows');
    const counts = {};
    const nestedCounts = new Map();
    const uidsByLegacyId = new Map();
    for (const [name, destination] of Object.entries(destinations)) {
      const entry = manifest.collections.find((item) => item.name === name && item.type === 'collection');
      if (!entry) continue;
      let count = 0;
      await scanCollection(directory, entry, async ({ hash, key: recordKey }, bytes) => {
        const raw = BSON.deserialize(bytes);
        const recordId = raw._id instanceof BSON.ObjectId ? raw._id.toHexString() : recordKey;
        const source = normalizeProjection(raw, Timestamp);
        if (typeof destination === 'string') {
          await verifyProjection(database, game.collection(destination).doc(recordId), { legacyId: recordId, sourceHash: hash, source });
          count += 1;
          return;
        }
        const [section, key] = destination;
        const legacy = section ? raw.playerId : raw._id;
        if (!(legacy instanceof BSON.ObjectId)) throw new Error('Unexpected player reference in ' + name + '.');
        const legacyId = legacy.toHexString();
        if (!section && !uidsByLegacyId.has(legacyId)) {
          const link = await database.collection('identityLinks').doc('legacy-arrows-' + legacyId).get();
          if (link.get('legacyPlayerId') !== legacyId || link.get('gameId') !== 'arrows'
              || typeof link.get('uid') !== 'string' || !snapshotPattern.test(link.get('uid'))) {
            throw new Error('Missing or invalid player UID mapping.');
          }
          uidsByLegacyId.set(legacyId, link.get('uid'));
        }
        const uid = uidsByLegacyId.get(legacyId);
        if (!uid) throw new Error('Player state has no matching player in this snapshot.');
        const player = game.collection('players').doc(uid);
        const ref = section ? player.collection(section).doc(key ?? recordId) : player;
        const expected = { uid, legacyId, sourceHash: hash, source };
        await verifyProjection(database, ref, expected);
        if (wholeGame && section) nestedCounts.set(ref.parent.path, (nestedCounts.get(ref.parent.path) ?? 0) + 1);
        count += 1;
      });
      counts[name] = count;
    }
    if (wholeGame) {
      await verifyProjectionCount(game.collection('players'), counts.players ?? 0);
      for (const [name, destination] of Object.entries(destinations)) {
        if (typeof destination === 'string') await verifyProjectionCount(game.collection(destination), counts[name] ?? 0);
      }
      const sections = new Set(Object.values(destinations).filter((destination) => Array.isArray(destination)).map(([section]) => section).filter(Boolean));
      const { readFirestorePlayerCloudSnapshot } = await import('../dist/server/src/modules/players/firestore-cloud-snapshot.js');
      for (const [legacyId, uid] of uidsByLegacyId) {
        for (const section of sections) {
          const collection = game.collection('players').doc(uid).collection(section);
          await verifyProjectionCount(collection, nestedCounts.get(collection.path) ?? 0);
        }
        const save = await readFirestorePlayerCloudSnapshot(game, uid, legacyId);
        if (!save) throw new Error('The game API could not read a projected player save.');
      }
    }
    await run.update({ [stateKey]: 'verified', [stateKey + 'Counts']: counts, [stateKey + 'VerifiedAt']: new Date() });
    return { snapshotId: manifest.snapshotId, projectId, [stateKey]: counts };
  });
}

const adminStateCollections = {
  admin_accounts: 'adminUsers',
  admin_account_tokens: 'adminAccountTokens',
  admin_applications: 'adminApplications',
  admin_audit_logs: 'auditLogs',
  admin_email_jobs: 'adminEmailJobs',
  admin_notifications: 'adminNotifications',
  admin_sessions: 'adminSessions',
  admin_system_settings: 'adminSystemSettings',
};

async function stageAdminState(directory, projectId) {
  const { manifest, manifestDigest } = await readManifest(directory);
  if (manifest.scope !== 'admin') throw new Error('Admin state staging requires an admin snapshot.');
  requireProjectionCoverage(manifest, adminStateCollections);
  await stageOrReconcile(directory, projectId, false);
  const { Timestamp } = await import('firebase-admin/firestore');
  return withEmulator(projectId, async (database) => {
    const run = database.collection('migrationRecords').doc(manifest.snapshotId);
    await database.runTransaction(async (tx) => {
      const snapshot = await tx.get(run);
      if (snapshot.get('state') !== 'verified' || snapshot.get('manifestDigest') !== manifestDigest) {
        throw new Error('Verify the admin archive before staging admin state.');
      }
      tx.update(run, { adminState: 'staging' });
    });
    const target = run.collection('operationalAdmin').doc('platform');
    const counts = {};
    for (const entry of manifest.collections) {
      let count = 0;
      const destination = target.collection(adminStateCollections[entry.name]);
      await scanCollection(directory, entry, async ({ hash, key }, bytes) => {
        const raw = BSON.deserialize(bytes);
        const legacyId = raw._id instanceof BSON.ObjectId ? raw._id.toHexString() : key;
        const expected = { legacyId, sourceHash: hash, source: normalizeProjection(raw, Timestamp) };
        await verifyProjection(database, destination.doc(legacyId), expected);
        count += 1;
      });
      counts[entry.name] = count;
    }
    for (const [name, collection] of Object.entries(adminStateCollections)) {
      await verifyProjectionCount(target.collection(collection), counts[name] ?? 0);
    }
    await run.update({ adminState: 'verified', adminStateCounts: counts, adminStateVerifiedAt: new Date() });
    return { snapshotId: manifest.snapshotId, projectId, adminState: counts };
  });
}

async function migrationStatus(snapshotId, projectId) {
  if (!snapshotPattern.test(snapshotId)) throw new Error('Supply the snapshot ID printed by the migration command.');
  return withEmulator(projectId, async (database) => {
    const snapshot = await database.collection('migrationRecords').doc(snapshotId).get();
    if (!snapshot.exists) throw new Error('No migration run exists for this snapshot.');
    const status = {
      snapshotId, projectId, scope: snapshot.get('scope'),
      archive: snapshot.get('state') ?? 'pending',
      playerUids: { state: snapshot.get('playerUidState') ?? 'pending', count: snapshot.get('playerUidCount') ?? 0 },
      playerState: { state: snapshot.get('playerState') ?? 'pending', counts: snapshot.get('playerStateCounts') ?? {} },
      gameState: { state: snapshot.get('gameState') ?? 'pending', counts: snapshot.get('gameStateCounts') ?? {} },
    };
    if (status.scope === 'admin') {
      return { snapshotId, projectId, scope: status.scope, archive: status.archive,
        adminState: { state: snapshot.get('adminState') ?? 'pending', counts: snapshot.get('adminStateCounts') ?? {} } };
    }
    return status;
  });
}

async function main([command, first, second, ...rest]) {
  const withSecondArgument = ['snapshot', 'compare', 'stage', 'reconcile', 'seed-player-uids', 'stage-player-state', 'stage-game-state', 'stage-admin-state', 'status'];
  if (rest.length || !first || !['audit', 'verify', 'relationships', 'restore-check', ...withSecondArgument].includes(command)
      || (withSecondArgument.includes(command) !== Boolean(second))) {
    throw new Error('Usage: audit <arrows|admin> | snapshot <arrows|admin> <directory> | verify|relationships|restore-check <directory> | compare <baseline> <candidate> | stage|reconcile|seed-player-uids|stage-player-state|stage-game-state|stage-admin-state <directory> <demo-project> | status <snapshot-id> <demo-project>');
  }
  if (command === 'verify') return verifyArchive(resolve(first));
  if (command === 'restore-check') return checkSnapshotRestore(resolve(first), process.env.ARROWS_RESTORE_CHECK_MONGO_URI);
  if (command === 'relationships') return auditRelationships(resolve(first));
  if (command === 'compare') return compareArchives(resolve(first), resolve(second));
  if (command === 'seed-player-uids') return seedPlayerUids(resolve(first), second);
  if (command === 'stage-player-state' || command === 'stage-game-state') return stageArrowsState(resolve(first), second, command === 'stage-game-state');
  if (command === 'stage-admin-state') return stageAdminState(resolve(first), second);
  if (command === 'status') return migrationStatus(first, second);
  if (command === 'stage' || command === 'reconcile') return stageOrReconcile(resolve(first), second, command === 'stage');
  const { client, database } = await sourceConnection(first);
  try {
    return command === 'audit' ? await auditSource(database, first) : await snapshotSource(client, database, first, second);
  } finally {
    await client.close();
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    console.log(JSON.stringify(await main(process.argv.slice(2)), null, 2));
  } catch (error) {
    // Driver exceptions can contain connection details. Report class/code only.
    const databaseError = /^(?:Mongo|Firebase|Google|Grpc)/.test(error?.name ?? '') || Number.isInteger(error?.code);
    console.error(databaseError ? 'Datastore operation failed: ' + error.name + ' ' + (error.code ?? '') : error.message);
    process.exitCode = 1;
  }
}
