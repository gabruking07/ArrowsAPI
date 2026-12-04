import { createHash } from 'node:crypto';
import { GoogleAuth } from 'google-auth-library';
import { getGooglePlayConfiguration } from './settings.js';

export const COIN_PRODUCTS: Record<string, number> = {
  coins_1000: 1000, coins_3000: 3000, coins_7000: 7000, coins_15000: 15000,
  coins_40000: 40000, coins_100000: 100000, coins_250000: 250000,
};
export const REMOVE_ADS_PRODUCT_ID = 'remove_ads';
export function obfuscatedPlayAccountId(publicId: string) {
  return createHash('sha256').update(`arrows-play-account-v1:${publicId}`).digest('hex');
}
export async function billingConfigured() {
  try {
    const { packageName, credentials } = await getGooglePlayConfiguration();
    return Boolean(packageName && credentials?.client_email && credentials.private_key);
  } catch { return false; }
}

let cachedAuth: { fingerprint: string; auth: GoogleAuth } | undefined;
async function publisherRequest(path: string, method = 'GET') {
  const { packageName, credentials } = await getGooglePlayConfiguration();
  if (!packageName || !credentials?.client_email || !credentials.private_key) throw Object.assign(new Error('Google Play verification is not configured.'), { status: 503, code: 'BILLING_UNCONFIGURED' });
  const fingerprint = createHash('sha256').update(JSON.stringify(credentials)).digest('hex');
  if (cachedAuth?.fingerprint !== fingerprint) cachedAuth = { fingerprint, auth: new GoogleAuth({ credentials, scopes: ['https://www.googleapis.com/auth/androidpublisher'] }) };
  const auth = cachedAuth.auth;
  const client = await auth.getClient();
  const token = await client.getAccessToken();
  if (!token.token) throw new Error('Unable to obtain Google Play API access token.');
  const response = await fetch(`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(packageName)}/${path}`, { method, signal: AbortSignal.timeout(10_000), headers: { authorization: `Bearer ${token.token}`, 'content-type': 'application/json' } });
  if (!response.ok) {
    const status = response.status === 404 || response.status === 400 ? 400 : 503;
    throw Object.assign(new Error(response.status === 400 ? 'Google Play did not verify this purchase.' : 'Google Play verification is temporarily unavailable.'), { status, code: status === 400 ? 'PURCHASE_INVALID' : 'PLAY_API_UNAVAILABLE' });
  }
  return response.status === 204 ? {} : response.json();
}

export async function verifyProductPurchase(productId: string, purchaseToken: string) {
  const verified = await getProductPurchaseStatus(productId, purchaseToken);
  return validateProductPurchaseResponse(productId, verified);
}

export async function getProductPurchaseStatus(productId: string, purchaseToken: string) {
  return publisherRequest(`purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`) as Promise<{ productId?: string; quantity?: number; purchaseState?: number; consumptionState?: number; acknowledgementState?: number; orderId?: string; purchaseTimeMillis?: string; obfuscatedExternalAccountId?: string }>;
}

export type VoidedPurchaseEntry = { purchaseToken?: string; orderId?: string; voidedTimeMillis?: string; voidedReason?: number; productType?: number };
export async function getVoidedPurchasesPage(input: { startTime: number; endTime: number; pageToken?: string }) {
  const params = new URLSearchParams({ startTime: String(input.startTime), endTime: String(input.endTime), 'pageSelection.maxResults': '1000', type: '0' });
  if (input.pageToken) params.set('pageSelection.token', input.pageToken);
  return publisherRequest(`purchases/voidedpurchases?${params.toString()}`) as Promise<{ voidedPurchases?: VoidedPurchaseEntry[]; tokenPagination?: { nextPageToken?: string } }>;
}

export function validateProductPurchaseResponse(productId: string, verified: { productId?: string; quantity?: number; purchaseState?: number; consumptionState?: number; acknowledgementState?: number; orderId?: string; purchaseTimeMillis?: string; obfuscatedExternalAccountId?: string }) {
  if (verified.productId && verified.productId !== productId) throw Object.assign(new Error('Google Play product ID does not match.'), { status: 400, code: 'PRODUCT_MISMATCH' });
  if (verified.purchaseState === 2) throw Object.assign(new Error('Purchase is still pending in Google Play.'), { status: 409, code: 'PURCHASE_PENDING' });
  if (verified.purchaseState !== 0) throw Object.assign(new Error('Purchase is not in the purchased state.'), { status: 400, code: 'PURCHASE_NOT_COMPLETE' });
  if ((verified.quantity ?? 1) !== 1) throw Object.assign(new Error('Multi-quantity purchases are not supported.'), { status: 400, code: 'PURCHASE_QUANTITY_UNSUPPORTED' });
  return verified;
}

export async function consumeProductPurchase(productId: string, purchaseToken: string) {
  return publisherRequest(`purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}:consume`, 'POST');
}

export async function acknowledgeProductPurchase(productId: string, purchaseToken: string) {
  return publisherRequest(`purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`, 'POST');
}

export async function verifySubscriptionEntitlement(purchaseToken: string) {
  return verifyProductPurchase(REMOVE_ADS_PRODUCT_ID, purchaseToken);
}
