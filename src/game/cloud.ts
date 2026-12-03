import { Capacitor, registerPlugin } from '@capacitor/core';
import type { Arrow, SavedProgress } from './types';
import { storageRepository as localStorage } from './storage.mjs';

type SecureCredentialPlugin = {
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
  remove(options: { key: string }): Promise<void>;
};

const SecureCredential = registerPlugin<SecureCredentialPlugin>('SecureCredential');
const apiBase = (import.meta.env.VITE_ARROWS_API_URL as string | undefined)?.trim().replace(/\/$/, '') || '';
const credentialKey = 'arrows_cloud_credential_v1';
const removeAdsCacheKey = 'arrows_verified_remove_ads_v1';
const deviceIdKey = 'arrows_device_id_v1';
const migrationMarkerPrefix = 'arrows_cloud_migration_v1:';
const pendingSyncPrefix = 'arrows_pending_sync_event_v1:';
const pendingGameplayPrefix = 'arrows_pending_gameplay_v1:';
const pendingAnalyticsPrefix = 'arrows_pending_analytics_v1:';
const referenceCacheKey = 'arrows_cloud_reference_cache_v1';
type PendingSync = { eventId: string; progress: unknown };
export type CloudGameplayCompletionInput = {
  eventId: string;
  mode: 'campaign' | 'daily' | 'challenge';
  levelNumber?: number;
  dailyDateKey?: string;
  challengeMode?: 'LIMITED_MOVES' | 'NO_HINTS' | 'TIMER';
  exitOrder: string[];
} | {
  eventId: string;
  mode: 'custom';
  customId: string;
  width: number;
  height: number;
  arrows: Arrow[];
  exitOrder: string[];
};
export type CloudGameplayCompletion = { verified: true; balance: number; duplicate: boolean; reward: number; puzzleKey: string };
export type CloudAdRewardSession = { sessionId: string; customData: string; userId: string; amount: number; adUnitId: string; expiresAt: string };
export type CloudAdRewardStatus = { status: 'pending' | 'credited' | 'expired'; amount: number; balance: number; expiresAt: string; creditedAt: string | null };
let cloudRetryDelayMs = 1_000;
let cloudRetryTimer: number | null = null;
let referenceRefreshInFlight = false;
let cloudSessionVersion = 0;
let cloudSyncQueue: Promise<void> = Promise.resolve();
let latestCloudProgress: SavedProgress | null = null;
let activeCloudPlayerId: string | null = null;

function scheduleCloudRetry(progress: SavedProgress, sessionVersion = cloudSessionVersion) {
  if (sessionVersion !== cloudSessionVersion || !apiBase || !progress.cloudSync || typeof window === 'undefined' || cloudRetryTimer !== null) return;
  const delay = cloudRetryDelayMs;
  cloudRetryDelayMs = Math.min(300_000, cloudRetryDelayMs * 2);
  cloudRetryTimer = window.setTimeout(() => {
    cloudRetryTimer = null;
    if (sessionVersion === cloudSessionVersion) void initializeCloudPlayer(latestCloudProgress ?? progress);
  }, delay);
}

function clearCloudRetry() {
  cloudRetryDelayMs = 1_000;
  if (cloudRetryTimer !== null && typeof window !== 'undefined') window.clearTimeout(cloudRetryTimer);
  cloudRetryTimer = null;
}

async function getCredential(expectedSessionVersion?: number): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const saved = await SecureCredential.get({ key: credentialKey }).then((result) => result.value).catch(() => null);
    if (expectedSessionVersion !== undefined && expectedSessionVersion !== cloudSessionVersion) return '';
    if (saved && /^[A-Za-z0-9_-]{43,64}$/.test(saved)) {
      localStorage.removeItem(credentialKey);
      return saved;
    }
    const legacy = localStorage.getItem(credentialKey);
    if (legacy && /^[A-Za-z0-9_-]{43,64}$/.test(legacy)) {
      await SecureCredential.set({ key: credentialKey, value: legacy });
      if (expectedSessionVersion !== undefined && expectedSessionVersion !== cloudSessionVersion) {
        await SecureCredential.remove({ key: credentialKey }).catch(() => {});
        return '';
      }
      localStorage.removeItem(credentialKey);
      return legacy;
    }
    return '';
  }
  if (expectedSessionVersion !== undefined && expectedSessionVersion !== cloudSessionVersion) return '';
  const saved = localStorage.getItem(credentialKey);
  if (saved && /^[A-Za-z0-9_-]{43,64}$/.test(saved)) return saved;
  return '';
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

export type PurchaseVerification = { verified: boolean; duplicate: boolean; coinsGranted: number; entitlement: string | null; balance: number };
export type CloudDailyReward = { claimed: boolean; duplicate: boolean; amount: number; streakDay: number; streakCount: number; dayKey: string; balance: number };
export type CloudCosmeticPurchase = { purchased: boolean; balance: number };
export type CloudReferenceData = { configuration: Record<string, unknown>; configurationVersion: number; cosmetics: Array<Record<string, unknown>>; cachedAt: string };
export type CloudSyncResult = {
  playerId?: string;
  displayName?: string;
  progress: { unlockedLevel: number; completedLevels: number; totalCleared: number; hints: number; loginStreakCount: number; lastLoginClaimDate: string | null; perfectClears: number; bestStreakAllTime: number; challengesCompleted: number; starsByLevel: Record<number, number>; bestMovesByLevel: Record<number, number>; dailyCompletedDates: string[]; unlockedCosmetics?: string[]; customLevels: SavedProgress['customLevels']; settings: Partial<SavedProgress>; clientUpdatedAt?: string } | null;
  inventory: Array<{ cosmeticId: string; status: 'verified' | 'legacy_pending_review' }>;
  entitlements: Array<{ entitlement: string }>;
  wallet: { balance: number; debtBalance?: number; authority: 'server' };
};
export type CloudIdentityInfo = { providers: string[]; email: string | null };
export type CloudIdentitySession = CloudIdentityInfo & { credential: string; playerId: string; cloud: CloudSyncResult };
export type CloudAuthStatus = { emailOtpConfigured: boolean };

/** Signs out this device and clears credentials and transient account caches. */
export async function logoutCloudPlayer(): Promise<void> {
  const credential = await getCredential().catch(() => '');
  if (credential && apiBase && (typeof navigator === 'undefined' || navigator.onLine)) {
    await request('/api/v1/player/logout', credential, { method: 'POST', body: '{}' }, 2_500).catch(() => null);
  }
  activeCloudPlayerId = null;
  cloudSessionVersion += 1;
  latestCloudProgress = null;
  clearCloudRetry();
  let nativeCleanup: Promise<void> = Promise.resolve();
  try {
    const accountScopedPrefixes = [migrationMarkerPrefix, pendingSyncPrefix, 'arrows_cosmetic_purchase_v1:'];
    const keysToRemove = [credentialKey, removeAdsCacheKey];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key && accountScopedPrefixes.some((prefix) => key.startsWith(prefix))) keysToRemove.push(key);
    }
    keysToRemove.forEach((key) => localStorage.removeItem(key));
  } catch { /* Secure storage is authoritative on native devices. */ }

  if (Capacitor.isNativePlatform()) {
    nativeCleanup = Promise.all([
      SecureCredential.remove({ key: credentialKey }).catch(() => {}),
      SecureCredential.remove({ key: removeAdsCacheKey }).catch(() => {}),
    ]).then(() => undefined);
  }

  // A stalled native bridge must not leave the app appearing signed in. The
  // local session is already invalidated; give secure storage a short window
  // to finish removing the credential before returning to the sign-in screen.
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      nativeCleanup,
      new Promise<void>((resolve) => {
        timeoutId = setTimeout(resolve, 1_000);
      }),
    ]);
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}

async function saveCredential(credential: string) {
  if (Capacitor.isNativePlatform()) await SecureCredential.set({ key: credentialKey, value: credential });
  else localStorage.setItem(credentialKey, credential);
}

function pendingAnalyticsKey(playerId: string) {
  return `${pendingAnalyticsPrefix}${encodeURIComponent(playerId)}`;
}

type PendingAnalyticsEvent = { eventId: string; eventType: string; properties: Record<string, string | number | boolean> };
function loadPendingAnalytics(playerId: string): PendingAnalyticsEvent[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(pendingAnalyticsKey(playerId)) || '[]') as PendingAnalyticsEvent[];
    return Array.isArray(parsed) ? parsed.filter((event) => event && typeof event.eventId === 'string' && typeof event.eventType === 'string').slice(-200) : [];
  } catch { return []; }
}

async function flushPendingAnalytics(playerId: string, credential: string, sessionVersion = cloudSessionVersion) {
  if (playerId !== activeCloudPlayerId || sessionVersion !== cloudSessionVersion || !apiBase || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
  const events = loadPendingAnalytics(playerId);
  if (!events.length) return;
  try {
    const response = await request('/api/v1/analytics/events/batch', credential, { method: 'POST', body: JSON.stringify({ events: events.slice(0, 50) }) }, 8_000);
    if (!response.ok || sessionVersion !== cloudSessionVersion || playerId !== activeCloudPlayerId) return;
    const remaining = events.slice(50);
    if (remaining.length) localStorage.setItem(pendingAnalyticsKey(playerId), JSON.stringify(remaining));
    else localStorage.removeItem(pendingAnalyticsKey(playerId));
  } catch { /* The durable local queue is retried after the next successful player sync. */ }
}

export async function submitCloudAnalyticsEvent(playerId: string, eventType: string, properties: Record<string, string | number | boolean> = {}) {
  if (!playerId || playerId !== activeCloudPlayerId || !/^[a-z][a-z0-9_.-]{1,79}$/.test(eventType)) return;
  const event: PendingAnalyticsEvent = { eventId: randomUuid(), eventType, properties };
  const pending = loadPendingAnalytics(playerId);
  pending.push(event);
  localStorage.setItem(pendingAnalyticsKey(playerId), JSON.stringify(pending.slice(-200)));
  const credential = await getCredential().catch(() => '');
  if (credential) await flushPendingAnalytics(playerId, credential);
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
  if (!credential) throw new Error('Sign in before verifying a purchase.');
  const response = await request('/api/v1/billing/verify', credential, { method: 'POST', body: JSON.stringify({ productId, purchaseToken }) }, 15_000);
  const payload = await response.json().catch(() => null) as { data?: PurchaseVerification; error?: { message?: string } } | null;
  if (!response.ok || !payload?.data?.verified) throw new Error(payload?.error?.message || 'Google Play purchase could not be verified.');
  return payload.data;
}

/** Returns a deterministic, non-PII identifier for Google Play purchases on this account. */
export async function getCloudPurchaseAccountToken(): Promise<string | undefined> {
  if (Capacitor.getPlatform() !== 'android' || !globalThis.crypto?.subtle) return undefined;
  const sessionVersion = cloudSessionVersion;
  let playerId = activeCloudPlayerId;
  if (!playerId) {
    const credential = await getCredential(sessionVersion).catch(() => '');
    if (!credential || !apiBase) return undefined;
    const response = await request('/api/v1/player/me', credential, {}, 5_000).catch(() => null);
    if (!response?.ok) return undefined;
    const payload = await response.json().catch(() => null) as { data?: { player?: { publicId?: string } } } | null;
    playerId = payload?.data?.player?.publicId ?? null;
    if (!playerId || sessionVersion !== cloudSessionVersion) return undefined;
    activeCloudPlayerId = playerId;
  }
  const bytes = new TextEncoder().encode(`arrows-play-account-v1:${playerId}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  if (sessionVersion !== cloudSessionVersion) return undefined;
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function claimCloudDailyReward(): Promise<CloudDailyReward | null> {
  if (!apiBase || !navigator.onLine) return null;
  try {
    const credential = await getCredential();
    if (!credential) return null;
    const response = await request('/api/v1/player/daily-reward/claim', credential, { method: 'POST', body: '{}' });
    const payload = await response.json().catch(() => null) as { data?: CloudDailyReward } | null;
    return response.ok ? payload?.data ?? null : null;
  } catch {
    return null;
  }
}

export async function createCloudAdRewardSession(): Promise<CloudAdRewardSession> {
  const credential = await getCredential();
  if (!credential) throw new Error('Sign in before claiming coin rewards from ads.');
  const response = await request('/api/v1/ad-rewards/session', credential, { method: 'POST', body: JSON.stringify({ placement: 'bonus_coins' }) }, 8_000);
  const payload = await response.json().catch(() => null) as { data?: CloudAdRewardSession; error?: { message?: string } } | null;
  if (!response.ok || !payload?.data) throw new Error(payload?.error?.message || 'Server verified coin rewards are unavailable.');
  return payload.data;
}

export async function getCloudAdRewardStatus(sessionId: string): Promise<CloudAdRewardStatus | null> {
  const credential = await getCredential();
  if (!credential) return null;
  const response = await request(`/api/v1/ad-rewards/session/${encodeURIComponent(sessionId)}`, credential, {}, 6_000);
  const payload = await response.json().catch(() => null) as { data?: CloudAdRewardStatus } | null;
  return response.ok ? payload?.data ?? null : null;
}

function pendingGameplayKey(playerId: string) {
  return `${pendingGameplayPrefix}${encodeURIComponent(playerId)}`;
}

function savePendingGameplay(playerId: string, event: CloudGameplayCompletionInput) {
  if (!playerId) return;
  const key = pendingGameplayKey(playerId);
  let pending: CloudGameplayCompletionInput[] = [];
  try { pending = JSON.parse(localStorage.getItem(key) || '[]') as CloudGameplayCompletionInput[]; } catch { pending = []; }
  if (!pending.some((item) => item.eventId === event.eventId)) pending.push(event);
  localStorage.setItem(key, JSON.stringify(pending.slice(-500)));
}

export async function submitCloudGameplayCompletion(playerId: string, event: CloudGameplayCompletionInput): Promise<CloudGameplayCompletion | null> {
  if (!apiBase || activeCloudPlayerId !== playerId) return null;
  const credential = await getCredential();
  if (!credential) return null;
  try {
    const path = event.mode === 'custom' ? '/api/v1/gameplay/custom-complete' : '/api/v1/gameplay/complete';
    const response = await request(path, credential, { method: 'POST', body: JSON.stringify(event) }, 15_000);
    const payload = await response.json().catch(() => null) as { data?: CloudGameplayCompletion } | null;
    if (response.ok) return payload?.data ?? null;
    if (response.status >= 500) savePendingGameplay(playerId, event);
    return null;
  } catch {
    savePendingGameplay(playerId, event);
    return null;
  }
}

export async function spendCloudCoins(operation: 'hint_single' | 'hint_pack' | 'heart_refill'): Promise<{ balance: number; amount: number; quantity: number }> {
  const credential = await getCredential();
  if (!credential) throw new Error('Sign in before spending account coins.');
  const idempotencyKey = randomUuid();
  const response = await request('/api/v1/wallet/spend', credential, { method: 'POST', body: JSON.stringify({ operation, idempotencyKey }) }, 10_000);
  const payload = await response.json().catch(() => null) as { data?: { balance: number; amount: number; quantity: number }; error?: { message?: string } } | null;
  if (!response.ok || !payload?.data) throw new Error(payload?.error?.message || 'Coins could not be spent. Check your connection and try again.');
  return payload.data;
}

export function cloudApiConfigured(): boolean {
  return Boolean(apiBase);
}

export async function getCloudIdentityInfo(): Promise<CloudIdentityInfo> {
  const credential = await getCredential();
  if (!credential) throw new Error('Sign in to view your account.');
  const response = await request('/api/v1/player/identity', credential, {}, 8_000);
  const payload = await response.json().catch(() => null) as { data?: CloudIdentityInfo; error?: { message?: string } } | null;
  if (!response.ok || !payload?.data) throw new Error(payload?.error?.message || 'Linked sign-in methods could not be loaded.');
  return payload.data;
}

export async function getCloudAuthStatus(): Promise<CloudAuthStatus> {
  if (!apiBase) return { emailOtpConfigured: false };
  try {
    const response = await fetch(`${apiBase}/api/v1/player/auth/status`, { signal: AbortSignal.timeout(8_000) });
    const payload = await response.json().catch(() => null) as { data?: CloudAuthStatus } | null;
    if (!response.ok || !payload?.data) return { emailOtpConfigured: false };
    return payload.data;
  } catch {
    return { emailOtpConfigured: false };
  }
}

export async function requestCloudEmailOtp(email: string, action: 'sign-in' | 'link'): Promise<void> {
  if (!apiBase) throw new Error('Email sign-in is not configured.');
  const path = action === 'link' ? '/api/v1/player/auth/email/link/request' : '/api/v1/player/auth/email/request';
  const credential = action === 'link' ? await getCredential() : '';
  if (action === 'link' && !credential) throw new Error('Sign in before linking an email.');
  const response = action === 'link'
    ? await request(path, credential, { method: 'POST', body: JSON.stringify({ email }) }, 12_000)
    : await fetch(`${apiBase}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }), signal: AbortSignal.timeout(12_000) });
  const payload = await response.json().catch(() => null) as { error?: { message?: string } } | null;
  if (!response.ok) throw new Error(payload?.error?.message || 'Email code could not be sent. Please try again.');
}

export async function verifyCloudEmailOtp(email: string, code: string, action: 'sign-in' | 'link'): Promise<CloudIdentityInfo | CloudIdentitySession> {
  if (!apiBase) throw new Error('Email sign-in is not configured.');
  const platform = Capacitor.getPlatform() === 'android' ? 'android' : Capacitor.isNativePlatform() ? 'unknown' : 'web';
  const path = action === 'link' ? '/api/v1/player/auth/email/link/verify' : '/api/v1/player/auth/email/verify';
  let deviceId = '';
  if (action === 'sign-in') {
    deviceId = localStorage.getItem(deviceIdKey) || randomUuid();
    localStorage.setItem(deviceIdKey, deviceId);
  }
  const body = action === 'link' ? { email, code } : { email, code, platform, deviceId };
  const credential = action === 'link' ? await getCredential() : '';
  if (action === 'link' && !credential) throw new Error('Sign in before linking an email.');
  const response = action === 'link'
    ? await request(path, credential, { method: 'POST', body: JSON.stringify(body) }, 12_000)
    : await fetch(`${apiBase}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12_000) });
  const payload = await response.json().catch(() => null) as { data?: CloudIdentityInfo | CloudIdentitySession; error?: { message?: string } } | null;
  if (!response.ok || !payload?.data) throw new Error(payload?.error?.message || 'Email code could not be verified.');
  if (action === 'sign-in') {
    const session = payload.data as CloudIdentitySession;
    if (!session.credential || !session.cloud) throw new Error('Email account could not be opened.');
    await saveCredential(session.credential);
    activeCloudPlayerId = session.playerId;
    return session;
  }
  return payload.data as CloudIdentityInfo;
}

export async function purchaseCloudCosmetic(cosmeticId: string): Promise<CloudCosmeticPurchase> {
  if (!apiBase) throw Object.assign(new Error('Cloud shop is not configured.'), { code: 'CLOUD_UNCONFIGURED' });
  const credential = await getCredential();
  if (!credential) throw new Error('Sign in before buying a cosmetic.');
  const accountResponse = await request('/api/v1/player/me', credential, {}, 8_000);
  const accountPayload = await accountResponse.json().catch(() => null) as { data?: { player?: { publicId?: string } } } | null;
  const playerId = accountResponse.ok ? accountPayload?.data?.player?.publicId : undefined;
  if (!playerId) throw new Error('Your signed-in player account could not be loaded.');
  const key = `arrows_cosmetic_purchase_v1:${playerId}:${cosmeticId}`;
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

/** Serialize snapshots so a slow earlier request cannot race a newer save. */
export function initializeCloudPlayer(progress: SavedProgress): Promise<CloudSyncResult | null> {
  if (!apiBase || !progress.cloudSync) return Promise.resolve(null);
  latestCloudProgress = progress;
  const sessionVersion = cloudSessionVersion;
  const task = cloudSyncQueue.then(() => initializeCloudPlayerOnce(progress, sessionVersion));
  cloudSyncQueue = task.then(() => undefined, () => undefined);
  return task;
}

/** Restores the signed-in player, submits a one-time reviewable legacy claim, then syncs progress. */
async function initializeCloudPlayerOnce(progress: SavedProgress, sessionVersion: number): Promise<CloudSyncResult | null> {
  if (!apiBase || !progress.cloudSync) return null;
  if (sessionVersion !== cloudSessionVersion) return null;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    scheduleCloudRetry(progress, sessionVersion);
    return null;
  }
  try {
    const credential = await getCredential(sessionVersion);
    if (!credential || sessionVersion !== cloudSessionVersion) return null;
    void refreshCloudReferenceData();
    const accountResponse = await request('/api/v1/player/me', credential, {}, 8_000);
    if (!accountResponse.ok) { scheduleCloudRetry(progress, sessionVersion); return null; }
    const accountPayload = await accountResponse.json() as { data?: { player?: { publicId?: string } } };
    const playerId = accountPayload.data?.player?.publicId;
    if (!playerId || sessionVersion !== cloudSessionVersion) return null;
    activeCloudPlayerId = playerId;
    const migrationMarkerKey = `${migrationMarkerPrefix}${playerId}`;
    const pendingSyncKey = `${pendingSyncPrefix}${playerId}`;

    if (!localStorage.getItem(migrationMarkerKey)) {
      const migrationResponse = await request('/api/v1/player/migrate', credential, { method: 'POST', body: JSON.stringify(createLegacyClaim(progress)) });
      if (sessionVersion !== cloudSessionVersion) return null;
      if (migrationResponse.status === 409) {
        const error = await migrationResponse.json().catch(() => null) as { error?: { code?: string } } | null;
        if (sessionVersion !== cloudSessionVersion) return null;
        if (error?.error?.code !== 'MIGRATION_ALREADY_CLAIMED') return null;
      } else if (!migrationResponse.ok) { scheduleCloudRetry(progress, sessionVersion); return null; }
      else {
      const migrationResult = await migrationResponse.json() as { data?: { migrated?: boolean } };
        if (sessionVersion !== cloudSessionVersion) return null;
        if (!migrationResult.data?.migrated) { scheduleCloudRetry(progress, sessionVersion); return null; }
      }
      localStorage.setItem(migrationMarkerKey, 'acknowledged-v1');
    }

    const pendingEventsKey = pendingGameplayKey(playerId);
    let pendingGameplay: CloudGameplayCompletionInput[] = [];
    try { pendingGameplay = JSON.parse(localStorage.getItem(pendingEventsKey) || '[]') as CloudGameplayCompletionInput[]; } catch { pendingGameplay = []; }
    const remainingGameplay: CloudGameplayCompletionInput[] = [];
    for (const event of pendingGameplay) {
      if (sessionVersion !== cloudSessionVersion) return null;
      try {
        const path = event.mode === 'custom' ? '/api/v1/gameplay/custom-complete' : '/api/v1/gameplay/complete';
        const completionResponse = await request(path, credential, { method: 'POST', body: JSON.stringify(event) }, 15_000);
        if (completionResponse.status >= 500) remainingGameplay.push(event);
        // A successful response is confirmed; a 4xx is a permanent evidence rejection.
      } catch { remainingGameplay.push(event); }
    }
    if (remainingGameplay.length) localStorage.setItem(pendingEventsKey, JSON.stringify(remainingGameplay));
    else localStorage.removeItem(pendingEventsKey);

    const snapshot = makeProgressSnapshot(progress);
    let queued: PendingSync | null = null;
    try { queued = JSON.parse(localStorage.getItem(pendingSyncKey) || 'null') as PendingSync | null; } catch { queued = null; }
    if (!queued || JSON.stringify(queued.progress) !== JSON.stringify(snapshot)) {
      queued = { eventId: randomUuid(), progress: snapshot };
      localStorage.setItem(pendingSyncKey, JSON.stringify(queued));
    }
    const syncResponse = await request('/api/v1/player/sync', credential, { method: 'POST', body: JSON.stringify(queued) });
    if (sessionVersion !== cloudSessionVersion) return null;
    if (!syncResponse.ok) { scheduleCloudRetry(progress, sessionVersion); return null; }
    const syncResult = await syncResponse.json() as { data?: CloudSyncResult };
    if (sessionVersion !== cloudSessionVersion) return null;
    const savedQueue = localStorage.getItem(pendingSyncKey);
    if (savedQueue === JSON.stringify(queued)) localStorage.removeItem(pendingSyncKey);
    clearCloudRetry();
    void flushPendingAnalytics(playerId, credential, sessionVersion);
    return syncResult.data ? { ...syncResult.data, playerId } : null;
  } catch {
    // Keep the last local snapshot queued; sync retries on the next save, resume, or network recovery.
    scheduleCloudRetry(progress, sessionVersion);
    return null;
  }
}

export async function deleteCloudAccount(): Promise<void> {
  const credential = await getCredential();
  if (!credential) throw new Error('Sign in before deleting your account.');
  const response = await request('/api/v1/player/me/delete', credential, { method: 'POST', body: JSON.stringify({ confirm: true }) }, 12_000);
  if (!response.ok) throw new Error('Cloud account could not be deleted.');
  activeCloudPlayerId = null;
  cloudSessionVersion += 1;
  if (Capacitor.isNativePlatform()) await SecureCredential.remove({ key: credentialKey }).catch(() => {});
  try { localStorage.removeItem(credentialKey); } catch { /* The remote account is already deleted. */ }
}
