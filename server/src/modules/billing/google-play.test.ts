import { strict as assert } from 'node:assert';
import { test } from 'node:test';

process.env.PLAYER_TOKEN_PEPPER ||= 'unit-test-player-pepper-not-production';
process.env.CONFIG_ENCRYPTION_KEY ||= 'unit-test-config-encryption-key-not-production';
process.env.ADMIN_SERVICE_SECRET ||= 'unit-test-admin-service-secret-not-production';
const { obfuscatedPlayAccountId, validateProductPurchaseResponse } = await import('./google-play.js');

test('Play purchase responses must match the product, purchased state, and supported quantity', () => {
  const receipt = validateProductPurchaseResponse('coins_1000', { productId: 'coins_1000', purchaseState: 0, quantity: 1, orderId: 'test-order' });
  assert.equal(receipt.orderId, 'test-order');
  assert.throws(() => validateProductPurchaseResponse('coins_1000', { productId: 'remove_ads', purchaseState: 0, quantity: 1 }), { code: 'PRODUCT_MISMATCH' });
  assert.throws(() => validateProductPurchaseResponse('coins_1000', { productId: 'coins_1000', purchaseState: 1, quantity: 1 }), { code: 'PURCHASE_NOT_COMPLETE' });
  assert.throws(() => validateProductPurchaseResponse('coins_1000', { productId: 'coins_1000', purchaseState: 2, quantity: 1 }), { code: 'PURCHASE_PENDING', status: 409 });
  assert.throws(() => validateProductPurchaseResponse('coins_1000', { productId: 'coins_1000', purchaseState: 0, quantity: 2 }), { code: 'PURCHASE_QUANTITY_UNSUPPORTED' });
});

test('Play account identifiers are stable, one-way, and within the provider limit', () => {
  const first = obfuscatedPlayAccountId('arrows-player-public-id');
  assert.equal(first, obfuscatedPlayAccountId('arrows-player-public-id'));
  assert.notEqual(first, obfuscatedPlayAccountId('another-player-public-id'));
  assert.match(first, /^[0-9a-f]{64}$/);
});
