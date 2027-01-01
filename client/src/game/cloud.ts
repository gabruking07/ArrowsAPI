import { Capacitor, registerPlugin } from '@capacitor/core';
import type { Arrow, SavedProgress } from './types';
import { storageRepository as localStorage } from './storage.mjs';
import { jitteredRetryDelay } from './syncRetry.mjs';
import { requestPlayGamesProof, usesPlayGamesSignIn } from './playGamesPilot';

type SecureCredentialPlugin = {
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
  remove(options: { key: string }): Promise<void>;
};

const SecureCredential = registerPlugin<SecureCredentialPlugin>('SecureCredential');
const apiBase = (import.meta.env.VITE_ARROWS_API_URL as string | undefined)?.trim().replace(/\/$/, '') || '';
const credentialKey = 'arrows_cloud_credential_v1';
const browserSessionKey = 'arrows_browser_session_v1';
const activePlayerKey = 'arrows_active_player_id_v1';
const removeAdsCachePrefix = 'arrows_verified_remove_ads_v1:';
const deviceIdKey = 'arrows_device_id_v1';
const playGamesPlayerKey = 'arrows_play_games_player_v1';
const playGamesSignedOutKey = 'arrows_play_games_signed_out_v1';
const migrationMarkerPrefix = 'arrows_cloud_migration_v1:';
const pendingSyncPrefix = 'arrows_pending_sync_event_v1:';
const pendingGameplayPrefix = 'arrows_pending_gameplay_v1:';
const pendingAnalyticsPrefix = 'arrows_pending_analytics_v1:';
const analyticsConsentPrefix = 'arrows_analytics_consent_v1:';
const pendingAnalyticsConsentPrefix = 'arrows_pending_analytics_consent_v1:';
const pendingAdRewardPrefix = 'arrows_pending_ad_reward_v1:';
const referenceCacheKey = 'arrows_cloud_reference_cache_v1';
type PendingSync = { eventId: string; progress: unknown };
export type CloudGameplayCompletionInput = {
  eventId: string;
  mode: 'campaign' | 'daily' | 'challenge';
  levelNumber?: number;
  dailyDateKey?: string;
  challengeMode?: 'LIMITED_MOVES' | 'NO_HINTS' | 'TIMER';
  generatorVersion?: 'arrows-v1';
  puzzleSeed?: string;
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
export type CloudGameplayCompletion = { verified: true; balance: number; revision: number; duplicate: boolean; reward: number; puzzleKey: string };
export type CloudAdRewardSession = { sessionId: string; customData: string; userId: string; amount: number; adUnitId: string; expiresAt: string };
export type CloudAdRewardStatus = { status: 'pending' | 'credited' | 'expired'; amount: number; balance: number; revision?: number; expiresAt: string; creditedAt: string | null };
export type CloudPendingAdReward = { sessionId: string; status: 'pending' | 'credited' | 'expired'; expiresAt: string };
let cloudRetryDelayMs = 1_000;
let cloudRetryTimer: number | null = null;
let referenceRefreshInFlight = false;
let cloudSessionVersion = 0;
let cloudSyncQueue: Promise<void> = Promise.resolve();
let latestCloudProgress: SavedProgress | null = null;
let activeCloudPlayerId: string | null = null;

function removeAdsCacheKey(playerId = activeCloudPlayerId || localStorage.getItem(activePlayerKey) || '') {
  return playerId ? `${removeAdsCachePrefix}${encodeURIComponent(playerId)}` : '';
}

function scheduleCloudRetry(progress: SavedProgress, sessionVersion = cloudSessionVersion) {
  if (sessionVersion !== cloudSessionVersion || !apiBase || !progress.cloudSync || typeof window === 'undefined' || cloudRetryTimer !== null) return;
  const delay = cloudRetryDelayMs;
  const retryDelay = jitteredRetryDelay(delay);
  cloudRetryDelayMs = Math.min(300_000, cloudRetryDelayMs * 2);
  cloudRetryTimer = window.setTimeout(() => {
    cloudRetryTimer = null;
    if (sessionVersion === cloudSessionVersion) void initializeCloudPlayer(latestCloudProgress ?? progress);
  }, retryDelay);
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
  if (localStorage.getItem(browserSessionKey) === 'active') return 'browser-session';
  const saved = localStorage.getItem(credentialKey);
  if (saved && /^[A-Za-z0-9_-]{43,64}$/.test(saved)) return saved;
  return '';
}

export async function cacheVerifiedRemoveAds(): Promise<void> {
  const key = removeAdsCacheKey();
  if (!key) return;
  const value = `verified:${Date.now()}`;
  if (Capacitor.isNativePlatform()) {
    await SecureCredential.set({ key, value });
    return;
  }
  localStorage.setItem(key, value);
}

export async function hasCachedVerifiedRemoveAds(): Promise<boolean> {
  try {
    if (!Capacitor.isNativePlatform()) return false;
    const key = removeAdsCacheKey();
    if (!key) return false;
    const value = Capacitor.isNativePlatform()
      ? await SecureCredential.get({ key }).then((result) => result.value)
      : localStorage.getItem(key);
    const timestamp = value?.match(/^verified:(\d+)$/)?.[1];
    const age = timestamp ? Date.now() - Number(timestamp) : Number.POSITIVE_INFINITY;
    return Boolean(timestamp && age >= 0 && age <= 24 * 60 * 60_000);
  } catch { return false; }
}

async function request(path: string, credential: string, init: RequestInit = {}, timeoutMs = 8_000): Promise<Response> {
  if (!apiBase) throw new Error('Arrows cloud API is not configured.');
  const browserSession = !Capacitor.isNativePlatform() && credential === 'browser-session';
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json');
  if (!Capacitor.isNativePlatform()) headers.set('x-arrows-client', 'web');
  if (browserSession) headers.delete('authorization');
  else if (credential) headers.set('authorization', `Bearer ${credential}`);
  return fetch(`${apiBase}${path}`, {
    ...init,
    headers,
    credentials: browserSession ? 'include' : init.credentials,
    signal: AbortSignal.timeout(timeoutMs),
  });
}

export type PurchaseVerification = { verified: boolean; duplicate: boolean; coinsGranted: number; entitlement: string | null; balance: number; revision?: number };
export type CloudDailyReward = { claimed: boolean; duplicate: boolean; amount: number; streakDay: number; streakCount: number; dayKey: string; balance: number; revision?: number };
export type CloudCosmeticPurchase = { purchased: boolean; balance: number; revision?: number };
export type CloudAchievement = { achievementId: string; unlocked: boolean; progress: { current: number; target: number }; rewardCoins: number; claimStatus: string; claimable: boolean };
export type CloudGiveaway = { giveawayId: string; title: string; rewardType: 'coins' | 'cosmetic'; rewardAmount: number; cosmeticId: string; startsAt: string; endsAt: string; maxWinners: number; maxEntries: number; entryCount: number; minimumVerifiedLevel: number; status?: string };
export type CloudGiveawayEntry = { giveaway: CloudGiveaway | null; joinedAt: string; selected: boolean; claimedAt: string | null; canClaim: boolean };
export type CloudReferenceData = { configuration: Record<string, unknown>; configurationVersion: number; cosmetics: Array<Record<string, unknown>>; cachedAt: string };
export type CloudSyncResult = {
  playerId?: string;
  displayName?: string;
  progress: { unlockedLevel: number; completedLevels: number; totalCleared: number; hints: number; loginStreakCount: number; lastLoginClaimDate: string | null; perfectClears: number; bestStreakAllTime: number; challengesCompleted: number; starsByLevel: Record<number, number>; bestMovesByLevel: Record<number, number>; dailyCompletedDates: string[]; unlockedCosmetics?: string[]; customLevels: SavedProgress['customLevels']; settings: Partial<SavedProgress>; clientUpdatedAt?: string } | null;
  inventory: Array<{ cosmeticId: string; status: 'verified' | 'legacy_pending_review' }>;
  entitlements: Array<{ entitlement: string }>;
  wallet: { balance: number; debtBalance?: number; revision?: number; authority: 'server' };
  verifiedProgress?: { campaignUnlockedLevel: number; verifiedCampaignClears: number; authority: 'server' };
};
export type CloudIdentityInfo = { providers: string[]; email: string | null };
export type CloudIdentitySession = CloudIdentityInfo & { credential: string; playerId: string; cloud: CloudSyncResult };
export type CloudAuthStatus = { emailOtpConfigured: boolean; playGamesConfigured: boolean; available: boolean };
export type CloudEmailAction = 'sign-in' | 'link' | 'recover';

/** Signs out this device while preserving retry queues under their original player IDs. */
export async function logoutCloudPlayer(): Promise<void> {
  if (usesPlayGamesSignIn()) localStorage.setItem(playGamesSignedOutKey, 'true');
  const playerId = activeCloudPlayerId || localStorage.getItem(activePlayerKey) || '';
  const credential = await getCredential().catch(() => '');
  if (credential && apiBase && (typeof navigator === 'undefined' || navigator.onLine)) {
    await request('/api/v1/player/logout', credential, { method: 'POST', body: '{}' }, 2_500).catch(() => null);
  }
  activeCloudPlayerId = null;
  localStorage.removeItem(activePlayerKey);
  localStorage.removeItem(browserSessionKey);
  cloudSessionVersion += 1;
  latestCloudProgress = null;
  clearCloudRetry();
  let nativeCleanup: Promise<void> = Promise.resolve();
  try {
    const keysToRemove = [credentialKey, browserSessionKey, activePlayerKey];
    if (playerId) {
      const cosmeticPrefix = `arrows_cosmetic_purchase_v1:${playerId}:`;
      for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (key?.startsWith(cosmeticPrefix)) keysToRemove.push(key);
      }
      const adsKey = removeAdsCacheKey(playerId);
      if (adsKey) keysToRemove.push(adsKey);
    }
    keysToRemove.forEach((key) => localStorage.removeItem(key));
  } catch { /* Secure storage is authoritative on native devices. */ }

  if (Capacitor.isNativePlatform()) {
    nativeCleanup = Promise.all([
      SecureCredential.remove({ key: credentialKey }).catch(() => {}),
      ...(playerId && removeAdsCacheKey(playerId) ? [SecureCredential.remove({ key: removeAdsCacheKey(playerId) }).catch(() => {})] : []),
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

async function exchangeBrowserCredential(credential: string): Promise<boolean> {
  if (Capacitor.isNativePlatform() || !apiBase) return false;
  const response = await fetch(`${apiBase}/api/v1/player/auth/browser-session`, {
    method: 'POST', credentials: 'include', signal: AbortSignal.timeout(8_000),
    headers: { authorization: `Bearer ${credential}`, 'x-arrows-client': 'web', 'content-type': 'application/json' }, body: '{}',
  });
  if (!response.ok) return false;
  localStorage.setItem(browserSessionKey, 'active');
  localStorage.removeItem(credentialKey);
  return true;
}

function pendingAnalyticsKey(playerId: string) {
  return `${pendingAnalyticsPrefix}${encodeURIComponent(playerId)}`;
}

type PendingAnalyticsEvent = { eventId: string; schemaVersion: 1; eventType: string; occurredAt: string; properties: Record<string, string | number | boolean> };
function loadPendingAnalytics(playerId: string): PendingAnalyticsEvent[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(pendingAnalyticsKey(playerId)) || '[]') as PendingAnalyticsEvent[];
    return Array.isArray(parsed) ? parsed.filter((event) => event && typeof event.eventId === 'string' && typeof event.eventType === 'string').slice(-200) : [];
  } catch { return []; }
}

async function flushPendingAnalytics(playerId: string, credential: string, sessionVersion = cloudSessionVersion) {
  if (playerId !== activeCloudPlayerId || sessionVersion !== cloudSessionVersion || !apiBase || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
  const consentKey = `${analyticsConsentPrefix}${encodeURIComponent(playerId)}`;
  const pendingConsentKey = `${pendingAnalyticsConsentPrefix}${encodeURIComponent(playerId)}`;
  const pendingConsent = localStorage.getItem(pendingConsentKey);
  if (pendingConsent) {
    try {
      const consentResponse = await request('/api/v1/analytics/consent', credential, { method: 'POST', body: JSON.stringify({ consent: pendingConsent === 'true' }) }, 8_000);
      if (!consentResponse.ok || sessionVersion !== cloudSessionVersion) return;
      localStorage.setItem(consentKey, pendingConsent);
      localStorage.removeItem(pendingConsentKey);
    } catch { return; }
  }
  if (localStorage.getItem(consentKey) !== 'true') return;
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
  if (!playerId || playerId !== activeCloudPlayerId || eventType !== 'gameplay.completion_submitted' || localStorage.getItem(`${analyticsConsentPrefix}${encodeURIComponent(playerId)}`) !== 'true') return;
  const mode = properties.mode;
  if (!['campaign', 'daily', 'challenge', 'custom'].includes(String(mode))) return;
  const event: PendingAnalyticsEvent = { eventId: randomUuid(), schemaVersion: 1, eventType, occurredAt: new Date().toISOString(), properties: { mode: String(mode) } };
  const pending = loadPendingAnalytics(playerId);
  pending.push(event);
  localStorage.setItem(pendingAnalyticsKey(playerId), JSON.stringify(pending.slice(-200)));
  const credential = await getCredential().catch(() => '');
  if (credential) await flushPendingAnalytics(playerId, credential);
}

export async function getCloudAnalyticsConsent(playerId: string): Promise<boolean> {
  if (!apiBase || playerId !== activeCloudPlayerId) return false;
  const key = `${analyticsConsentPrefix}${encodeURIComponent(playerId)}`;
  const credential = await getCredential().catch(() => '');
  if (!credential) return false;
  try {
    const response = await request('/api/v1/analytics/consent', credential, {}, 8_000);
    const payload = await response.json().catch(() => null) as { data?: { consent?: boolean } } | null;
    if (!response.ok || playerId !== activeCloudPlayerId) return localStorage.getItem(key) === 'true';
    const consent = payload?.data?.consent === true;
    localStorage.setItem(key, String(consent));
    return consent;
  } catch { return localStorage.getItem(key) === 'true'; }
}

export async function setCloudAnalyticsConsent(playerId: string, consent: boolean): Promise<boolean> {
  if (!apiBase || playerId !== activeCloudPlayerId) return false;
  const suffix = encodeURIComponent(playerId);
  const key = `${analyticsConsentPrefix}${suffix}`;
  const pendingKey = `${pendingAnalyticsConsentPrefix}${suffix}`;
  if (!consent) {
    localStorage.setItem(key, 'false');
    localStorage.removeItem(pendingAnalyticsKey(playerId));
    localStorage.setItem(pendingKey, 'false');
  }
  const credential = await getCredential().catch(() => '');
  if (!credential) return !consent;
  try {
    const response = await request('/api/v1/analytics/consent', credential, { method: 'POST', body: JSON.stringify({ consent }) }, 8_000);
    if (!response.ok || playerId !== activeCloudPlayerId) return !consent;
    localStorage.setItem(key, String(consent));
    localStorage.removeItem(pendingKey);
    if (consent) void flushPendingAnalytics(playerId, credential);
    return true;
  } catch {
    return !consent;
  }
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

export async function getCloudPurchaseAvailability(): Promise<boolean> {
  try {
    const response = await request('/api/v1/billing/status', '', { cache: 'no-store' }, 5_000);
    if (!response.ok) return false;
    const payload = await response.json() as { data?: { purchasesEnabled?: unknown } } | null;
    return payload?.data?.purchasesEnabled === true;
  } catch {
    return false;
  }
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
  const playerId = activeCloudPlayerId;
  if (playerId) {
    const key = `${pendingAdRewardPrefix}${encodeURIComponent(playerId)}`;
    let pending: string[] = [];
    try { pending = JSON.parse(localStorage.getItem(key) || '[]') as string[]; } catch { pending = []; }
    if (!pending.includes(payload.data.sessionId)) localStorage.setItem(key, JSON.stringify([...pending, payload.data.sessionId].slice(-20)));
  }
  return payload.data;
}

export async function listCloudPendingAdRewards(): Promise<CloudPendingAdReward[]> {
  const credential = await getCredential();
  if (!credential) return [];
  const response = await request('/api/v1/ad-rewards/sessions/pending', credential, {}, 8_000);
  const payload = await response.json().catch(() => null) as { data?: { sessions?: CloudPendingAdReward[] } } | null;
  if (!response.ok || !Array.isArray(payload?.data?.sessions)) return [];
  const playerId = activeCloudPlayerId;
  if (playerId) {
    const key = `${pendingAdRewardPrefix}${encodeURIComponent(playerId)}`;
    let stored: string[] = [];
    try { stored = JSON.parse(localStorage.getItem(key) || '[]') as string[]; } catch { stored = []; }
    const merged = [...new Set([...stored, ...payload.data.sessions.map((item) => item.sessionId)])].slice(-20);
    localStorage.setItem(key, JSON.stringify(merged));
  }
  return payload.data.sessions;
}

export async function getCloudAdRewardStatus(sessionId: string): Promise<CloudAdRewardStatus | null> {
  const credential = await getCredential();
  if (!credential) return null;
  const response = await request(`/api/v1/ad-rewards/session/${encodeURIComponent(sessionId)}`, credential, {}, 6_000);
  const payload = await response.json().catch(() => null) as { data?: CloudAdRewardStatus } | null;
  if (response.ok && payload?.data && payload.data.status !== 'pending' && activeCloudPlayerId) {
    const key = `${pendingAdRewardPrefix}${encodeURIComponent(activeCloudPlayerId)}`;
    let stored: string[] = [];
    try { stored = JSON.parse(localStorage.getItem(key) || '[]') as string[]; } catch { stored = []; }
    const pending = stored.filter((item) => item !== sessionId);
    if (pending.length) localStorage.setItem(key, JSON.stringify(pending)); else localStorage.removeItem(key);
  }
  return response.ok ? payload?.data ?? null : null;
}

export async function getCloudAchievements(): Promise<CloudAchievement[]> {
  const credential = await getCredential();
  if (!credential) return [];
  const response = await request('/api/v1/achievements/me', credential, {}, 8_000);
  const payload = await response.json().catch(() => null) as { data?: { items?: CloudAchievement[] } } | null;
  return response.ok && Array.isArray(payload?.data?.items) ? payload.data.items : [];
}

export async function claimCloudAchievement(achievementId: string): Promise<{ amount: number; balance: number; revision: number } | null> {
  const credential = await getCredential();
  if (!credential) return null;
  const response = await request(`/api/v1/achievements/${encodeURIComponent(achievementId)}/claim`, credential, { method: 'POST', body: '{}' }, 10_000);
  const payload = await response.json().catch(() => null) as { data?: { amount?: number; balance?: number; revision?: number } } | null;
  if (!response.ok || !payload?.data || !Number.isFinite(payload.data.balance) || !Number.isSafeInteger(payload.data.revision)) return null;
  return { amount: payload.data.amount ?? 0, balance: payload.data.balance!, revision: payload.data.revision! };
}

export async function getCloudGiveaways(): Promise<CloudGiveaway[]> {
  if (!apiBase) return [];
  try {
    const response = await fetch(`${apiBase}/api/v1/giveaways`, { signal: AbortSignal.timeout(8_000) });
    const payload = await response.json().catch(() => null) as { data?: { items?: CloudGiveaway[] } } | null;
    return response.ok && Array.isArray(payload?.data?.items) ? payload.data.items : [];
  } catch { return []; }
}

export async function getCloudGiveawayEntries(): Promise<CloudGiveawayEntry[]> {
  const credential = await getCredential().catch(() => '');
  if (!credential) return [];
  try {
    const response = await request('/api/v1/giveaways/me', credential, {}, 8_000);
    const payload = await response.json().catch(() => null) as { data?: { items?: CloudGiveawayEntry[] } } | null;
    return response.ok && Array.isArray(payload?.data?.items) ? payload.data.items : [];
  } catch { return []; }
}

export async function joinCloudGiveaway(giveawayId: string): Promise<boolean> {
  const credential = await getCredential().catch(() => '');
  if (!credential) return false;
  try {
    const response = await request(`/api/v1/giveaways/${encodeURIComponent(giveawayId)}/join`, credential, { method: 'POST', body: '{}' }, 8_000);
    return response.ok;
  } catch { return false; }
}

export async function claimCloudGiveaway(giveawayId: string): Promise<{ balance: number; revision: number } | null> {
  const credential = await getCredential().catch(() => '');
  if (!credential) return null;
  try {
    const response = await request(`/api/v1/giveaways/${encodeURIComponent(giveawayId)}/claim`, credential, { method: 'POST', body: '{}' }, 10_000);
    const payload = await response.json().catch(() => null) as { data?: { balance?: number; revision?: number } } | null;
    if (!response.ok || !Number.isFinite(payload?.data?.balance) || !Number.isSafeInteger(payload?.data?.revision)) return null;
    return { balance: payload!.data!.balance!, revision: payload!.data!.revision! };
  } catch { return null; }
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
  localStorage.setItem(key, JSON.stringify(pending.slice(-2_000)));
}

function updatePendingGameplay(playerId: string, confirmedIds: Set<string>) {
  if (!confirmedIds.size) return;
  const key = pendingGameplayKey(playerId);
  let current: CloudGameplayCompletionInput[] = [];
  try { current = JSON.parse(localStorage.getItem(key) || '[]') as CloudGameplayCompletionInput[]; } catch { current = []; }
  const remaining = current.filter((event) => !confirmedIds.has(event.eventId));
  if (remaining.length) localStorage.setItem(key, JSON.stringify(remaining));
  else localStorage.removeItem(key);
}

export async function submitCloudGameplayCompletion(playerId: string, event: CloudGameplayCompletionInput): Promise<CloudGameplayCompletion | null> {
  if (!apiBase || activeCloudPlayerId !== playerId) return null;
  const credential = await getCredential();
  if (!credential) return null;
  const queuedEvent: CloudGameplayCompletionInput = event.mode === 'custom' ? event : {
    ...event,
    generatorVersion: 'arrows-v1',
    puzzleSeed: event.mode === 'daily' ? `daily:${event.dailyDateKey}` : event.mode === 'challenge' ? `challenge:${event.challengeMode}:${event.levelNumber}` : `campaign:${event.levelNumber}`,
  };
  savePendingGameplay(playerId, queuedEvent);
  const sessionVersion = cloudSessionVersion;
  try {
    const path = queuedEvent.mode === 'custom' ? '/api/v1/gameplay/custom-complete' : '/api/v1/gameplay/complete';
    const response = await request(path, credential, { method: 'POST', body: JSON.stringify(queuedEvent) }, 15_000);
    const payload = await response.json().catch(() => null) as { data?: CloudGameplayCompletion } | null;
    if (sessionVersion !== cloudSessionVersion || activeCloudPlayerId !== playerId) return null;
    const result = payload?.data;
    if (response.ok && result?.verified === true && Number.isSafeInteger(result.balance) && Number.isSafeInteger(result.revision) && Number.isSafeInteger(result.reward) && typeof result.puzzleKey === 'string') {
      updatePendingGameplay(playerId, new Set([event.eventId]));
      return result;
    }
    if (!response.ok && response.status >= 400 && response.status < 500 && ![401, 403, 408, 429].includes(response.status)) {
      updatePendingGameplay(playerId, new Set([event.eventId]));
    } else if (latestCloudProgress) scheduleCloudRetry(latestCloudProgress, sessionVersion);
    return null;
  } catch {
    if (latestCloudProgress) scheduleCloudRetry(latestCloudProgress, sessionVersion);
    return null;
  }
}

export async function spendCloudCoins(operation: 'hint_single' | 'hint_pack' | 'heart_refill'): Promise<{ balance: number; revision: number; amount: number; quantity: number }> {
  const credential = await getCredential();
  if (!credential) throw new Error('Sign in before spending account coins.');
  const idempotencyKey = randomUuid();
  const response = await request('/api/v1/wallet/spend', credential, { method: 'POST', body: JSON.stringify({ operation, idempotencyKey }) }, 10_000);
  const payload = await response.json().catch(() => null) as { data?: { balance: number; revision: number; amount: number; quantity: number }; error?: { message?: string } } | null;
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

async function getEmailCloudAuthStatus(): Promise<CloudAuthStatus> {
  if (!apiBase) return { emailOtpConfigured: false, playGamesConfigured: false, available: false };
  try {
    const response = await fetch(`${apiBase}/api/v1/player/auth/status`, { signal: AbortSignal.timeout(8_000) });
    const payload = await response.json().catch(() => null) as { data?: { emailOtpConfigured?: boolean; playGamesConfigured?: boolean } } | null;
    if (!response.ok || !payload?.data) return { emailOtpConfigured: false, playGamesConfigured: false, available: false };
    return {
      emailOtpConfigured: payload.data.emailOtpConfigured === true,
      playGamesConfigured: payload.data.playGamesConfigured === true,
      available: true,
    };
  } catch {
    return { emailOtpConfigured: false, playGamesConfigured: false, available: false };
  }
}

export function getCloudAuthStatus(): Promise<CloudAuthStatus> {
  return getEmailCloudAuthStatus();
}

export function hasPlayGamesSession(): boolean {
  const playerId = localStorage.getItem(activePlayerKey);
  return Boolean(playerId && playerId === localStorage.getItem(playGamesPlayerKey));
}

export function canAutomaticallyRestorePlayGames(): boolean {
  return usesPlayGamesSignIn() && !localStorage.getItem(playGamesSignedOutKey);
}

function getDeviceId(): string {
  const deviceId = localStorage.getItem(deviceIdKey) || randomUuid();
  localStorage.setItem(deviceIdKey, deviceId);
  return deviceId;
}

async function requestPlayGames<T>(path: string, options: object, interactive: boolean, credential = ''): Promise<T> {
  if (!usesPlayGamesSignIn() || !apiBase) throw new Error('Play Games sign-in is unavailable.');
  const sessionVersion = cloudSessionVersion;
  const { code } = await requestPlayGamesProof(interactive);
  if (sessionVersion !== cloudSessionVersion) throw new Error('Your game session changed. Try again from your current profile.');
  const response = await request(`/api/v1/player/auth/play-games/${path}`, credential, {
    method: 'POST', body: JSON.stringify({ ...options, code }), redirect: 'error',
  }, 20_000);
  const result = await response.json().catch(() => null) as { data?: T; error?: { code?: string; message?: string } } | null;
  if (sessionVersion !== cloudSessionVersion) throw new Error('Your game session changed. Try again from your current profile.');
  if (!response.ok || !result?.data) {
    throw Object.assign(new Error(result?.error?.message || 'Play Games sign-in failed. Try again.'), { code: result?.error?.code });
  }
  return result.data;
}

async function activatePlayGamesSession(session: CloudIdentitySession, keepCurrentSave = false) {
  if (!session.credential || !session.playerId || !session.cloud || session.providers?.[0] !== 'play-games') throw new Error('Play Games could not open the game account.');
  cloudSessionVersion += 1;
  latestCloudProgress = null;
  clearCloudRetry();
  await saveCredential(session.credential);
  activeCloudPlayerId = session.playerId;
  localStorage.setItem(activePlayerKey, session.playerId);
  localStorage.setItem(playGamesPlayerKey, session.playerId);
  localStorage.removeItem(playGamesSignedOutKey);
  if (!keepCurrentSave) localStorage.setItem(`${migrationMarkerPrefix}${session.playerId}`, 'play-games-restore');
  return session;
}

let silentPlayGamesRestore: Promise<CloudIdentitySession> | null = null;
export async function signInCloudPlayGames(mode: 'restore' | 'create' | 'link', interactive = true): Promise<CloudIdentitySession> {
  if (interactive && silentPlayGamesRestore) {
    const restored = await silentPlayGamesRestore.catch(() => null);
    if (restored) return restored;
  }
  if (mode === 'link') {
    const credential = await getCredential();
    if (!credential) throw new Error('Your previous game session expired. Sign out and use Recover an existing save.');
    const session = await requestPlayGames<CloudIdentitySession>('link', { deviceId: getDeviceId() }, true, credential);
    return activatePlayGamesSession(session, true);
  }
  const restore = async () => activatePlayGamesSession(await requestPlayGames<CloudIdentitySession>('session', { deviceId: getDeviceId(), create: mode === 'create' }, interactive));
  if (interactive) return restore();
  silentPlayGamesRestore ??= restore().finally(() => { silentPlayGamesRestore = null; });
  return silentPlayGamesRestore;
}

export async function requestCloudEmailOtp(email: string, action: CloudEmailAction): Promise<void> {
  if (action === 'recover') {
    await requestPlayGames('recovery/request', { email }, true);
    return;
  }
  if (!apiBase) throw new Error('Email sign-in is not configured.');
  const path = action === 'link' ? '/api/v1/player/auth/email/link/request' : '/api/v1/player/auth/email/request';
  const credential = action === 'link' ? await getCredential() : '';
  if (action === 'link' && !credential) throw new Error('Sign in before linking an email.');
  const response = action === 'link'
    ? await request(path, credential, { method: 'POST', body: JSON.stringify({ email }) }, 12_000)
    : await fetch(`${apiBase}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(!Capacitor.isNativePlatform() ? { 'x-arrows-client': 'web' } : {}) }, credentials: Capacitor.isNativePlatform() ? 'same-origin' : 'include', body: JSON.stringify({ email }), signal: AbortSignal.timeout(12_000) });
  const payload = await response.json().catch(() => null) as { error?: { message?: string } } | null;
  if (!response.ok) throw new Error(payload?.error?.message || 'Email code could not be sent. Please try again.');
}

export async function verifyCloudEmailOtp(email: string, code: string, action: CloudEmailAction): Promise<CloudIdentityInfo | CloudIdentitySession> {
  if (action === 'recover') {
    const session = await requestPlayGames<CloudIdentitySession>('recovery/verify', { email, recoveryCode: code, deviceId: getDeviceId() }, true);
    return activatePlayGamesSession(session);
  }
  if (!apiBase) throw new Error('Email sign-in is not configured.');
  const platform = Capacitor.getPlatform() === 'android' ? 'android' : Capacitor.isNativePlatform() ? 'unknown' : 'web';
  const path = action === 'link' ? '/api/v1/player/auth/email/link/verify' : '/api/v1/player/auth/email/verify';
  const body = action === 'link' ? { email, code } : { email, code, platform, deviceId: getDeviceId() };
  const credential = action === 'link' ? await getCredential() : '';
  if (action === 'link' && !credential) throw new Error('Sign in before linking an email.');
  const response = action === 'link'
    ? await request(path, credential, { method: 'POST', body: JSON.stringify(body) }, 12_000)
    : await fetch(`${apiBase}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(!Capacitor.isNativePlatform() ? { 'x-arrows-client': 'web' } : {}) }, credentials: Capacitor.isNativePlatform() ? 'same-origin' : 'include', body: JSON.stringify(body), signal: AbortSignal.timeout(12_000) });
  const payload = await response.json().catch(() => null) as { data?: CloudIdentityInfo | CloudIdentitySession; error?: { message?: string } } | null;
  if (!response.ok || !payload?.data) throw new Error(payload?.error?.message || 'Email code could not be verified.');
  if (action === 'sign-in') {
    const session = payload.data as CloudIdentitySession;
    if (!session.credential || !session.cloud) throw new Error('Email account could not be opened.');
    if (Capacitor.isNativePlatform()) await saveCredential(session.credential);
    else if (await exchangeBrowserCredential(session.credential)) session.credential = 'browser-session';
    else throw new Error('Secure browser sign-in could not be established. Please try again.');
    activeCloudPlayerId = session.playerId;
    localStorage.setItem(activePlayerKey, session.playerId);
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
    let sessionCredential = credential;
    if (!Capacitor.isNativePlatform() && credential !== 'browser-session') {
      if (!await exchangeBrowserCredential(credential)) return null;
      sessionCredential = 'browser-session';
    }
    void refreshCloudReferenceData();
    const accountResponse = await request('/api/v1/player/me', sessionCredential, {}, 8_000);
    if (!accountResponse.ok) {
      if (accountResponse.status === 401 || accountResponse.status === 403) localStorage.removeItem(browserSessionKey);
      scheduleCloudRetry(progress, sessionVersion);
      return null;
    }
    const accountPayload = await accountResponse.json() as { data?: { player?: { publicId?: string } } };
    const playerId = accountPayload.data?.player?.publicId;
    if (!playerId || sessionVersion !== cloudSessionVersion) return null;
    activeCloudPlayerId = playerId;
    localStorage.setItem(activePlayerKey, playerId);
    const migrationMarkerKey = `${migrationMarkerPrefix}${playerId}`;
    const pendingSyncKey = `${pendingSyncPrefix}${playerId}`;

    if (!localStorage.getItem(migrationMarkerKey)) {
      const migrationResponse = await request('/api/v1/player/migrate', sessionCredential, { method: 'POST', body: JSON.stringify(createLegacyClaim(progress)) });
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
    const confirmedEventIds = new Set<string>();
    for (let offset = 0; offset < pendingGameplay.length; offset += 20) {
      if (sessionVersion !== cloudSessionVersion) return null;
      const chunk = pendingGameplay.slice(offset, offset + 20);
      const generated = chunk.filter((event) => event.mode !== 'custom');
      const custom = chunk.filter((event) => event.mode === 'custom');
      try {
        if (generated.length) {
          const response = await request('/api/v1/gameplay/complete/batch', sessionCredential, { method: 'POST', body: JSON.stringify({ events: generated }) }, 15_000);
          const payload = await response.json().catch(() => null) as { data?: { results?: Array<{ eventId: string; status: 'verified' | 'duplicate' | 'rejected' | 'retry' }> } } | null;
          if (!response.ok || !payload?.data?.results) {
            if (response.status >= 400 && response.status < 500 && ![401, 403, 408, 429].includes(response.status)) generated.forEach((event) => confirmedEventIds.add(event.eventId));
          } else for (const result of payload.data.results) if (result.status !== 'retry') confirmedEventIds.add(result.eventId);
        }
        for (const event of custom) {
          const response = await request('/api/v1/gameplay/custom-complete', sessionCredential, { method: 'POST', body: JSON.stringify(event) }, 15_000);
          if (response.ok || (response.status >= 400 && response.status < 500 && ![401, 403, 408, 429].includes(response.status))) confirmedEventIds.add(event.eventId);
        }
      } catch { /* Keep unanswered events for retry. */ }
    }
    updatePendingGameplay(playerId, confirmedEventIds);

    const snapshot = makeProgressSnapshot(progress);
    let queued: PendingSync | null = null;
    try { queued = JSON.parse(localStorage.getItem(pendingSyncKey) || 'null') as PendingSync | null; } catch { queued = null; }
    if (!queued || JSON.stringify(queued.progress) !== JSON.stringify(snapshot)) {
      queued = { eventId: randomUuid(), progress: snapshot };
      localStorage.setItem(pendingSyncKey, JSON.stringify(queued));
    }
    const syncResponse = await request('/api/v1/player/sync', sessionCredential, { method: 'POST', body: JSON.stringify(queued) });
    if (sessionVersion !== cloudSessionVersion) return null;
    if (!syncResponse.ok) { scheduleCloudRetry(progress, sessionVersion); return null; }
    const syncResult = await syncResponse.json() as { data?: CloudSyncResult };
    if (sessionVersion !== cloudSessionVersion) return null;
    const savedQueue = localStorage.getItem(pendingSyncKey);
    if (savedQueue === JSON.stringify(queued)) localStorage.removeItem(pendingSyncKey);
    const gameplayRetryPending = localStorage.getItem(pendingEventsKey) !== null;
    clearCloudRetry();
    if (gameplayRetryPending) scheduleCloudRetry(progress, sessionVersion);
    void flushPendingAnalytics(playerId, sessionCredential, sessionVersion);
    return syncResult.data ? { ...syncResult.data, playerId } : null;
  } catch {
    // Keep the last local snapshot queued; sync retries on the next save, resume, or network recovery.
    scheduleCloudRetry(progress, sessionVersion);
    return null;
  }
}

export async function deleteCloudAccount(): Promise<void> {
  const playerId = activeCloudPlayerId || localStorage.getItem(activePlayerKey) || '';
  const credential = await getCredential();
  if (!credential) throw new Error('Sign in before deleting your account.');
  const response = await request('/api/v1/player/me/delete', credential, { method: 'POST', body: JSON.stringify({ confirm: true }) }, 12_000);
  if (!response.ok) throw new Error('Cloud account could not be deleted.');
  if (usesPlayGamesSignIn()) localStorage.setItem(playGamesSignedOutKey, 'true');
  activeCloudPlayerId = null;
  cloudSessionVersion += 1;
  clearCloudRetry();
  const adsKey = removeAdsCacheKey(playerId);
  if (Capacitor.isNativePlatform()) await SecureCredential.remove({ key: credentialKey }).catch(() => {});
  if (Capacitor.isNativePlatform() && adsKey) await SecureCredential.remove({ key: adsKey }).catch(() => {});
  try {
    localStorage.removeItem(credentialKey);
    localStorage.removeItem(activePlayerKey);
    localStorage.removeItem(browserSessionKey);
    if (playerId) {
      [
        `${migrationMarkerPrefix}${playerId}`, `${pendingSyncPrefix}${playerId}`, pendingGameplayKey(playerId),
        pendingAnalyticsKey(playerId), `${analyticsConsentPrefix}${encodeURIComponent(playerId)}`,
        `${pendingAnalyticsConsentPrefix}${encodeURIComponent(playerId)}`, `${pendingAdRewardPrefix}${encodeURIComponent(playerId)}`,
      ].forEach((key) => localStorage.removeItem(key));
      if (adsKey) localStorage.removeItem(adsKey);
    }
  } catch { /* The remote account is already deleted. */ }
}
