import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';

const testMongoUri = process.env.ARROWS_TEST_MONGODB_URI;
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI ||= testMongoUri || 'mongodb://127.0.0.1:27017/arrows_test';
process.env.PLAYER_TOKEN_PEPPER ||= 'unit-test-player-pepper-not-production';
process.env.ADMIN_SERVICE_SECRET ||= 'unit-test-admin-service-secret-not-production';

test('guest registration, legacy migration, offline retries, purchase validation and admin player reads', { skip: !testMongoUri }, async () => {
  const [{ app }, mongoose] = await Promise.all([import('./app.js'), import('mongoose')]);
  const dbName = `arrows_test_${randomUUID().replaceAll('-', '')}`;
  await mongoose.default.connect(testMongoUri!, { dbName, serverSelectionTimeoutMS: 10_000 });
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const base = `http://127.0.0.1:${address.port}`;
    const credential = randomBytes(32).toString('base64url');
    const register = async () => fetch(`${base}/api/v1/player/guest`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ credential, platform: 'android' }) });
    const registered = await register();
    assert.equal(registered.status, 200);
    const first = await registered.json() as { data: { playerId: string; status: string } };
    assert.equal(first.data.status, 'active');
    const duplicateGuest = await register();
    const duplicateGuestBody = await duplicateGuest.json() as { data: { playerId: string } };
    assert.equal(duplicateGuestBody.data.playerId, first.data.playerId);

    const progress = { unlockedLevel: 17, completedLevels: 12, totalCleared: 40, hints: 2, loginStreakCount: 3, lastLoginClaimDate: '2026-01-01', perfectClears: 5, bestStreakAllTime: 7, challengesCompleted: 2, starsByLevel: { '1': 3 }, bestMovesByLevel: { '1': 10 }, dailyCompletedDates: ['2026-01-01'], customLevels: [], settings: { playerName: 'Test Player' }, updatedAt: new Date().toISOString() };
    const legacyBody = { migrationId: 'legacy-v1', schemaVersion: 1, sourceKeys: ['arrows_puzzle_progress_v3'], claimedCoins: 2500, legacyAdsRemoved: true, unlockedCosmetics: ['classic_ink', 'indigo_neon'], progress };
    const migrate = () => fetch(`${base}/api/v1/player/migrate`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${credential}` }, body: JSON.stringify(legacyBody) });
    const migration = await migrate();
    assert.equal(migration.status, 200);
    const migrationBody = await migration.json() as { data: { migration: { coinReviewStatus: string; claimedCoins: number }; paidEntitlementVerified: boolean } };
    assert.equal(migrationBody.data.migration.coinReviewStatus, 'review_required');
    assert.equal(migrationBody.data.migration.claimedCoins, 2500);
    assert.equal(migrationBody.data.paidEntitlementVerified, false);
    assert.equal((await migrate()).status, 200);
    const replayClaim = await fetch(`${base}/api/v1/player/migrate`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${credential}` }, body: JSON.stringify({ ...legacyBody, claimedCoins: 2600 }) });
    assert.equal(replayClaim.status, 409);
    const profile = await fetch(`${base}/api/v1/player/me`, { headers: { authorization: `Bearer ${credential}` } });
    const profileBody = await profile.json() as { data: { wallet: { balance: number }; progress: { unlockedLevel: number } } };
    assert.equal(profileBody.data.wallet.balance, 0);
    assert.equal(profileBody.data.progress.unlockedLevel, 17);

    const event = { eventId: randomUUID(), progress };
    const syncRequest = () => fetch(`${base}/api/v1/player/sync`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${credential}` }, body: JSON.stringify(event) });
    const firstSync = await (await syncRequest()).json() as { data: { duplicate: boolean } };
    const retriedSync = await (await syncRequest()).json() as { data: { duplicate: boolean } };
    assert.equal(firstSync.data.duplicate, false);
    assert.equal(retriedSync.data.duplicate, true);

    const { DailyReward } = await import('./database/models/Economy.js');
    await DailyReward.create({ day: 1, coins: 10, active: true });
    const dailyClaim = () => fetch(`${base}/api/v1/player/daily-reward/claim`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${credential}` }, body: '{}' });
    const dailyFirst = await (await dailyClaim()).json() as { data: { duplicate: boolean; balance: number } };
    const dailyRetry = await (await dailyClaim()).json() as { data: { duplicate: boolean; balance: number } };
    assert.equal(dailyFirst.data.duplicate, false);
    assert.equal(dailyFirst.data.balance, 10);
    assert.equal(dailyRetry.data.duplicate, true);
    assert.equal(dailyRetry.data.balance, 10);

    const unsupportedPurchase = await fetch(`${base}/api/v1/billing/verify`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${credential}` }, body: JSON.stringify({ productId: 'unsupported_product', purchaseToken: 'a-valid-shaped-test-token' }) });
    assert.equal(unsupportedPurchase.status, 400);

    const url = `/api/v1/admin/players?q=${encodeURIComponent(first.data.playerId)}`;
    const timestamp = String(Date.now());
    const nonce = randomBytes(18).toString('base64url');
    const adminId = 'isolated-test-admin';
    const permission = 'arrows.players.read';
    const service = 'arrows';
    const bodyHash = createHash('sha256').update('').digest('hex');
    const canonical = ['legacy', timestamp, nonce, 'GET', url, adminId, permission, service, bodyHash].join('\n');
    const signature = createHmac('sha256', process.env.ADMIN_SERVICE_SECRET!).update(canonical).digest('hex');
    const adminRead = await fetch(`${base}${url}`, { headers: { 'x-kt-key-id': 'legacy', 'x-kt-timestamp': timestamp, 'x-kt-nonce': nonce, 'x-kt-admin': adminId, 'x-kt-permission': permission, 'x-kt-app': service, 'x-kt-signature': signature } });
    assert.equal(adminRead.status, 200);
    const adminBody = await adminRead.json() as { data: { items: Array<Record<string, unknown>> } };
    assert.equal(adminBody.data.items.length, 1);
    assert.equal('credentialHash' in adminBody.data.items[0]!, false);
    assert.equal('purchaseToken' in adminBody.data.items[0]!, false);

    const recoveryResponse = await fetch(`${base}/api/v1/player/link/recovery-code`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${credential}` }, body: '{}' });
    const recovery = await recoveryResponse.json() as { data: { recoveryCode: string } };
    const previousDeviceCredential = randomBytes(32).toString('base64url');
    await fetch(`${base}/api/v1/player/guest`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ credential: previousDeviceCredential, platform: 'android' }) });
    const recoveredCredential = randomBytes(32).toString('base64url');
    const recovered = await fetch(`${base}/api/v1/player/recover`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ recoveryCode: recovery.data.recoveryCode, credential: recoveredCredential, previousCredential: previousDeviceCredential, platform: 'android' }) });
    const recoveredBody = await recovered.json() as { data: { playerId: string } };
    assert.equal(recoveredBody.data.playerId, first.data.playerId);
    assert.equal((await fetch(`${base}/api/v1/player/me`, { headers: { authorization: `Bearer ${recoveredCredential}` } })).status, 200);
    assert.equal((await fetch(`${base}/api/v1/player/me`, { headers: { authorization: `Bearer ${previousDeviceCredential}` } })).status, 401);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await mongoose.default.connection.dropDatabase();
    await mongoose.default.disconnect();
  }
});
