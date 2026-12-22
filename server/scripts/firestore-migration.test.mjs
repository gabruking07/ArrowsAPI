import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { auditRelationships, checkSnapshotRestore, compareArchives, describeBson, requireEmulator, snapshotSource, verifyArchive } from './firestore-migration.mjs';

const run = promisify(execFile);
const cli = fileURLToPath(new URL('./firestore-migration.mjs', import.meta.url));
const { BSON, MongoClient } = mongoose.mongo;
const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT || 'demo-kenoratech-gaming';
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function tempArchive(context) {
  const root = resolve(tmpdir());
  const directory = await mkdtemp(join(root, 'arrows-migration-'));
  context.after(async () => {
    const path = relative(root, directory);
    assert.match(path, /^arrows-migration-[a-zA-Z0-9]+$/);
    assert.ok(!path.includes(sep));
    await rm(directory, { recursive: true, force: true });
  });
  return directory;
}

async function makeArchive(context, entries, scope = 'arrows') {
  const name = scope === 'arrows' ? 'players' : 'admin_accounts';
  const result = await makeCollectionArchive(context, { [name]: entries }, scope);
  return { ...result, file: result.manifest.collections[0].file };
}

async function makeCollectionArchive(context, collections, scope = 'arrows') {
  const directory = await tempArchive(context);
  const manifest = {
    version: 1, snapshotId: randomUUID(), scope, database: scope === 'arrows' ? 'arrows_prod' : 'kenoratech_admin_prod',
    completedAt: new Date().toISOString(),
    collections: [],
  };
  for (const [name, entries] of Object.entries(collections)) {
    const file = digest(name) + '.ndjson';
    const content = entries.map((bytes) => {
      const { key, hash } = describeBson(bytes);
      return JSON.stringify({ key, hash, bson: bytes.toString('base64') }) + '\n';
    }).join('');
    await writeFile(join(directory, file), content);
    manifest.collections.push({ name, type: 'collection', count: entries.length, file, digest: digest(content), knownSchema: true });
  }
  await writeFile(join(directory, 'manifest.json'), JSON.stringify(manifest));
  return { directory, manifest };
}

test('archive verifies exact BSON, including historical fields, ObjectIds and numeric types', async (context) => {
  const source = { _id: new BSON.ObjectId(), legacy: { wallet: BSON.Long.fromString('9007199254740993'), when: new Date('2025-01-02') } };
  const bytes = BSON.serialize(source);
  const { directory, file } = await makeArchive(context, [bytes], 'admin');
  const roundTrip = Buffer.from(JSON.parse(await readFile(join(directory, file), 'utf8')).bson, 'base64');
  assert.deepEqual(roundTrip, bytes);
  assert.equal((await verifyArchive(directory)).records, 1);
  const extra = await readFile(join(directory, file), 'utf8');
  await writeFile(join(directory, file), extra + extra);
  await assert.rejects(verifyArchive(directory), /duplicate/);
});

test('archive rejects modified bytes and blocks remote Firestore staging', async (context) => {
  const { directory, file } = await makeArchive(context, [BSON.serialize({ _id: 4, coins: 50 })]);
  const record = JSON.parse(await readFile(join(directory, file), 'utf8'));
  record.bson = BSON.serialize({ _id: 4, coins: 500 }).toString('base64');
  await writeFile(join(directory, file), JSON.stringify(record) + '\n');
  await assert.rejects(verifyArchive(directory), /Corrupt/);
  assert.throws(() => requireEmulator('kenoratech-gaming', '127.0.0.1:8080'), /demo project/);
  assert.throws(() => requireEmulator('demo-kenoratech-gaming', 'firestore.googleapis.com:443'), /loopback/);
});

test('full operational rehearsals reject collections without a mapping', async (context) => {
  for (const [scope, command] of [['arrows', 'stage-game-state'], ['admin', 'stage-admin-state']]) {
    const { directory } = await makeCollectionArchive(context, { historical_unknown: [BSON.serialize({ _id: 1, retained: true })] }, scope);
    assert.equal((await verifyArchive(directory)).records, 1);
    await assert.rejects(run(process.execPath, [cli, command, directory, projectId]), /unsupported source collections.+historical_unknown/);
  }
});

test('restore rehearsal rejects a remote target or an existing database name', async () => {
  await assert.rejects(checkSnapshotRestore('unused', 'mongodb+srv://example.test'), /plain loopback/);
  await assert.rejects(checkSnapshotRestore('unused', 'mongodb://127.0.0.1:27017/arrows_prod'), /database name/);
});

test('snapshot comparison counts inserts, updates and deletions without exposing IDs or values', async (context) => {
  const entries = (values) => values.map(([_id, coins]) => BSON.serialize({ _id, coins }));
  const baseline = await makeArchive(context, entries([[1, 50], [2, 90], [3, 10]]));
  const candidate = await makeArchive(context, entries([[1, 75], [3, 10], [4, 20]]));
  const result = await compareArchives(baseline.directory, candidate.directory);
  assert.equal(result.identical, false);
  assert.deepEqual(result.collections, [{ name: 'players', inserted: 1, updated: 1, deleted: 1, unchanged: 1, metadataChanged: false }]);
  assert.equal((await compareArchives(baseline.directory, baseline.directory)).identical, true);
  const admin = await makeArchive(context, [], 'admin');
  await assert.rejects(compareArchives(baseline.directory, admin.directory), /same database/);
});

test('Firestore stages and resumes a multi-chunk archive and verifies every byte', { skip: !emulator }, async (context) => {
  const rows = [
    BSON.serialize({ _id: new BSON.ObjectId(), inventory: new Uint8Array(1_500_000).fill(37) }),
    BSON.serialize({ _id: new BSON.ObjectId(), unknownHistory: ['legacy', BSON.Decimal128.fromString('120.95')] }),
  ];
  const { directory, manifest } = await makeArchive(context, rows);
  const stage = () => run(process.execPath, [cli, 'stage', directory, projectId]);
  const validate = () => run(process.execPath, [cli, 'reconcile', directory, projectId]);
  assert.equal(JSON.parse((await stage()).stdout).records, 2);
  assert.equal(JSON.parse((await stage()).stdout).stage, 'verified');
  assert.equal(JSON.parse((await validate()).stdout).records, 2);

  const app = initializeApp({ projectId }, randomUUID());
  const firestore = getFirestore(app);
  context.after(async () => { await firestore.terminate(); await deleteApp(app); });
  const record = firestore.doc('migrationRecords/' + manifest.snapshotId + '/sourceCollections/' + digest('players')
      + '/sourceRecords/' + describeBson(rows[0]).key);
  await record.collection('bsonChunks').doc('1').update({ bytes: Buffer.from('corrupt') });
  await assert.rejects(validate(), /BSON chunk does not match/);
});

test('Firestore account mapping is stable and rejects claiming another account', { skip: !emulator }, async (context) => {
  const { readIdentityLink, writeIdentityLink, IdentityConflict } = await import('../dist/server/src/modules/players/play-games-identity.js');
  const app = initializeApp({ projectId }, randomUUID());
  const firestore = getFirestore(app);
  context.after(async () => { await firestore.terminate(); await deleteApp(app); });

  const applicationId = randomUUID();
  const profile = { applicationId, playerId: 'player-a' };
  const legacy = new BSON.ObjectId().toHexString();
  const secondLegacy = new BSON.ObjectId().toHexString();
  assert.equal(await readIdentityLink(firestore, profile), null);
  const first = await writeIdentityLink(firestore, profile, legacy);
  assert.deepEqual(await readIdentityLink(firestore, profile), first);
  assert.deepEqual(await writeIdentityLink(firestore, profile, legacy), first);
  assert.deepEqual(await readIdentityLink(firestore, { ...profile, playerId: 'new-id', alternatePlayerId: 'player-a' }), first);
  assert.deepEqual(await readIdentityLink(firestore, { ...profile, playerId: 'new-id' }), first);
  await assert.rejects(writeIdentityLink(firestore, profile, secondLegacy), IdentityConflict);
  await assert.rejects(writeIdentityLink(firestore, { ...profile, playerId: 'player-b' }, legacy), IdentityConflict);

  const competing = { applicationId, playerId: 'player-c' };
  const candidates = [new BSON.ObjectId().toHexString(), new BSON.ObjectId().toHexString()];
  const results = await Promise.allSettled(candidates.map((id) => writeIdentityLink(firestore, competing, id)));
  const winners = results.filter((result) => result.status === 'fulfilled');
  assert.equal(winners.length, 1);
  const rejection = results.find((result) => result.status === 'rejected');
  assert.ok(rejection.reason instanceof IdentityConflict);
  assert.deepEqual(await readIdentityLink(firestore, competing), winners[0].value);
});

test('Play Games account provisioning resumes the same reservation and deletes its aliases', { skip: !emulator }, async (context) => {
  const { deletePlayGamesIdentity, finishPlayGamesPlayer, readIdentityLink, reservePlayGamesPlayer, writeIdentityLink } = await import('../dist/server/src/modules/players/play-games-identity.js');
  const app = initializeApp({ projectId }, randomUUID());
  const firestore = getFirestore(app);
  context.after(async () => { await firestore.terminate(); await deleteApp(app); });
  const profile = { applicationId: randomUUID(), playerId: 'same-player', alternatePlayerId: 'alternate-player' };
  const reserve = () => reservePlayGamesPlayer(firestore, profile, new BSON.ObjectId().toHexString());

  const [first, second] = await Promise.all([reserve(), reserve()]);
  assert.equal(first.pendingPlayerCreation, true);
  assert.deepEqual(first, second);
  assert.deepEqual(await readIdentityLink(firestore, profile), first);
  await finishPlayGamesPlayer(firestore, first);
  const restored = await readIdentityLink(firestore, { applicationId: profile.applicationId, playerId: profile.alternatePlayerId });
  assert.equal(restored.uid, first.uid);
  assert.equal(restored.pendingPlayerCreation, undefined);
  assert.deepEqual(await reserve(), restored);

  await deletePlayGamesIdentity(firestore, first.legacyPlayerId);
  assert.equal(await readIdentityLink(firestore, profile), null);
  assert.equal((await firestore.collection('users').doc(first.uid).get()).exists, false);
  const legacy = await writeIdentityLink(firestore, profile, new BSON.ObjectId().toHexString());
  assert.deepEqual(await reserve(), legacy);
  assert.equal(legacy.pendingPlayerCreation, undefined);
});

test('a verified archive seeds stable internal UIDs before Play Games ownership is established', { skip: !emulator }, async (context) => {
  const { readIdentityLink, writeIdentityLink } = await import('../dist/server/src/modules/players/play-games-identity.js');
  const legacy = new BSON.ObjectId();
  const { directory } = await makeArchive(context, [BSON.serialize({ _id: legacy, publicId: 'original-id' })]);
  const seed = () => run(process.execPath, [cli, 'seed-player-uids', directory, projectId]);
  await assert.rejects(seed(), /No completed stage/);
  await run(process.execPath, [cli, 'stage', directory, projectId]);
  assert.equal(JSON.parse((await seed()).stdout).playerUids, 1);
  const app = initializeApp({ projectId }, randomUUID());
  const database = getFirestore(app);
  context.after(async () => { await database.terminate(); await deleteApp(app); });
  const mapping = database.collection('identityLinks').doc('legacy-arrows-' + legacy.toHexString());
  const original = await mapping.get();
  assert.equal(original.get('pendingPlayGamesLink'), true);
  assert.equal((await database.collection('users').doc(original.get('uid')).get()).get('uid'), original.get('uid'));
  const profile = { applicationId: randomUUID(), playerId: 'verified-player' };
  assert.equal(await readIdentityLink(database, profile), null);
  const linked = await writeIdentityLink(database, profile, legacy.toHexString());
  assert.equal(linked.uid, original.get('uid'));
  assert.equal(JSON.parse((await seed()).stdout).playerUids, 1);
  assert.deepEqual(await readIdentityLink(database, profile), linked);
});

test('Firestore player state rehearsal preserves progress, hints, balances and legacy IDs', { skip: !emulator }, async (context) => {
  const playerId = new BSON.ObjectId();
  const updatedAt = new Date('2025-07-11T10:30:00.123Z');
  const entitlementId = new BSON.ObjectId();
  const purchaseId = new BSON.ObjectId();
  const cosmeticId = new BSON.ObjectId();
  const achievementId = new BSON.ObjectId();
  const collections = {
    players: [BSON.serialize({ _id: playerId, publicId: 'keep-original', status: 'active' })],
    player_progress: [BSON.serialize({ _id: new BSON.ObjectId(), playerId, unlockedLevel: 52, hints: 9, settings: { theme: 'dark' }, updatedAt })],
    verified_player_progress: [BSON.serialize({ _id: new BSON.ObjectId(), playerId, campaignUnlockedLevel: 47 })],
    coin_wallets: [BSON.serialize({ _id: new BSON.ObjectId(), playerId, balance: 27, debtBalance: 4, revision: 13 })],
    entitlements: [BSON.serialize({ _id: entitlementId, playerId, entitlement: 'remove_ads', purchaseId, active: true })],
    player_inventory: [BSON.serialize({ _id: cosmeticId, playerId, cosmeticId: 'indigo_neon', status: 'verified' })],
    player_achievements: [BSON.serialize({ _id: achievementId, playerId, achievementId: 'first_clear', claimStatus: 'claimed' })],
  };
  const { directory, manifest } = await makeCollectionArchive(context, collections);
  const step = (command) => run(process.execPath, [cli, command, directory, projectId]);
  await step('stage');
  await assert.rejects(step('stage-player-state'), /seed player UIDs/);
  await step('seed-player-uids');
  const expected = Object.fromEntries(Object.keys(collections).map((name) => [name, 1]));
  assert.deepEqual(JSON.parse((await step('stage-player-state')).stdout).playerState, expected);
  assert.deepEqual(JSON.parse((await step('stage-player-state')).stdout).playerState, expected);
  const status = JSON.parse((await run(process.execPath, [cli, 'status', manifest.snapshotId, projectId])).stdout);
  assert.equal(status.archive, 'verified');
  assert.deepEqual(status.playerUids, { state: 'verified', count: 1 });
  assert.deepEqual(status.playerState, { state: 'verified', counts: expected });
  const app = initializeApp({ projectId }, randomUUID());
  const database = getFirestore(app);
  context.after(async () => { await database.terminate(); await deleteApp(app); });
  const uid = (await database.collection('identityLinks').doc('legacy-arrows-' + playerId.toHexString()).get()).get('uid');
  const player = database.doc('migrationRecords/' + manifest.snapshotId + '/operationalGames/arrows/players/' + uid);
  assert.equal((await player.get()).get('source.publicId'), 'keep-original');
  const progress = await player.collection('state').doc('reportedProgress').get();
  assert.equal(progress.get('source.playerId'), playerId.toHexString());
  assert.equal(progress.get('source.unlockedLevel'), 52);
  assert.equal(progress.get('source.hints'), 9);
  assert.deepEqual(progress.get('source.updatedAt').toDate(), updatedAt);
  assert.equal((await player.collection('state').doc('verifiedProgress').get()).get('source.campaignUnlockedLevel'), 47);
  const wallet = await player.collection('state').doc('wallet').get();
  assert.equal(wallet.get('source.balance'), 27);
  assert.equal(wallet.get('source.debtBalance'), 4);
  assert.equal(wallet.get('source.revision'), 13);
  const entitlement = await player.collection('entitlements').doc(entitlementId.toHexString()).get();
  assert.equal(entitlement.get('source.entitlement'), 'remove_ads');
  assert.equal(entitlement.get('source.active'), true);
  assert.equal(entitlement.get('source.purchaseId'), purchaseId.toHexString());
  assert.equal((await player.collection('inventory').doc(cosmeticId.toHexString()).get()).get('source.status'), 'verified');
  assert.equal((await player.collection('achievements').doc(achievementId.toHexString()).get()).get('source.claimStatus'), 'claimed');
});

test('Firestore full game rehearsal verifies every mapped collection and detects a changed projection', { skip: !emulator }, async (context) => {
  const { arrows } = JSON.parse(await readFile(new URL('./migration-collections.json', import.meta.url), 'utf8'));
  const playerId = new BSON.ObjectId();
  const ids = Object.fromEntries(arrows.map((name) => [name, new BSON.ObjectId()]));
  ids.players = playerId;
  const targets = Object.fromEntries(arrows.map((name) => [name, { _id: ids[name], playerId, fixture: name }]));
  Object.assign(targets.coin_wallets, { balance: 43, debtBalance: 2, revision: 8 });
  Object.assign(targets.coin_transactions, { updatedBalance: 43, idempotencyKey: 'fixture-credit' });
  Object.assign(targets.purchases, { productId: 'remove_ads', status: 'active' });
  Object.assign(targets.entitlements, { entitlement: 'remove_ads', purchaseId: ids.purchases, active: true });
  Object.assign(targets.player_inventory, { cosmeticId: 'indigo_neon', status: 'verified' });
  Object.assign(targets.player_progress, { unlockedLevel: 31, hints: 4, clientUpdatedAt: new Date('2026-01-29T10:12:00Z') });
  Object.assign(targets.verified_player_progress, { campaignUnlockedLevel: 29 });
  Object.assign(targets.player_sessions, { expiresAt: new Date('2027-01-05T00:00:00Z') });
  const archive = Object.fromEntries(Object.entries(targets).map(([name, record]) => [name, [BSON.serialize(record)]]));
  const { directory, manifest } = await makeCollectionArchive(context, archive);
  const step = (command) => run(process.execPath, [cli, command, directory, projectId]);
  await step('stage');
  await assert.rejects(step('stage-game-state'), /seed player UIDs/);
  await step('seed-player-uids');
  const expected = Object.fromEntries(arrows.map((name) => [name, 1]));
  assert.deepEqual(JSON.parse((await step('stage-game-state')).stdout).gameState, expected);
  assert.deepEqual(JSON.parse((await step('stage-game-state')).stdout).gameState, expected);

  const firebase = initializeApp({ projectId }, randomUUID());
  const database = getFirestore(firebase);
  context.after(async () => { await database.terminate(); await deleteApp(firebase); });
  const runRecord = database.collection('migrationRecords').doc(manifest.snapshotId);
  const game = runRecord.collection('operationalGames').doc('arrows');
  const uid = (await database.doc('identityLinks/legacy-arrows-' + playerId.toHexString()).get()).get('uid');
  const player = game.collection('players').doc(uid);
  assert.equal((await player.collection('state').doc('wallet').get()).get('source.balance'), 43);
  assert.equal((await player.collection('state').doc('analyticsConsent').get()).get('source.playerId'), playerId.toHexString());
  assert.equal((await player.collection('entitlements').doc(ids.entitlements.toHexString()).get()).get('source.purchaseId'), ids.purchases.toHexString());
  assert.equal((await game.collection('playerSessions').doc(ids.player_sessions.toHexString()).get()).get('source.expiresAt').toDate().toISOString(), '2027-01-05T00:00:00.000Z');
  const { readFirestorePlayerCloudSnapshot } = await import('../dist/server/src/modules/players/firestore-cloud-snapshot.js');
  const cloud = await readFirestorePlayerCloudSnapshot(game, uid, playerId.toHexString());
  assert.equal(cloud.progress.unlockedLevel, 31);
  assert.equal(cloud.progress.hints, 4);
  assert.equal(cloud.progress.clientUpdatedAt, '2026-01-29T10:12:00.000Z');
  assert.deepEqual(cloud.wallet, { balance: 43, debtBalance: 2, revision: 8, authority: 'server' });
  assert.deepEqual(cloud.inventory, [{ cosmeticId: 'indigo_neon', status: 'verified' }]);
  assert.deepEqual(cloud.entitlements, [{ entitlement: 'remove_ads' }]);
  assert.equal(cloud.verifiedProgress.campaignUnlockedLevel, 29);
  assert.equal(await readFirestorePlayerCloudSnapshot(game, randomUUID(), playerId.toHexString()), null);
  await assert.rejects(readFirestorePlayerCloudSnapshot(game, uid, new BSON.ObjectId().toHexString()), /belongs to another player/);
  const transaction = game.collection('coinTransactions').doc(ids.coin_transactions.toHexString());
  assert.equal((await transaction.get()).get('source.idempotencyKey'), 'fixture-credit');
  const status = JSON.parse((await run(process.execPath, [cli, 'status', manifest.snapshotId, projectId])).stdout);
  assert.deepEqual(status.gameState, { state: 'verified', counts: expected });

  const unexpected = game.collection('purchases').doc('unexpected-fixture');
  await unexpected.create({ fixture: true });
  await assert.rejects(step('stage-game-state'), /projected document count differs.+purchases/);
  await unexpected.delete();
  await transaction.update({ 'source.updatedBalance': 1000 });
  await assert.rejects(step('stage-game-state'), /Projected values differ/);
  assert.equal((await runRecord.get()).get('gameState'), 'staging');
});

test('Firestore admin adjustment restores campaign and daily progress and records coins once', { skip: !emulator }, async (context) => {
  const { adjustFirestorePlayer } = await import('../dist/server/src/modules/players/firestore-admin-adjustment.js');
  const { readFirestorePlayerCloudSnapshot } = await import('../dist/server/src/modules/players/firestore-cloud-snapshot.js');
  const app = initializeApp({ projectId }, randomUUID());
  const database = getFirestore(app);
  context.after(async () => { await database.terminate(); await deleteApp(app); });
  const game = database.collection('rehearsalGames').doc(randomUUID());
  const uid = randomUUID();
  const legacyId = new BSON.ObjectId().toHexString();
  const playerId = 'verified-player';
  const player = game.collection('players').doc(uid);
  const state = player.collection('state');
  await player.set({ uid, legacyId, source: { _id: legacyId, publicId: playerId, status: 'active', accountType: 'linked' } });
  await state.doc('reportedProgress').set({ uid, legacyId, source: { playerId: legacyId, unlockedLevel: 24, hints: 7, dailyCompletedDates: ['2026-10-02'] } });
  await state.doc('wallet').set({ uid, legacyId, source: { playerId: legacyId, balance: 40, debtBalance: 12, revision: 4 } });
  const request = { playerId, adminId: 'admin-support', idempotencyKey: randomUUID(), reason: 'Restore from verified records', campaignLevel: 31, dailyCompletion: '2026-10-04', coinDelta: 20 };
  const result = await Promise.all([adjustFirestorePlayer(game, request), adjustFirestorePlayer(game, request)]);
  assert.equal(result.filter(({ duplicate }) => duplicate).length, 1);
  assert.equal(result[0].balance, 48);
  assert.equal(result[0].debtBalance, 0);
  const save = await readFirestorePlayerCloudSnapshot(game, uid, legacyId);
  assert.equal(save.progress.unlockedLevel, 31);
  assert.equal(save.progress.hints, 7);
  assert.deepEqual(save.progress.dailyCompletedDates, ['2026-10-02', '2026-10-04']);
  assert.deepEqual(save.wallet, { balance: 48, debtBalance: 0, revision: 5, authority: 'server' });
  assert.equal((await state.doc('reportedProgress').get()).get('source.adminRestoredLevel'), 31);
  assert.equal((await game.collection('auditLogs').count().get()).data().count, 1);
  const coinTransaction = (await game.collection('coinTransactions').get()).docs[0];
  assert.equal(coinTransaction.get('source.grossAmount'), 20);
  assert.equal(coinTransaction.get('source.debtApplied'), 12);
  assert.equal(coinTransaction.get('source.amount'), 8);

  await assert.rejects(adjustFirestorePlayer(game, { ...request, coinDelta: 21 }), { code: 'IDEMPOTENCY_CONFLICT' });
  await assert.rejects(adjustFirestorePlayer(game, { ...request, idempotencyKey: randomUUID(), dailyCompletion: '2026-02-30' }), { code: 'VALIDATION_ERROR' });
  await assert.rejects(adjustFirestorePlayer(game, { ...request, idempotencyKey: randomUUID(), playerId: 'unknown-player' }), { code: 'PLAYER_NOT_FOUND' });
  const second = await adjustFirestorePlayer(game, { ...request, idempotencyKey: randomUUID(), campaignLevel: 20, coinDelta: -5 });
  assert.equal(second.unlockedLevel, 31);
  assert.equal(second.dailyCompletionAdded, false);
  assert.equal(second.balance, 43);
});

test('Firestore rules reject direct access to the private archive', { skip: !emulator }, async () => {
  requireEmulator(projectId, emulator);
  const path = 'http://' + emulator + '/v1/projects/' + projectId + '/databases/(default)/documents/migrationRecords/example';
  const response = await fetch(path, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fields: { state: { stringValue: 'verified' } } }) });
  assert.equal(response.status, 403);
});

test('Firestore admin rehearsal retains owner roles, sessions, settings and audit history', { skip: !emulator }, async (context) => {
  const ownerId = new BSON.ObjectId();
  const sessionId = new BSON.ObjectId();
  const settingId = new BSON.ObjectId();
  const auditId = new BSON.ObjectId();
  const collections = {
    admin_accounts: [BSON.serialize({ _id: ownerId, ownerKey: 'owner', active: true, passwordHash: 'fixture' })],
    admin_sessions: [BSON.serialize({ _id: sessionId, adminId: ownerId, tokenHash: 'fixture-session', expiresAt: new Date('2027-01-09') })],
    admin_system_settings: [BSON.serialize({ _id: settingId, key: 'example', encryptedValue: 'fixture-value' })],
    admin_audit_logs: [BSON.serialize({ _id: auditId, actorId: ownerId.toHexString(), result: 'success', action: 'fixture.action' })],
  };
  const { directory, manifest } = await makeCollectionArchive(context, collections, 'admin');
  const step = (command) => run(process.execPath, [cli, command, directory, projectId]);
  await assert.rejects(step('stage-admin-state'), /No completed stage/);
  await step('stage');
  const expected = Object.fromEntries(Object.keys(collections).map((name) => [name, 1]));
  assert.deepEqual(JSON.parse((await step('stage-admin-state')).stdout).adminState, expected);
  assert.deepEqual(JSON.parse((await step('stage-admin-state')).stdout).adminState, expected);
  const status = JSON.parse((await run(process.execPath, [cli, 'status', manifest.snapshotId, projectId])).stdout);
  assert.deepEqual(status.adminState, { state: 'verified', counts: expected });
  const app = initializeApp({ projectId }, randomUUID());
  const database = getFirestore(app);
  context.after(async () => { await database.terminate(); await deleteApp(app); });
  const scope = database.doc('migrationRecords/' + manifest.snapshotId + '/operationalAdmin/platform');
  assert.equal((await scope.collection('adminUsers').doc(ownerId.toHexString()).get()).get('source.ownerKey'), 'owner');
  assert.equal((await scope.collection('adminSessions').doc(sessionId.toHexString()).get()).get('source.adminId'), ownerId.toHexString());
  assert.equal((await scope.collection('adminSystemSettings').doc(settingId.toHexString()).get()).get('source.encryptedValue'), 'fixture-value');
  assert.equal((await scope.collection('auditLogs').doc(auditId.toHexString()).get()).get('source.action'), 'fixture.action');
});

const authEmulator = process.env.FIREBASE_AUTH_EMULATOR_HOST;
test('an authenticated Firebase client cannot inspect or write migration records', { skip: !emulator || !authEmulator }, async () => {
  requireEmulator(projectId, emulator);
  requireEmulator(projectId, authEmulator);
  const signIn = await fetch('http://' + authEmulator + '/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }),
  });
  assert.equal(signIn.status, 200);
  const { idToken } = await signIn.json();
  assert.ok(idToken);
  const archive = 'http://' + emulator + '/v1/projects/' + projectId + '/databases/(default)/documents/migrationRecords/example';
  const headers = { authorization: 'Bearer ' + idToken, 'content-type': 'application/json' };
  assert.equal((await fetch(archive, { headers })).status, 403);
  assert.equal((await fetch(archive, { method: 'PATCH', headers, body: JSON.stringify({ fields: {} }) })).status, 403);
});

const mongo = process.env.ARROWS_MIGRATION_TEST_MONGO_URI;
test('MongoDB restore rehearsal verifies original BSON, indexes and views', { skip: !mongo }, async (context) => {
  assert.match(mongo, /^mongodb:\/\/127\.0\.0\.1:\d+\//);
  const client = new MongoClient(mongo, { serverSelectionTimeoutMS: 10000 });
  const db = client.db('arrows_test_restore_' + randomUUID().replaceAll('-', ''));
  context.after(async () => { await db.dropDatabase(); await client.close(); });
  const directory = join(await tempArchive(context), 'snapshot');
  await db.collection('players').insertOne({ _id: new BSON.ObjectId(), publicId: 'original', value: BSON.Long.fromString('9007199254740993') });
  await db.collection('players').createIndex({ publicId: 1 }, { name: 'publicId_1', unique: true });
  await db.createCollection('player_view', { viewOn: 'players', pipeline: [{ $project: { publicId: 1 } }] });
  const source = await snapshotSource(client, db, 'arrows', directory);

  const endpoint = 'mongodb://' + new URL(mongo).host;
  const result = await checkSnapshotRestore(directory, endpoint);
  assert.equal(result.records, source.records);
  assert.equal(result.restore, 'verified');
  assert.equal(await db.collection('players').countDocuments(), 1);
  const { databases } = await client.db('admin').admin().listDatabases({ nameOnly: true });
  assert.ok(databases.every(({ name }) => !name.startsWith('restore_check_')));
});

test('MongoDB snapshot preserves collection metadata and original documents', { skip: !mongo }, async (context) => {
  assert.match(mongo, /^mongodb:\/\/127\.0\.0\.1:\d+\//);
  const client = new MongoClient(mongo, { serverSelectionTimeoutMS: 10000 });
  const db = client.db('arrows_test_migration_' + randomUUID().replaceAll('-', ''));
  context.after(async () => { await db.dropDatabase(); await client.close(); });
  const directory = join(await tempArchive(context), 'snapshot');
  const id = new BSON.ObjectId();
  await db.collection('players').insertOne({ _id: id, imported: { oldWallet: BSON.Long.fromString('9007199254740993') } });
  await db.collection('players').createIndex({ '_id': 1 }, { name: '_id_' });
  await db.collection('coin_wallets').insertMany([
    { playerId: id, balance: 22 },
    { playerId: new BSON.ObjectId(), balance: 15 },
    { playerId: id.toHexString(), balance: 1 },
  ]);
  const summary = await snapshotSource(client, db, 'arrows', directory);
  assert.equal(summary.records, 4);
  assert.deepEqual(summary.collections.find(({ name }) => name === 'players').fields, ['_id', 'imported']);
  assert.equal((await verifyArchive(directory)).records, 4);
  assert.deepEqual((await auditRelationships(directory)).relationships, [
    { source: 'coin_wallets', field: 'playerId', target: 'players', linked: 1, absent: 0, invalidType: 1, unresolved: 1 },
  ]);
  await db.collection('players').updateOne({ _id: id }, { $set: { imported: { recovered: true } } });
  const after = join(await tempArchive(context), 'snapshot');
  await snapshotSource(client, db, 'arrows', after);
  assert.deepEqual((await compareArchives(directory, after)).collections, [
    { name: 'coin_wallets', inserted: 0, updated: 0, deleted: 0, unchanged: 3, metadataChanged: false },
    { name: 'players', inserted: 0, updated: 1, deleted: 0, unchanged: 0, metadataChanged: false },
  ]);
});
