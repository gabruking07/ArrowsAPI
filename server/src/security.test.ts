import { strict as assert } from 'node:assert';
import { test } from 'node:test';

process.env.PLAYER_TOKEN_PEPPER ||= 'unit-test-player-pepper-not-production';
process.env.CONFIG_ENCRYPTION_KEY ||= 'unit-test-config-encryption-key-not-production';
process.env.ADMIN_SERVICE_SECRET ||= 'unit-test-admin-service-secret-not-production';

const { hashPlayerCredential } = await import('./middleware/player.js');
const { COIN_PRODUCTS, REMOVE_ADS_PRODUCT_ID } = await import('./modules/billing/google-play.js');

test('player bearer credentials are keyed and deterministic', () => {
  assert.equal(hashPlayerCredential('credential-A'), hashPlayerCredential('credential-A'));
  assert.notEqual(hashPlayerCredential('credential-A'), hashPlayerCredential('credential-B'));
  assert.notEqual(hashPlayerCredential('credential-A'), 'credential-A');
});

test('existing Play product identifiers remain in the server verification map', () => {
  assert.deepEqual(COIN_PRODUCTS, { coins_1000:1000, coins_3000:3000, coins_7000:7000, coins_15000:15000, coins_40000:40000, coins_100000:100000, coins_250000:250000 });
  assert.equal(REMOVE_ADS_PRODUCT_ID, 'remove_ads');
});
