import { generateKeyPairSync, sign } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { parseAdmobSignedQuery, verifyAdmobSignature } from './admob-ssv-signature.js';

test('AdMob SSV signature covers the exact query bytes before signature and key_id', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const signed = 'ad_network=123&ad_unit=abc&custom_data=abc%2Fdef&reward_amount=25&reward_item=coins&timestamp=1700000000000&transaction_id=abcdef0123456789&user_id=player_1';
  const signature = sign('sha256', Buffer.from(signed, 'utf8'), privateKey).toString('base64url');
  const parsed = parseAdmobSignedQuery(`${signed}&signature=${signature}&key_id=123456`);
  assert.ok(parsed);
  assert.equal(parsed.keyId, 123456);
  assert.equal(parsed.signedContent.toString('utf8'), signed);
  assert.equal(parsed.parameters.get('custom_data'), 'abc/def');
  assert.equal(verifyAdmobSignature({ signedContent: parsed.signedContent, signature: parsed.signature, publicKeyPem: publicKey }), true);
  assert.equal(verifyAdmobSignature({ signedContent: Buffer.from(`${signed}&changed=1`), signature: parsed.signature, publicKeyPem: publicKey }), false);
});

test('AdMob SSV parser rejects duplicate and reordered signing parameters', () => {
  const signed = 'transaction_id=abcdef0123456789';
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const signature = sign('sha256', Buffer.from(signed), privateKey).toString('base64url');
  assert.equal(parseAdmobSignedQuery(`${signed}&signature=${signature}&key_id=10&extra=1`), null);
  assert.equal(parseAdmobSignedQuery(`${signed}&signature=${signature}&key_id=10&key_id=11`), null);
  assert.equal(parseAdmobSignedQuery(`${signed}&signature=${signature}`), null);
});
