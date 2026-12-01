import { Capacitor, registerPlugin } from '@capacitor/core';
import { SocialLogin } from '@capgo/capacitor-social-login';
import type { SavedProgress } from './types';

type SecureCredentialPlugin = {
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
  remove(options: { key: string }): Promise<void>;
};

const SecureCredential = registerPlugin<SecureCredentialPlugin>('SecureCredential');
const apiBase = (import.meta.env.VITE_ARROWS_API_URL as string | undefined)?.trim().replace(/\/$/, '') || '';
const credentialKey = 'arrows_cloud_credential_v1';
const removeAdsCacheKey = 'arrows_verified_remove_ads_v1';
const migrationMarkerPrefix = 'arrows_cloud_migration_v1:';
const pendingSyncPrefix = 'arrows_pending_sync_event_v1:';
const referenceCacheKey = 'arrows_cloud_reference_cache_v1';
type PendingSync = { eventId: string; progress: unknown };
let cloudRetryDelayMs = 1_000;
let cloudRetryTimer: number | null = null;
let referenceRefreshInFlight = false;

function scheduleCloudRetry(progress: SavedProgress) {
  if (!apiBase || !progress.cloudSync || typeof window === 'undefined' || cloudRetryTimer !== null) return;
  const delay = cloudRetryDelayMs;
  cloudRetryDelayMs = Math.min(300_000, cloudRetryDelayMs * 2);
  cloudRetryTimer = window.setTimeout(() => {
    cloudRetryTimer = null;
    void initializeCloudPlayer(progress);
  }, delay);
}

function clearCloudRetry() {
  cloudRetryDelayMs = 1_000;
  if (cloudRetryTimer !== null && typeof window !== 'undefined') window.clearTimeout(cloudRetryTimer);
  cloudRetryTimer = null;
}

function randomToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function getCredential(): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const saved = await SecureCredential.get({ key: credentialKey }).then((result) => result.value).catch(() => null);
    if (saved && /^[A-Za-z0-9_-]{43,64}$/.test(saved)) {
      localStorage.removeItem(credentialKey);
      return saved;
    }
    const legacy = localStorage.getItem(credentialKey);
    if (legacy && /^[A-Za-z0-9_-]{43,64}$/.test(legacy)) {
      await SecureCredential.set({ key: credentialKey, value: legacy });
      localStorage.removeItem(credentialKey);
      return legacy;
    }
    const credential = randomToken();
    await SecureCredential.set({ key: credentialKey, value: credential });
    return credential;
  }
  const saved = localStorage.getItem(credentialKey);
  if (saved && /^[A-Za-z0-9_-]{43,64}$/.test(saved)) return saved;
  const credential = randomToken();
  localStorage.setItem(credentialKey, credential);
  return credential;
}

export async function cacheVerifiedRemoveAds(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await SecureCredential.set({ key: removeAdsCacheKey, value: 'verified' });
    return;
  }
  localStorage.setItem(removeAdsCacheKey, 'verified');
}

export async function hasCachedVerifiedRemoveAds(): Promise<boolean> {
  try {
    const value = Capacitor.isNativePlatform()
      ? await SecureCredential.get({ key: removeAdsCacheKey }).then((result) => result.value)
      : localStorage.getItem(removeAdsCacheKey);
    return value === 'verified';
  } catch { return false; }
}

async function request(path: string, credential: string, init: RequestInit = {}, timeoutMs = 8_000): Promise<Response> {
  if (!apiBase) throw new Error('Arrows cloud API is not configured.');
  return fetch(`${apiBase}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${credential}`, ...init.headers },
    signal: AbortSignal.timeout(timeoutMs),
  });
}

export type PurchaseVerification = { verified: boolean; duplicate: boolean; coinsGranted: number; entitlement: string | null };
export type CloudDailyReward = { claimed: boolean; duplicate: boolean; amount: number; streakDay: number; balance: number };
export type CloudCosmeticPurchase = { purchased: boolean; balance: number };
export type CloudReferenceData = { configuration: Record<string, unknown>; configurationVersion: number; cosmetics: Array<Record<string, unknown>>; cachedAt: string };
export type CloudSyncResult = {
  progress: { unlockedLevel: number; completedLevels: number; totalCleared: number; hints: number; loginStreakCount: number; lastLoginClaimDate: string | null; perfectClears: number; bestStreakAllTime: number; challengesCompleted: number; starsByLevel: Record<number, number>; bestMovesByLevel: Record<number, number>; dailyCompletedDates: string[]; unlockedCosmetics?: string[]; customLevels: SavedProgress['customLevels']; settings: Partial<SavedProgress>; clientUpdatedAt?: string } | null;
  inventory: Array<{ cosmeticId: string; status: 'verified' | 'legacy_pending_review' }>;
  entitlements: Array<{ entitlement: string }>;
  wallet: { balance: number; authority: 'server' };
};
export type CloudIdentityInfo = { providers: string[]; email: string | null };
export type CloudIdentitySession = CloudIdentityInfo & { credential: string; playerId: string; cloud: CloudSyncResult };
export type CloudAuthStatus = { emailOtpConfigured: boolean; googleOAuthConfigured: boolean };

async function saveCredential(credential: string) {
  if (Capacitor.isNativePlatform()) await SecureCredential.set({ key: credentialKey, value: credential });
  else localStorage.setItem(credentialKey, credential);
}

async function ensureGuest(credential: string, progress?: SavedProgress) {
  const response = await fetch(`${apiBase}/api/v1/player/guest`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      credential, displayName: progress?.playerName || 'Player',
      platform: Capacitor.getPlatform() === 'android' ? 'android' : Capacitor.isNativePlatform() ? 'unknown' : 'web',
      ...(progress ? { reportedProgress: { unlockedLevel: progress.unlockedLevel, completedLevels: Object.keys(progress.starsByLevel).length, totalCleared: progress.totalCleared } } : {}),
    }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error('Player account is unavailable.');
  return response.json() as Promise<{ data: { playerId: string; status: string; accountType: 'guest' | 'linked' } }>;
}

export function getCachedCloudReferenceData(): CloudReferenceData | null {
  try {
    return JSON.parse(localStorage.getItem(referenceCacheKey) || 'null') as CloudReferenceData | null;
  } catch { return null; }
}

async function refreshCloudReferenceData() {
  if (referenceRefreshInFlight) return;
  const existing = getCachedCloudReferenceData();
  if (existing && Date.now() - new Date(existing.cachedAt).valueOf() < 15 * 60_000) return;
  referenceRefreshInFlight = true;
  try {
    const [configResponse, cosmeticsResponse] = await Promise.all([
      fetch(`${apiBase}/api/v1/game/configuration`, { signal: AbortSignal.timeout(6_000) }),
      fetch(`${apiBase}/api/v1/shop/cosmetics`, { signal: AbortSignal.timeout(6_000) }),
    ]);
    if (!configResponse.ok || !cosmeticsResponse.ok) return;
    const [configPayload, cosmeticsPayload] = await Promise.all([configResponse.json(), cosmeticsResponse.json()]) as [
      { data?: { configuration?: Record<string, unknown>; version?: number } },
      { data?: { items?: Array<Record<string, unknown>> } },
    ];
    localStorage.setItem(referenceCacheKey, JSON.stringify({ configuration: configPayload.data?.configuration ?? {}, configurationVersion: configPayload.data?.version ?? 0, cosmetics: cosmeticsPayload.data?.items ?? [], cachedAt: new Date().toISOString() } satisfies CloudReferenceData));
  } catch { /* Keep the last validated local catalog and configuration cache. */ }
  finally { referenceRefreshInFlight = false; }
}

export async function verifyCloudPurchase(productId: string, purchaseToken: string): Promise<PurchaseVerification> {
  if (!apiBase) throw new Error('Secure purchase verification is not configured.');
  const healthResponse = await fetch(`${apiBase}/health`, { signal: AbortSignal.timeout(5_000) });
  const health = await healthResponse.json().catch(() => null) as { billing?: string } | null;
  if (!healthResponse.ok || health?.billing !== 'configured') throw new Error('Google Play purchase verification is not configured.');
  const credential = await getCredential();
  await ensureGuest(credential);
  const response = await request('/api/v1/billing/verify', credential, { method: 'POST', body: JSON.stringify({ productId, purchaseToken }) }, 15_000);
  const payload = await response.json().catch(() => null) as { data?: PurchaseVerification; error?: { message?: string } } | null;
  if (!response.ok || !payload?.data?.verified) throw new Error(payload?.error?.message || 'Google Play purchase could not be verified.');
  return payload.data;
}

export async function claimCloudDailyReward(): Promise<CloudDailyReward | null> {
  if (!apiBase || !navigator.onLine) return null;
  try {
    const credential = await getCredential();
    await ensureGuest(credential);
    const response = await request('/api/v1/player/daily-reward/claim', credential, { method: 'POST', body: '{}' });
    const payload = await response.json().catch(() => null) as { data?: CloudDailyReward } | null;
    return response.ok ? payload?.data ?? null : null;
  } catch {
    return null;
  }
}

export function cloudApiConfigured(): boolean {
  return Boolean(apiBase);
}

export async function getCloudIdentityInfo(): Promise<CloudIdentityInfo> {
  const credential = await getCredential();
  const response = await request('/api/v1/player/identity', credential, {}, 8_000);
  const payload = await response.json().catch(() => null) as { data?: CloudIdentityInfo; error?: { message?: string } } | null;
  if (!response.ok || !payload?.data) throw new Error(payload?.error?.message || 'Linked sign-in methods could not be loaded.');
  return payload.data;
}

export async function getCloudAuthStatus(): Promise<CloudAuthStatus> {
  if (!apiBase) return { emailOtpConfigured: false, googleOAuthConfigured: false };
  try {
    const response = await fetch(`${apiBase}/api/v1/player/auth/status`, { signal: AbortSignal.timeout(8_000) });
    const payload = await response.json().catch(() => null) as { data?: CloudAuthStatus } | null;
    if (!response.ok || !payload?.data) return { emailOtpConfigured: false, googleOAuthConfigured: false };
    return { ...payload.data, googleOAuthConfigured: payload.data.googleOAuthConfigured && Boolean((import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID as string | undefined)?.trim()) };
  } catch {
    return { emailOtpConfigured: false, googleOAuthConfigured: false };
  }
}

export async function requestCloudEmailOtp(email: string, action: 'sign-in' | 'link'): Promise<void> {
  if (!apiBase) throw new Error('Email sign-in is not configured.');
  const path = action === 'link' ? '/api/v1/player/auth/email/link/request' : '/api/v1/player/auth/email/request';
  const response = action === 'link'
    ? await request(path, await getCredential(), { method: 'POST', body: JSON.stringify({ email }) }, 12_000)
    : await fetch(`${apiBase}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }), signal: AbortSignal.timeout(12_000) });
  const payload = await response.json().catch(() => null) as { error?: { message?: string } } | null;
  if (!response.ok) throw new Error(payload?.error?.message || 'Email code could not be sent. Please try again.');
}

export async function verifyCloudEmailOtp(email: string, code: string, action: 'sign-in' | 'link'): Promise<CloudIdentityInfo | CloudIdentitySession> {
  if (!apiBase) throw new Error('Email sign-in is not configured.');
  const platform = Capacitor.getPlatform() === 'android' ? 'android' : Capacitor.isNativePlatform() ? 'unknown' : 'web';
  const path = action === 'link' ? '/api/v1/player/auth/email/link/verify' : '/api/v1/player/auth/email/verify';
  const body = action === 'link' ? { email, code } : { email, code, platform };
  const response = action === 'link'
    ? await request(path, await getCredential(), { method: 'POST', body: JSON.stringify(body) }, 12_000)
    : await fetch(`${apiBase}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12_000) });
  const payload = await response.json().catch(() => null) as { data?: CloudIdentityInfo | CloudIdentitySession; error?: { message?: string } } | null;
  if (!response.ok || !payload?.data) throw new Error(payload?.error?.message || 'Email code could not be verified.');
  if (action === 'sign-in') {
    const session = payload.data as CloudIdentitySession;
    if (!session.credential || !session.cloud) throw new Error('Email account could not be opened.');
    await saveCredential(session.credential);
    return session;
  }
  return payload.data as CloudIdentityInfo;
}

let googleLoginInitialization: Promise<void> | null = null;
async function getGoogleIdToken(): Promise<string> {
  const webClientId = (import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID as string | undefined)?.trim();
  if (!webClientId) throw new Error('Google sign-in is not configured in this app build. Add VITE_GOOGLE_WEB_CLIENT_ID and rebuild.');
  googleLoginInitialization ??= SocialLogin.initialize({ google: { webClientId, mode: 'online', skipAuthOnlyAuthorizationAfterSignIn: true } });
  await googleLoginInitialization;
  const result = await SocialLogin.login({ provider: 'google', options: {} });
  const idToken = result.result.responseType === 'online' ? result.result.idToken : null;
  if (!idToken) throw new Error('Google did not return a sign-in token. Check the Web client ID and Android package/SHA-1 configuration.');
  return idToken;
}

export async function authenticateCloudGoogle(action: 'sign-in' | 'link'): Promise<CloudIdentityInfo | CloudIdentitySession> {
  if (!apiBase) throw new Error('Google sign-in is not configured.');
  const idToken = await getGoogleIdToken();
  const platform = Capacitor.getPlatform() === 'android' ? 'android' : Capacitor.isNativePlatform() ? 'unknown' : 'web';
  const path = action === 'link' ? '/api/v1/player/auth/google/link' : '/api/v1/player/auth/google/verify';
  const body = action === 'link' ? { idToken } : { idToken, platform };
  const response = action === 'link'
    ? await request(path, await getCredential(), { method: 'POST', body: JSON.stringify(body) }, 12_000)
    : await fetch(`${apiBase}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12_000) });
  const payload = await response.json().catch(() => null) as { data?: CloudIdentityInfo | CloudIdentitySession; error?: { message?: string } } | null;
  if (!response.ok || !payload?.data) throw new Error(payload?.error?.message || 'Google sign-in could not be completed.');
  if (action === 'sign-in') {
    const session = payload.data as CloudIdentitySession;
    if (!session.credential || !session.cloud) throw new Error('Google account could not be opened.');
    await saveCredential(session.credential);
    return session;
  }
  return payload.data as CloudIdentityInfo;
}

export async function purchaseCloudCosmetic(cosmeticId: string): Promise<CloudCosmeticPurchase> {
  if (!apiBase) throw Object.assign(new Error('Cloud shop is not configured.'), { code: 'CLOUD_UNCONFIGURED' });
  const credential = await getCredential();
  const account = await ensureGuest(credential);
  const key = `arrows_cosmetic_purchase_v1:${account.data.playerId}:${cosmeticId}`;
  let idempotencyKey = localStorage.getItem(key);
  if (!idempotencyKey) {
    idempotencyKey = randomUuid();
    localStorage.setItem(key, idempotencyKey);
  }
  let response: Response;
  try {
    response = await request('/api/v1/shop/purchase', credential, { method: 'POST', body: JSON.stringify({ cosmeticId, idempotencyKey }) }, 12_000);
  } catch {
    throw Object.assign(new Error('Cloud shop could not be reached. Retry before repeating the purchase.'), { code: 'CLOUD_RESULT_UNKNOWN' });
  }
  const payload = await response.json().catch(() => null) as { data?: CloudCosmeticPurchase; error?: { code?: string; message?: string } } | null;
  if (!response.ok || !payload?.data?.purchased) {
    throw Object.assign(new Error(payload?.error?.message || 'Cloud purchase could not be completed.'), { code: payload?.error?.code || 'CLOUD_PURCHASE_FAILED' });
  }
  localStorage.removeItem(key);
  return payload.data;
}

function makeProgressSnapshot(progress: SavedProgress) {
  let updatedAt = progress.updatedAt;
  try {
    const stored = JSON.parse(localStorage.getItem('arrows_puzzle_progress_v3') || 'null') as { updatedAt?: string } | null;
    if (stored?.updatedAt) updatedAt = stored.updatedAt;
  } catch { /* Use the in-memory save timestamp. */ }
  return {
    unlockedLevel: progress.unlockedLevel,
    completedLevels: Object.keys(progress.starsByLevel).length,
    totalCleared: progress.totalCleared,
    hints: progress.hints,
    loginStreakCount: progress.loginStreakCount,
    lastLoginClaimDate: progress.lastLoginClaimDate,
    perfectClears: progress.perfectClears,
    bestStreakAllTime: progress.bestStreakAllTime,
    challengesCompleted: progress.challengesCompleted,
    starsByLevel: progress.starsByLevel,
    bestMovesByLevel: progress.bestMovesByLevel,
    dailyCompletedDates: progress.dailyCompletedDates,
    unlockedCosmetics: progress.unlockedCosmetics,
    customLevels: progress.customLevels,
    settings: {
      playerName: progress.playerName,
      muted: progress.muted,
      musicEnabled: progress.musicEnabled,
      hapticIntensity: progress.hapticIntensity,
      theme: progress.theme,
      language: progress.language,
      cloudSync: progress.cloudSync,
      tutorialSeen: progress.tutorialSeen,
      equippedArrowColor: progress.equippedArrowColor,
      equippedBoardStyle: progress.equippedBoardStyle,
      equippedBoardTheme: progress.equippedBoardTheme,
    },
    updatedAt: updatedAt ?? new Date().toISOString(),
  };
}

function createLegacyClaim(progress: SavedProgress) {
  const sourceKeys = ['arrows_puzzle_progress_v3', 'arrows_puzzle_progress_v2'].filter((key) => localStorage.getItem(key) !== null);
  return {
    migrationId: 'legacy-v1',
    schemaVersion: 1,
    sourceKeys,
    claimedCoins: Math.max(0, Math.floor(Number(progress.coins) || 0)),
    legacyAdsRemoved: progress.adsRemoved,
    unlockedCosmetics: [...new Set(progress.unlockedCosmetics)].slice(0, 100),
    progress: makeProgressSnapshot(progress),
  };
}

function randomUuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Registers the guest, submits a one-time reviewable legacy claim, then syncs progress. Local save keys are never deleted. */
export async function initializeCloudPlayer(progress: SavedProgress): Promise<CloudSyncResult | null> {
  if (!apiBase || !progress.cloudSync) return null;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    scheduleCloudRetry(progress);
    return null;
  }
  try {
    const credential = await getCredential();
    const account = await ensureGuest(credential, progress);
    void refreshCloudReferenceData();
    const migrationMarkerKey = `${migrationMarkerPrefix}${account.data.playerId}`;
    const pendingSyncKey = `${pendingSyncPrefix}${account.data.playerId}`;

    if (!localStorage.getItem(migrationMarkerKey)) {
      const migrationResponse = await request('/api/v1/player/migrate', credential, { method: 'POST', body: JSON.stringify(createLegacyClaim(progress)) });
      if (migrationResponse.status === 409) {
        const error = await migrationResponse.json().catch(() => null) as { error?: { code?: string } } | null;
        if (error?.error?.code !== 'MIGRATION_ALREADY_CLAIMED') return null;
      } else if (!migrationResponse.ok) { scheduleCloudRetry(progress); return null; }
      else {
      const migrationResult = await migrationResponse.json() as { data?: { migrated?: boolean } };
        if (!migrationResult.data?.migrated) { scheduleCloudRetry(progress); return null; }
      }
      localStorage.setItem(migrationMarkerKey, 'acknowledged-v1');
    }

    const snapshot = makeProgressSnapshot(progress);
    let queued: PendingSync | null = null;
    try { queued = JSON.parse(localStorage.getItem(pendingSyncKey) || 'null') as PendingSync | null; } catch { queued = null; }
    if (!queued || JSON.stringify(queued.progress) !== JSON.stringify(snapshot)) {
      queued = { eventId: randomUuid(), progress: snapshot };
      localStorage.setItem(pendingSyncKey, JSON.stringify(queued));
    }
    const syncResponse = await request('/api/v1/player/sync', credential, { method: 'POST', body: JSON.stringify(queued) });
    if (!syncResponse.ok) { scheduleCloudRetry(progress); return null; }
    const syncResult = await syncResponse.json() as { data?: CloudSyncResult };
    const savedQueue = localStorage.getItem(pendingSyncKey);
    if (savedQueue === JSON.stringify(queued)) localStorage.removeItem(pendingSyncKey);
    clearCloudRetry();
    return syncResult.data ?? null;
  } catch {
    // Keep the last local snapshot queued; sync retries on the next save, resume, or network recovery.
    scheduleCloudRetry(progress);
    return null;
  }
}

export async function createRecoveryCode(): Promise<string> {
  const credential = await getCredential();
  const response = await request('/api/v1/player/link/recovery-code', credential, { method: 'POST', body: '{}' });
  const payload = await response.json().catch(() => null) as { data?: { recoveryCode?: string }; error?: { message?: string } } | null;
  if (!response.ok || !payload?.data?.recoveryCode) throw new Error(payload?.error?.message || 'Recovery code could not be created.');
  return payload.data.recoveryCode;
}

export async function recoverCloudPlayer(recoveryCode: string): Promise<void> {
  if (!apiBase) throw new Error('Cloud recovery is not configured.');
  const previousCredential = await getCredential();
  const credential = randomToken();
  const response = await fetch(`${apiBase}/api/v1/player/recover`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ recoveryCode, credential, previousCredential, platform: Capacitor.getPlatform() === 'android' ? 'android' : 'web' }), signal: AbortSignal.timeout(8_000) });
  if (!response.ok) throw new Error('Player account could not be recovered.');
  if (Capacitor.isNativePlatform()) await SecureCredential.set({ key: credentialKey, value: credential });
  else localStorage.setItem(credentialKey, credential);
}

export async function deleteCloudAccount(): Promise<void> {
  const credential = await getCredential();
  const response = await request('/api/v1/player/me/delete', credential, { method: 'POST', body: JSON.stringify({ confirm: true }) }, 12_000);
  if (!response.ok) throw new Error('Cloud account could not be deleted.');
  if (Capacitor.isNativePlatform()) await SecureCredential.remove({ key: credentialKey }).catch(() => {});
  try { localStorage.removeItem(credentialKey); } catch { /* The remote account is already deleted. */ }
}
