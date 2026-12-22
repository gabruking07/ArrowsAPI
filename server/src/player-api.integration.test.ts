import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { after, test } from 'node:test';

const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const testPlayGames = Boolean(emulator && /^127\.0\.0\.1:\d+$/.test(emulator) && process.env.FIREBASE_AUTH_EMULATOR_HOST);
if (testPlayGames) {
  process.env.ARROWS_PLAY_GAMES_PILOT = 'true';
  process.env.ARROWS_EMAIL_SIGN_IN_ENABLED = 'false';
  process.env.PLAY_GAMES_APPLICATION_ID = '123456789';
  process.env.PLAY_GAMES_SERVER_CLIENT_ID = 'arrows-test.apps.googleusercontent.com';
  process.env.PLAY_GAMES_SERVER_CLIENT_SECRET = 'local-test-secret';
  process.env.FIREBASE_ANDROID_APP_ID = '1:123456789:android:abcd';
  process.env.FIREBASE_PROJECT_ID = 'demo-kenoratech-gaming';
  process.env.RESEND_API_KEY = 'local-test-key';
  process.env.EMAIL_OTP_FROM = 'tests@example.test';
}
process.env.NODE_ENV = 'test';
process.env.ARROWS_DATA_NAMESPACE = `test-${randomUUID()}`;
process.env.ARROWS_PAID_PURCHASES_ENABLED = 'false';
process.env.PLAYER_TOKEN_PEPPER ||= 'unit-test-player-pepper-not-production';
process.env.CONFIG_ENCRYPTION_KEY ||= 'unit-test-config-encryption-key-not-production';
process.env.ADMIN_SERVICE_SECRET ||= 'unit-test-admin-service-secret-not-production';
process.env.ADMIN_SERVICE_LEGACY_PERMISSIONS = 'arrows.players.read,arrows.players.suspend,arrows.inventory.manage,arrows.migrations.manage,arrows.coins.manage';

after(async () => {
  if (!testPlayGames) return;
  const { database, gameData } = await import('./database/firestore.js');
  await database.recursiveDelete(gameData);
  await database.terminate();
});

test('Play Games restores a verified legacy save and provisions only on request', { skip: !testPlayGames }, async (context) => {
  const [{ app }, { getAppCheck }, { OAuth2Client }, { playGamesFirebase, playGamesIdentityStore }] = await Promise.all([
    import('./app.js'), import('firebase-admin/app-check'), import('google-auth-library'), import('./modules/players/play-games-firebase.js'),
  ]);
  const { Player, PlayerEmailIdentity, PlayerProgress } = await import('./database/models/Player.js');
  const { Wallet } = await import('./database/models/Economy.js');
  const testId = randomUUID();
  const proofCode = `old-save-${testId}`;
  const newProfile = `new-save-${testId}`;
  const firestore = playGamesIdentityStore().firestore;
  const server = app.listen(0, '127.0.0.1');
  context.after(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await firestore.terminate();
  });
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}/api/v1/player`;
  const request = fetch;
  let recoveryCode = '';
  context.mock.method(getAppCheck(playGamesFirebase!), 'verifyToken', async () => ({ appId: '1:123456789:android:abcd' }));
  context.mock.method(OAuth2Client.prototype, 'getToken', async (options: { code: string }) => ({ tokens: { access_token: options.code } }));
  context.mock.method(globalThis, 'fetch', async (input: string, init?: RequestInit) => {
    if (input.startsWith('https://games.googleapis.com/')) {
      assert.match(input, /\/123456789\/verify$/);
      const profile = new Headers(init?.headers).get('authorization')?.slice('Bearer '.length);
      return Response.json({ kind: 'games#applicationVerifyResponse', player_id: profile });
    }
    if (input === 'https://api.resend.com/emails') {
      recoveryCode = JSON.parse(String(init?.body)).text.match(/\n(\d{6})\n/)?.[1] ?? '';
      return Response.json({ id: 'local-test-email' });
    }
    throw new Error('The test attempted to call an unexpected external service.');
  });
  const post = (path: string, body: object, headers: Record<string, string> = { 'X-Firebase-AppCheck': 'test-app-check' }) => request(`${base}/auth/play-games/${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
  });
  const original = await Player.create({ publicId: testId });
  const email = `${testId}@example.test`;
  await PlayerEmailIdentity.create({ playerId: original._id, email });
  await PlayerProgress.create({ playerId: original._id, unlockedLevel: 28, hints: 7 });
  await Wallet.create({ playerId: original._id, balance: 120 });
  const deviceId = randomUUID();

  const authStatus = await (await request(`${base}/auth/status`)).json();
  assert.deepEqual(authStatus.data.providers, ['play-games']);
  assert.equal(authStatus.data.emailSignInEnabled, false);
  assert.equal(authStatus.data.emailOtpConfigured, true);
  const emailSignIn = await request(`${base}/auth/email/request`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }),
  });
  assert.equal(emailSignIn.status, 410);
  assert.equal((await emailSignIn.json()).error.code, 'EMAIL_SIGN_IN_DISABLED');
  assert.equal((await post('session', { code: proofCode, deviceId }, {})).status, 401);
  assert.equal((await post('session', { code: proofCode, deviceId })).status, 409);
  assert.equal(await Player.countDocuments(), 1);
  assert.equal((await post('recovery/request', { code: proofCode, email })).status, 200);
  assert.match(recoveryCode, /^\d{6}$/);
  assert.equal((await post('recovery/verify', { code: newProfile, email, recoveryCode, deviceId })).status, 400);
  const recovery = await post('recovery/verify', { code: proofCode, email, recoveryCode, deviceId });
  assert.equal(recovery.status, 200);
  const recovered = (await recovery.json()).data;
  assert.equal(recovered.playerId, original.publicId);
  assert.equal(recovered.cloud.progress.unlockedLevel, 28);
  assert.equal(recovered.cloud.progress.hints, 7);
  assert.equal(recovered.cloud.wallet.balance, 120);
  assert.equal((await post('recovery/verify', { code: proofCode, email, recoveryCode, deviceId })).status, 400);
  const restored = (await (await post('session', { code: proofCode, deviceId: randomUUID() })).json()).data;
  assert.equal(restored.playerId, recovered.playerId);
  assert.equal(restored.uid, recovered.uid);
  assert.equal((await request(`${base}/me`, { headers: { Authorization: `Bearer ${restored.credential}` } })).status, 200);
  const newAccountBody = { code: newProfile, deviceId, create: true };
  const created = (await (await post('session', newAccountBody)).json()).data;
  const retried = (await (await post('session', newAccountBody)).json()).data;
  assert.equal(created.playerId, retried.playerId);
  assert.notEqual(created.playerId, original.publicId);
  assert.equal(await Player.countDocuments(), 2);

  await Player.deleteOne({ _id: original._id });
  const missing = await post('session', { code: proofCode, deviceId: randomUUID() });
  assert.equal(missing.status, 409);
  const provisioned = await post('session', { code: proofCode, deviceId: randomUUID(), create: true });
  assert.equal(provisioned.status, 200);
  assert.equal((await provisioned.json()).data.uid, recovered.uid);
  assert.ok(await Player.exists({ _id: original._id }));
});

test('linked player migration, offline retries, purchase validation and admin player reads', { skip: !testPlayGames }, async () => {
  const { app } = await import('./app.js');
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const base = `http://127.0.0.1:${address.port}`;
    const health = await fetch(`${base}/health/ready`);
    assert.equal(health.status, 200);
    assert.equal((await health.json()).datastore, 'firestore');
    const credential = randomBytes(32).toString('base64url');
    assert.equal((await fetch(`${base}/api/v1/player/guest`, { method: 'POST' })).status, 404);
    const [playerModels, playerMiddleware, economyModels] = await Promise.all([
      import('./database/models/Player.js'), import('./middleware/player.js'), import('./database/models/Economy.js'),
    ]);
    const { Player, PlayerSession } = playerModels;
    const { Wallet } = economyModels;
    const { hashPlayerCredential } = playerMiddleware;
    const player = await Player.create({ publicId: randomBytes(12).toString('base64url'), accountType: 'linked', platform: 'android' });
    await PlayerSession.create({ playerId: player._id, credentialHash: hashPlayerCredential(credential), platform: 'android', expiresAt: new Date(Date.now() + 86_400_000) });
    await Wallet.create({ playerId: player._id, balance: 0 });
    const first = { data: { playerId: player.publicId, status: player.status } };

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

    const billingStatus = await fetch(`${base}/api/v1/billing/status`);
    assert.equal(billingStatus.status, 200);
    assert.equal(billingStatus.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await billingStatus.json(), { data: { purchasesEnabled: false } });

    const restorePurchases = await fetch(`${base}/api/v1/billing/restore`, { headers: { authorization: `Bearer ${credential}` } });
    assert.equal(restorePurchases.status, 200);
    assert.deepEqual(await restorePurchases.json(), { data: { entitlements: [] } });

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

    const { PlayerEmailIdentity, LegacyPlayerIdentity, PlayerProgress } = playerModels;
    const { ArrowsAudit, GameplayCompletion, VerifiedProgress } = await import('./database/models/Operations.js');
    const { RewardClaim } = economyModels;
    const { commitVerifiedCompletion } = await import('./modules/gameplay/routes.js');
    await PlayerEmailIdentity.create({ playerId: player._id, email: 'verified-player@example.test' });
    const differentPlayer = await Player.create({ publicId: randomUUID(), accountType: 'linked', platform: 'android' });
    await LegacyPlayerIdentity.create({ playerId: differentPlayer._id, email: 'legacy-only@example.test' });
    const adminRequest = (method: string, path: string, payload: Record<string, unknown>, scope = 'arrows.migrations.manage') => {
      const originalUrl = '/api/v1/admin' + path;
      const body = JSON.stringify(payload);
      const digest = createHash('sha256').update(body).digest('hex');
      const at = String(Date.now());
      const nonce = randomBytes(18).toString('base64url');
      const signature = createHmac('sha256', process.env.ADMIN_SERVICE_SECRET!)
        .update(['legacy', at, nonce, method, originalUrl, adminId, scope, service, digest].join('\n')).digest('hex');
      return fetch(base + originalUrl, { method, body, headers: {
        'content-type': 'application/json', 'x-kt-key-id': 'legacy', 'x-kt-timestamp': at, 'x-kt-nonce': nonce,
        'x-kt-admin': adminId, 'x-kt-permission': scope, 'x-kt-app': service, 'x-kt-signature': signature,
      } });
    };
    const lookup = '/players/recovery/lookup';
    const recovery = '/players/' + player.publicId + '/recovery';
    const payload = { email: 'verified-player@example.test', level: 25, reason: 'Confirmed old campaign save' };
    assert.equal((await adminRequest('POST', lookup + '/', payload, 'arrows.inventory.manage')).status, 401);
    assert.equal((await adminRequest('PATCH', recovery + '/', payload, 'arrows.players.suspend')).status, 401);
    assert.equal((await adminRequest('POST', lookup, { email: 'legacy-only@example.test' })).status, 404);
    const found = await adminRequest('POST', lookup, { email: ' VERIFIED-PLAYER@EXAMPLE.TEST ' });
    assert.equal(found.status, 200);
    assert.equal(found.headers.get('cache-control'), 'no-store');
    const identity = (await found.json()).data;
    assert.equal(identity.playerId, player.publicId);
    assert.equal(identity.unlockedLevel, 17);
    assert.equal('email' in identity, false);
    assert.equal((await adminRequest('PATCH', '/players/' + differentPlayer.publicId + '/recovery', payload)).status, 404);
    assert.equal((await adminRequest('PATCH', recovery, { ...payload, level: 2001 })).status, 400);

    const claimsBefore = await RewardClaim.countDocuments({ playerId: player._id });
    const applied = await adminRequest('PATCH', recovery, payload);
    assert.equal(applied.status, 200);
    assert.deepEqual((await applied.json()).data, { playerId: player.publicId, changed: true, unlockedLevel: 25, restoredLevel: 25 });
    const repeat = await adminRequest('PATCH', recovery, { ...payload, level: 20 });
    assert.equal(repeat.status, 200);
    assert.equal((await repeat.json()).data.changed, false);
    const recovered = await PlayerProgress.findOne({ playerId: player._id }).lean();
    assert.equal(recovered?.completedLevels, 12);
    assert.equal(recovered?.hints, 2);
    assert.equal(recovered?.unlockedLevel, 25);
    assert.equal(await RewardClaim.countDocuments({ playerId: player._id }), claimsBefore);
    assert.equal(await GameplayCompletion.countDocuments({ playerId: player._id }), 0);
    assert.equal((await Wallet.findOne({ playerId: player._id }).lean())?.balance, 10);
    const audits = await ArrowsAudit.find({ action: 'player.progress.restore_level', target: player.publicId }).lean();
    assert.equal(audits.length, 1);
    assert.equal(audits[0]?.reason, payload.reason);

    const dailyAdjustment = { dailyCompletion: '2026-11-12', reason: 'Restore confirmed daily clear' };
    assert.equal((await adminRequest('PATCH', recovery, { ...dailyAdjustment, dailyCompletion: '2026-02-30' })).status, 400);
    const adjusted = await adminRequest('PATCH', recovery, dailyAdjustment);
    assert.equal(adjusted.status, 200);
    assert.equal((await adjusted.json()).data.dailyCompletionAdded, true);
    const adjustedAgain = await adminRequest('PATCH', recovery, dailyAdjustment);
    assert.equal((await adjustedAgain.json()).data.changed, false);
    assert.ok((await PlayerProgress.findOne({ playerId: player._id }).lean())?.dailyCompletedDates.includes(dailyAdjustment.dailyCompletion));
    assert.equal(await RewardClaim.countDocuments({ playerId: player._id }), claimsBefore);

    const coinAdjustment = { playerId: player.publicId, amount: -3, reason: 'Correct confirmed coin balance', idempotencyKey: randomUUID() };
    const adjustCoins = () => adminRequest('POST', '/transactions', coinAdjustment, 'arrows.coins.manage');
    const coinResults = await Promise.all([adjustCoins(), adjustCoins()]);
    assert.deepEqual(coinResults.map((response) => response.status), [201, 201]);
    const coinChanges = await Promise.all(coinResults.map(async (response) => (await response.json()).data));
    assert.equal(coinChanges[0].transactionId, coinChanges[1].transactionId);
    assert.equal(coinChanges[0].balance, 7);
    assert.equal(await ArrowsAudit.countDocuments({ action: 'wallet.adjust', target: player.publicId }), 1);

    const completion = { playerId: String(player._id), mode: 'campaign' as const, eventId: randomUUID(), payloadHash: 'verified-fixture', reward: 0 };
    await assert.rejects(commitVerifiedCompletion({ ...completion, puzzleKey: 'campaign:26' }), { code: 'LEVEL_NOT_UNLOCKED' });
    await commitVerifiedCompletion({ ...completion, puzzleKey: 'campaign:25' });
    const verified = await VerifiedProgress.findOne({ playerId: player._id }).lean();
    assert.equal(verified?.campaignUnlockedLevel, 26);
    assert.equal(verified?.verifiedCampaignClears, 1);

  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
