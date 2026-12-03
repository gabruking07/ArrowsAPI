import { createPublicKey, verify as verifySignature, type KeyObject } from 'node:crypto';

const signatureTail = /&signature=([^&]+)&key_id=(\d+)$/;

export function parseAdmobSignedQuery(rawQuery: string): { signedContent: Buffer; signature: Buffer; keyId: number; parameters: URLSearchParams } | null {
  if (!rawQuery || rawQuery.length > 8_192) return null;
  const match = signatureTail.exec(rawQuery);
  if (!match || !match[1] || !match[2]) return null;
  const keyId = Number(match[2]);
  if (!Number.isSafeInteger(keyId) || keyId <= 0) return null;
  const signatureText = match[1];
  if (!/^[A-Za-z0-9_-]+$/.test(signatureText)) return null;
  const signature = Buffer.from(signatureText, 'base64url');
  if (signature.length < 48 || signature.length > 80) return null;
  const signedContent = Buffer.from(rawQuery.slice(0, match.index), 'utf8');
  const parameters = new URLSearchParams(rawQuery);
  for (const key of ['signature', 'key_id']) if (parameters.getAll(key).length !== 1) return null;
  return { signedContent, signature, keyId, parameters };
}

export function verifyAdmobSignature(input: { signedContent: Buffer; signature: Buffer; publicKeyPem: string | Buffer | KeyObject }): boolean {
  try {
    const key = typeof input.publicKeyPem === 'object' && !Buffer.isBuffer(input.publicKeyPem) && 'type' in input.publicKeyPem
      ? input.publicKeyPem as KeyObject
      : createPublicKey(input.publicKeyPem);
    return verifySignature('sha256', input.signedContent, { key, dsaEncoding: 'der' }, input.signature);
  } catch { return false; }
}
