import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  Clapperboard,
  Coins,
  Flame,
  Footprints,
  Heart,
  Lightbulb,
  Lock,
  Pause,
  Plus,
  RotateCcw,
  Timer,
} from 'lucide-react';
import { ArrowBoard } from './components/ArrowBoard';
import { GameModals, HintShopModal } from './components/GameModals';
import { PhoneShell } from './components/PhoneShell';
import { AboutSettingsScreen } from './components/AboutScreens';
import { getAboutBackPage, type AboutPage } from './game/aboutContent';
import { TutorialCoach } from './components/TutorialCoach';
import {
  AchievementsScreen,
  DailyChallengeScreen,
  GiveawaysScreen,
  HomeScreen,
  LanguageSettingsScreen,
  LevelsScreen,
  ProfileScreen,
  SettingsScreen,
  SplashScreen,
  StatisticsScreen,
  ThemeSettingsScreen,
} from './components/SubScreens';
import { admob } from './game/admob';
import { PLAY_STORE_URL } from './game/appSupport';
import { usesPlayGamesSignIn } from './game/playGamesPilot';
import {
  claimCloudDailyReward,
  cacheVerifiedRemoveAds,
  claimCloudAchievement,
  canAutomaticallyRestorePlayGames,
  cloudApiConfigured,
  deleteCloudAccount,
  createCloudAdRewardSession,
  getCloudAdRewardStatus,
  listCloudPendingAdRewards,
  getCloudAnalyticsConsent,
  getCloudAuthStatus,
  getCloudIdentityInfo,
  getCloudPurchaseAvailability,
  hasCachedVerifiedRemoveAds,
  hasPlayGamesSession,
  initializeCloudPlayer,
  logoutCloudPlayer,
  purchaseCloudCosmetic,
  requestCloudEmailOtp,
  signInCloudPlayGames,
  spendCloudCoins,
  submitCloudGameplayCompletion,
  submitCloudAnalyticsEvent,
  setCloudAnalyticsConsent,
  type CloudEmailAction,
  verifyCloudEmailOtp,
  type CloudIdentityInfo,
  type CloudIdentitySession,
  type CloudSyncResult,
} from './game/cloud';
import {
  ARROW_COLOR_COSMETICS,
  BOARD_STYLE_COSMETICS,
  BOARD_THEME_COSMETICS,
  DEFAULT_UNLOCKED_COSMETICS,
  getArrowColorCosmetic,
  getBoardThemeCosmetic,
} from './game/cosmetics';
import { getTranslations } from './game/i18n';
import { requestNativeFrameRate } from './game/frameRate';
import { openNativeShareSheet } from './game/nativeShare';
import {
  recordPerformanceMetric,
  recordReactRender,
  setPerformanceFrameTarget,
  startPerformanceMeasure,
} from './game/performanceDiagnostics';
import {
  DEFAULT_REMOVE_ADS_PRICE,
  getDefaultCoinPackPrices,
  GrantedCoinPackTx,
  purchases,
} from './game/purchases';
import {
  buildArrowOccupancyGrid,
  checkArrowStatus,
  decodeCustomLevelCode,
  filterStillBlockedArrowIds,
  findSmartHintArrow,
  generateCampaignLevel,
  getChallengeBudgets,
  getLoginStreakStatus,
  getTodayDateKey,
  isDailyChallengeDateAvailable,
  DAILY_CHALLENGE_START_DATE,
} from './game/puzzleGenerator';
import {
  generateCampaignLevelInBackground,
  generateDailyChallengeInBackground,
  prewarmCampaignLevelInBackground,
} from './game/campaignPrewarm';
import { sound } from './game/sound';
import { notificationService, notificationStorage } from './game/notifications';
import type { NotificationContext, NotificationDeviceStatus, NotificationPreferenceKey, NotificationPreferences, NotificationRoute } from './game/notifications/NotificationTypes';
import { storageRepository as localStorage } from './game/storage.mjs';
import {
  AppLanguage,
  AppTheme,
  Arrow,
  ArrowColorId,
  BlockedArrowAnim,
  BoardStyleId,
  BoardThemeId,
  CAMPAIGN_WIN_COINS,
  CHALLENGE_WIN_BONUS_COINS,
  ChallengeModeId,
  CustomLevelEntry,
  FlyingArrowAnim,
  FpsLimit,
  GameOverReason,
  HapticIntensity,
  INITIAL_HINTS,
  LevelUnlockAnimation,
  Particle,
  PlayOverlay,
  PuzzleLevel,
  SavedProgress,
  ScreenView,
  TOTAL_LEVELS,
  TutorialStep,
} from './game/types';

const ChallengeModesScreen = lazy(() =>
  import('./components/FeatureScreens').then((module) => ({
    default: module.ChallengeModesScreen,
  }))
);
const CoinStoreScreen = lazy(() =>
  import('./components/FeatureScreens').then((module) => ({
    default: module.CoinStoreScreen,
  }))
);
const CosmeticsShopScreen = lazy(() =>
  import('./components/FeatureScreens').then((module) => ({
    default: module.CosmeticsShopScreen,
  }))
);
const PuzzleEditorScreen = lazy(() =>
  import('./components/FeatureScreens').then((module) => ({
    default: module.PuzzleEditorScreen,
  }))
);

const STORAGE_KEY = 'arrows_puzzle_progress_v3';
const LEGACY_KEY_V2 = 'arrows_puzzle_progress_v2';
const GRANTED_COIN_TOKENS_KEY = 'arrows_granted_coin_tokens_v1';
const LEGACY_BACKUP_KEY = 'arrows_puzzle_legacy_backup_v1';
const CLOUD_IDENTITY_MARKER_KEY = 'arrows_cloud_identity_linked_v1';
const FPS_LIMIT_STORAGE_KEY = 'arrows_game_fps_limit_v1';
const GUEST_THEME_STORAGE_KEY = 'arrows_guest_theme_v1';
const GUEST_HAPTIC_STORAGE_KEY = 'arrows_guest_haptic_v1';
const MAX_HEARTS = 3;

function loadFpsLimit(): FpsLimit {
  try {
    const saved = localStorage.getItem(FPS_LIMIT_STORAGE_KEY);
    if (saved === '30' || saved === '60' || saved === '90' || saved === '120') {
      return Number(saved) as FpsLimit;
    }
  } catch {
    // Use the default if local storage is unavailable.
  }
  return 60;
}

function hasLinkedCloudIdentity(): boolean {
  try { return localStorage.getItem(CLOUD_IDENTITY_MARKER_KEY) === 'true'; }
  catch { return false; }
}

function preserveLegacyLocalStorage(): void {
  try {
    if (localStorage.getItem(LEGACY_BACKUP_KEY)) return;
    const snapshot: Record<string, string> = {};
    for (const key of [STORAGE_KEY, LEGACY_KEY_V2]) {
      const raw = localStorage.getItem(key);
      if (raw !== null) snapshot[key] = raw;
    }
    if (Object.keys(snapshot).length) localStorage.setItem(LEGACY_BACKUP_KEY, JSON.stringify(snapshot));
  } catch {
    // Storage can be full or unavailable; preserve the original keys in place.
  }
}

function clearLocalPlayerProgress(): void {
  try {
    // Preserve a reviewable copy before clearing the active account cache. The
    // backup is deliberately not loaded into a later account automatically.
    preserveLegacyLocalStorage();
    for (const key of [STORAGE_KEY, LEGACY_KEY_V2, GRANTED_COIN_TOKENS_KEY, CLOUD_IDENTITY_MARKER_KEY]) {
      localStorage.removeItem(key);
    }
  } catch { /* The in-memory signed-out state still starts clean. */ }
}

function loadGrantedCoinTokens(): Set<string> {
  try {
    const raw = localStorage.getItem(GRANTED_COIN_TOKENS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function saveGrantedCoinTokens(tokens: Set<string>) {
  try {
    localStorage.setItem(
      GRANTED_COIN_TOKENS_KEY,
      JSON.stringify(Array.from(tokens).slice(-120))
    );
  } catch {
    // Ignore storage errors
  }
}

const DEFAULT_PROGRESS: SavedProgress = {
  updatedAt: new Date().toISOString(),
  unlockedLevel: 1,
  starsByLevel: {},
  bestMovesByLevel: {},
  dailyCompletedDates: [],
  coins: 0,
  hints: INITIAL_HINTS,
  loginStreakCount: 0,
  lastLoginClaimDate: null,
  totalCleared: 0,
  perfectClears: 0,
  bestStreakAllTime: 0,
  challengesCompleted: 0,
  unlockedCosmetics: [...DEFAULT_UNLOCKED_COSMETICS],
  equippedArrowColor: 'classic_ink',
  equippedBoardStyle: 'classic_dots',
  equippedBoardTheme: 'pure_white',
  customLevels: [],
  playerName: 'Player',
  muted: false,
  musicEnabled: true,
  hapticIntensity: 'light',
  theme: 'light',
  language: 'English',
  cloudSync: false,
  tutorialSeen: false,
  adsRemoved: false,
};

function parseHapticIntensity(
  rawIntensity: unknown,
  legacyVibration: unknown
): HapticIntensity {
  if (
    rawIntensity === 'light' ||
    rawIntensity === 'strong' ||
    rawIntensity === 'off'
  ) {
    return rawIntensity;
  }
  if (typeof legacyVibration === 'boolean') {
    return legacyVibration ? 'light' : 'off';
  }
  return 'light';
}

function parseTheme(rawTheme: unknown): AppTheme {
  if (rawTheme === 'dark' || rawTheme === 'system' || rawTheme === 'light') {
    return rawTheme;
  }
  return 'light';
}

function loadGuestTheme(): AppTheme {
  try {
    return parseTheme(localStorage.getItem(GUEST_THEME_STORAGE_KEY));
  } catch {
    return 'light';
  }
}

function loadGuestHapticIntensity(): HapticIntensity {
  try {
    return parseHapticIntensity(localStorage.getItem(GUEST_HAPTIC_STORAGE_KEY), undefined);
  } catch {
    return 'light';
  }
}

function applyDocumentTheme(theme: AppTheme): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', isDark);
  document.documentElement.style.colorScheme =
    theme === 'system' ? 'light dark' : isDark ? 'dark' : 'light';
}

function loadProgress(): SavedProgress {
  if (!hasLinkedCloudIdentity()) {
    clearLocalPlayerProgress();
    return {
      ...DEFAULT_PROGRESS,
      playerName: '',
      theme: loadGuestTheme(),
      hapticIntensity: loadGuestHapticIntensity(),
      cloudSync: false,
    };
  }
  preserveLegacyLocalStorage();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedProgress> & {
        vibration?: unknown;
      };
      return {
        updatedAt:
          typeof parsed.updatedAt === 'string'
            ? parsed.updatedAt
            : new Date().toISOString(),
        unlockedLevel: Math.max(
          1,
          Math.min(TOTAL_LEVELS, parsed.unlockedLevel ?? 1)
        ),
        starsByLevel: parsed.starsByLevel ?? {},
        bestMovesByLevel: parsed.bestMovesByLevel ?? {},
        dailyCompletedDates: parsed.dailyCompletedDates ?? [],
        coins: parsed.coins ?? 0,
        hints:
          typeof parsed.hints === 'number' && Number.isFinite(parsed.hints)
            ? Math.max(0, Math.floor(parsed.hints))
            : INITIAL_HINTS,
        loginStreakCount:
          typeof parsed.loginStreakCount === 'number' &&
          Number.isFinite(parsed.loginStreakCount)
            ? Math.max(0, Math.floor(parsed.loginStreakCount))
            : 0,
        lastLoginClaimDate:
          typeof parsed.lastLoginClaimDate === 'string'
            ? parsed.lastLoginClaimDate
            : null,
        totalCleared: parsed.totalCleared ?? 0,
        perfectClears: parsed.perfectClears ?? 0,
        bestStreakAllTime: parsed.bestStreakAllTime ?? 0,
        challengesCompleted:
          typeof parsed.challengesCompleted === 'number'
            ? Math.max(0, Math.floor(parsed.challengesCompleted))
            : 0,
        unlockedCosmetics: Array.isArray(parsed.unlockedCosmetics)
          ? Array.from(
              new Set([
                ...DEFAULT_UNLOCKED_COSMETICS,
                ...parsed.unlockedCosmetics.filter(
                  (x): x is string => typeof x === 'string'
                ),
              ])
            )
          : [...DEFAULT_UNLOCKED_COSMETICS],
        equippedArrowColor: ARROW_COLOR_COSMETICS.some(
          (c) => c.id === parsed.equippedArrowColor
        )
          ? (parsed.equippedArrowColor as ArrowColorId)
          : 'classic_ink',
        equippedBoardStyle: BOARD_STYLE_COSMETICS.some(
          (s) => s.id === parsed.equippedBoardStyle
        )
          ? (parsed.equippedBoardStyle as BoardStyleId)
          : 'classic_dots',
        equippedBoardTheme: BOARD_THEME_COSMETICS.some(
          (th) => th.id === parsed.equippedBoardTheme
        )
          ? (parsed.equippedBoardTheme as BoardThemeId)
          : 'pure_white',
        customLevels: Array.isArray(parsed.customLevels)
          ? (parsed.customLevels as CustomLevelEntry[])
          : [],
        playerName: typeof parsed.playerName === 'string' ? parsed.playerName : 'Player',
        muted: parsed.muted ?? false,
        musicEnabled: parsed.musicEnabled ?? true,
        hapticIntensity: parseHapticIntensity(
          parsed.hapticIntensity,
          parsed.vibration
        ),
        theme: parseTheme(parsed.theme),
        language:
          parsed.language === 'Hindi' || parsed.language === 'Gujarati'
            ? parsed.language
            : 'English',
        cloudSync: hasLinkedCloudIdentity(),
        tutorialSeen: Boolean(parsed.tutorialSeen),
        adsRemoved: false,
      };
    }

    // Carry over settings/stats if upgrading from v2
    const legacyRaw = localStorage.getItem(LEGACY_KEY_V2);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Record<string, unknown>;
      return {
        ...DEFAULT_PROGRESS,
        updatedAt:
          typeof legacy.updatedAt === 'string'
            ? legacy.updatedAt
            : new Date().toISOString(),
        unlockedLevel:
          typeof legacy.unlockedLevel === 'number'
            ? Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(legacy.unlockedLevel)))
            : 1,
        starsByLevel:
          legacy.starsByLevel && typeof legacy.starsByLevel === 'object'
            ? (legacy.starsByLevel as Record<number, number>)
            : {},
        bestMovesByLevel:
          legacy.bestMovesByLevel && typeof legacy.bestMovesByLevel === 'object'
            ? (legacy.bestMovesByLevel as Record<number, number>)
            : {},
        dailyCompletedDates: Array.isArray(legacy.dailyCompletedDates)
          ? (legacy.dailyCompletedDates as string[])
          : [],
        coins: typeof legacy.coins === 'number' ? legacy.coins : 0,
        hints:
          typeof legacy.hints === 'number' && Number.isFinite(legacy.hints)
            ? Math.max(0, Math.floor(legacy.hints))
            : INITIAL_HINTS,
        loginStreakCount:
          typeof legacy.loginStreakCount === 'number'
            ? Math.max(0, Math.floor(legacy.loginStreakCount))
            : 0,
        lastLoginClaimDate:
          typeof legacy.lastLoginClaimDate === 'string'
            ? legacy.lastLoginClaimDate
            : null,
        totalCleared:
          typeof legacy.totalCleared === 'number' ? legacy.totalCleared : 0,
        perfectClears:
          typeof legacy.perfectClears === 'number' ? legacy.perfectClears : 0,
        bestStreakAllTime:
          typeof legacy.bestStreakAllTime === 'number'
            ? legacy.bestStreakAllTime
            : 0,
        challengesCompleted:
          typeof legacy.challengesCompleted === 'number'
            ? legacy.challengesCompleted
            : 0,
        unlockedCosmetics: Array.isArray(legacy.unlockedCosmetics)
          ? Array.from(
              new Set([
                ...DEFAULT_UNLOCKED_COSMETICS,
                ...legacy.unlockedCosmetics.filter(
                  (x): x is string => typeof x === 'string'
                ),
              ])
            )
          : [...DEFAULT_UNLOCKED_COSMETICS],
        equippedArrowColor: ARROW_COLOR_COSMETICS.some(
          (item) => item.id === legacy.equippedArrowColor
        )
          ? (legacy.equippedArrowColor as ArrowColorId)
          : 'classic_ink',
        equippedBoardStyle: BOARD_STYLE_COSMETICS.some(
          (item) => item.id === legacy.equippedBoardStyle
        )
          ? (legacy.equippedBoardStyle as BoardStyleId)
          : 'classic_dots',
        equippedBoardTheme: BOARD_THEME_COSMETICS.some(
          (item) => item.id === legacy.equippedBoardTheme
        )
          ? (legacy.equippedBoardTheme as BoardThemeId)
          : 'pure_white',
        customLevels: Array.isArray(legacy.customLevels)
          ? (legacy.customLevels as CustomLevelEntry[])
          : [],
        playerName:
          typeof legacy.playerName === 'string' && legacy.playerName
            ? legacy.playerName
            : 'Player',
        muted: Boolean(legacy.muted),
        musicEnabled:
          typeof legacy.musicEnabled === 'boolean' ? legacy.musicEnabled : true,
        hapticIntensity: parseHapticIntensity(
          legacy.hapticIntensity,
          legacy.vibration
        ),
        theme: parseTheme(legacy.theme),
        language:
          legacy.language === 'Hindi' || legacy.language === 'Gujarati'
            ? legacy.language
            : 'English',
        cloudSync: hasLinkedCloudIdentity(),
        tutorialSeen: Boolean(legacy.tutorialSeen),
        adsRemoved: false,
      };
    }
    return { ...DEFAULT_PROGRESS, cloudSync: true };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

function saveProgress(p: SavedProgress): void {
  try {
    const previousUpdatedAt = Date.parse(p.updatedAt ?? '');
    const updatedAt = new Date(
      Math.max(Date.now(), Number.isFinite(previousUpdatedAt) ? previousUpdatedAt + 1 : 0)
    ).toISOString();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...p, updatedAt })
    );
  } catch {
    // Ignore storage errors
  }
}

function mergeCloudProgress(
  local: SavedProgress,
  cloud: CloudSyncResult,
  preserveLocalHints = false
): SavedProgress {
  const remote = cloud.progress;
  const stars = { ...local.starsByLevel };
  for (const [level, count] of Object.entries(remote?.starsByLevel ?? {})) {
    stars[Number(level)] = Math.max(stars[Number(level)] ?? 0, count);
  }
  const bestMoves = { ...local.bestMovesByLevel };
  for (const [level, count] of Object.entries(remote?.bestMovesByLevel ?? {})) {
    bestMoves[Number(level)] = Math.min(bestMoves[Number(level)] ?? count, count);
  }
  const customLevels = new Map(
    [...local.customLevels, ...(remote?.customLevels ?? [])].map((item) => [item.id, item])
  );
  const verifiedCosmetics = cloud.inventory
    .filter((item) => item.status === 'verified')
    .map((item) => item.cosmeticId);
  const settings = remote?.settings ?? {};
  const localName = local.playerName.trim();
  const cloudName = typeof settings.playerName === 'string' && settings.playerName.trim()
    ? settings.playerName.trim()
    : typeof cloud.displayName === 'string' && cloud.displayName.trim()
      ? cloud.displayName.trim()
      : undefined;
  const keepCustomLocalName = localName.length > 0 && localName !== 'Player'
    && (!cloudName || cloudName === 'Player');
  return {
    ...local,
    updatedAt: remote?.clientUpdatedAt ?? local.updatedAt,
    unlockedLevel: Math.max(local.unlockedLevel, remote?.unlockedLevel ?? 1),
    starsByLevel: stars,
    bestMovesByLevel: bestMoves,
    dailyCompletedDates: [...new Set([...local.dailyCompletedDates, ...(remote?.dailyCompletedDates ?? [])])],
    hints: preserveLocalHints ? local.hints : (remote?.hints ?? local.hints),
    loginStreakCount: Math.max(local.loginStreakCount, remote?.loginStreakCount ?? 0),
    lastLoginClaimDate: [local.lastLoginClaimDate ?? '', remote?.lastLoginClaimDate ?? ''].sort().at(-1) || null,
    totalCleared: Math.max(local.totalCleared, remote?.totalCleared ?? 0),
    perfectClears: Math.max(local.perfectClears, remote?.perfectClears ?? 0),
    bestStreakAllTime: Math.max(local.bestStreakAllTime, remote?.bestStreakAllTime ?? 0),
    challengesCompleted: Math.max(local.challengesCompleted, remote?.challengesCompleted ?? 0),
    customLevels: [...customLevels.values()].slice(-24),
    unlockedCosmetics: [...new Set([...local.unlockedCosmetics, ...verifiedCosmetics])],
    coins: cloud.wallet.balance,
    adsRemoved: cloud.entitlements.some((item) => item.entitlement === 'remove_ads'),
    // A new cloud account reports the generic "Player" name until it has a
    // custom name. Do not let that placeholder overwrite an existing local one.
    playerName: keepCustomLocalName ? local.playerName : cloudName ?? local.playerName,
    muted: settings.muted ?? local.muted,
    musicEnabled: settings.musicEnabled ?? local.musicEnabled,
    hapticIntensity: settings.hapticIntensity ?? local.hapticIntensity,
    theme: settings.theme ?? local.theme,
    language: settings.language ?? local.language,
    tutorialSeen: settings.tutorialSeen ?? local.tutorialSeen,
    equippedArrowColor: settings.equippedArrowColor ?? local.equippedArrowColor,
    equippedBoardStyle: settings.equippedBoardStyle ?? local.equippedBoardStyle,
    equippedBoardTheme: settings.equippedBoardTheme ?? local.equippedBoardTheme,
  };
}

function createNotificationContext(progress: SavedProgress, unfinishedLevel: NotificationContext['unfinishedLevel']): NotificationContext {
  const todayKey = getTodayDateKey();
  const reward = getLoginStreakStatus(progress.loginStreakCount, progress.lastLoginClaimDate, todayKey);
  return {
    todayKey,
    dailyRewardAvailableToday: !reward.claimedToday && reward.todayReward > 0,
    lastLoginClaimDate: progress.lastLoginClaimDate,
    dailyCompletedDates: progress.dailyCompletedDates,
    dailyChallengeStartDate: DAILY_CHALLENGE_START_DATE,
    unfinishedLevel,
  };
}

export default function App() {
  recordReactRender('App');
  const [fpsLimit, setFpsLimit] = useState<FpsLimit>(loadFpsLimit);
  const [progress, setProgress] = useState<SavedProgress>(() => {
    const loaded = loadProgress();
    sound.setMuted(loaded.muted);
    sound.setMusicEnabled(loaded.musicEnabled);
    admob.setAdsRemoved(false);
    return loaded;
  });
  const [notificationPreferences, setNotificationPreferences] = useState<NotificationPreferences>(() => notificationStorage.getPreferences());
  const [notificationDeviceStatus, setNotificationDeviceStatus] = useState<NotificationDeviceStatus>(() => ({
    available: Capacitor.getPlatform() === 'android',
    permission: 'prompt',
    systemEnabled: false,
  }));
  const [loginRequired, setLoginRequired] = useState(() => !hasLinkedCloudIdentity());
  const [screen, setScreen] = useState<ScreenView>('SPLASH');
  const [cloudIdentityLinked, setCloudIdentityLinkedState] = useState(hasLinkedCloudIdentity);
  const [cloudPlayerId, setCloudPlayerId] = useState<string | null>(null);
  const [analyticsConsent, setAnalyticsConsent] = useState(false);
  const cloudWalletRevisionRef = useRef(-1);
  const cloudPlayerIdRef = useRef<string | null>(cloudPlayerId);
  cloudPlayerIdRef.current = cloudPlayerId;
  const applyCloudWalletBalance = useCallback((balance: number, revision?: number) => {
    if (!Number.isSafeInteger(revision) || revision! < cloudWalletRevisionRef.current) return;
    cloudWalletRevisionRef.current = revision!;
    setProgress((current) => current.coins === balance ? current : { ...current, coins: balance });
  }, []);
  useEffect(() => {
    let current = true;
    if (!cloudPlayerId) { setAnalyticsConsent(false); return () => { current = false; }; }
    void getCloudAnalyticsConsent(cloudPlayerId).then((consent) => { if (current) setAnalyticsConsent(consent); });
    return () => { current = false; };
  }, [cloudPlayerId]);
  useEffect(() => {
    let active = true;
    if (!cloudPlayerId) return () => { active = false; };
    const recover = async () => {
      for (let attempt = 0; attempt < 15 && active; attempt += 1) {
        const sessions = await listCloudPendingAdRewards();
        if (!active || !sessions.length) return;
        let stillPending = false;
        for (const item of sessions) {
          if (!active) return;
          const status = await getCloudAdRewardStatus(item.sessionId);
          if (status?.status === 'credited') applyCloudWalletBalance(status.balance, status.revision);
          else if (status?.status === 'pending') stillPending = true;
        }
        if (!stillPending) return;
        await new Promise((resolve) => window.setTimeout(resolve, 2_000));
      }
    };
    void recover();
    return () => { active = false; };
  }, [applyCloudWalletBalance, cloudPlayerId]);
  const storeCloudIdentityLinked = useCallback((linked: boolean) => {
    try {
      if (linked) localStorage.setItem(CLOUD_IDENTITY_MARKER_KEY, 'true');
      else localStorage.removeItem(CLOUD_IDENTITY_MARKER_KEY);
    } catch { /* The marker enables automatic sync; the API remains authoritative. */ }
    setCloudIdentityLinkedState(linked);
    setLoginRequired(!linked);
  }, []);
  const cloudProgressRef = useRef(progress);
  cloudProgressRef.current = progress;
  const cloudIdentityLinkedRef = useRef(cloudIdentityLinked);
  cloudIdentityLinkedRef.current = cloudIdentityLinked;
  const syncAndApplyCloudProgress = (snapshot: SavedProgress) => {
    if (!cloudIdentityLinkedRef.current) return;
    void initializeCloudPlayer({ ...snapshot, cloudSync: true }).then((remote) => {
      if (!remote) return;
      if (remote.wallet.revision !== undefined && remote.wallet.revision < cloudWalletRevisionRef.current) return;
      if (remote.wallet.revision !== undefined) cloudWalletRevisionRef.current = remote.wallet.revision;
      if (remote.playerId) setCloudPlayerId(remote.playerId);
      if (remote.entitlements.some((item) => item.entitlement === 'remove_ads')) void cacheVerifiedRemoveAds();
      setProgress((current) => {
        const merged = mergeCloudProgress(current, remote, current.hints !== snapshot.hints);
        // A sync started before a theme selection may finish afterward. Keep
        // the newer in-memory choice instead of flashing back to its snapshot.
        if (current.theme !== snapshot.theme) merged.theme = current.theme;
        if (current.hapticIntensity !== snapshot.hapticIntensity) {
          merged.hapticIntensity = current.hapticIntensity;
        }
        return JSON.stringify(merged) === JSON.stringify(current) ? current : merged;
      });
    });
  };
  const recordCloudGameplayCompletion = useCallback((completedLevel: PuzzleLevel, activeChallengeMode: ChallengeModeId, exitOrder: string[]) => {
    if (!cloudIdentityLinkedRef.current) return;
    const playerId = cloudPlayerIdRef.current;
    if (!playerId) return;
    if (completedLevel.isCustom) {
      const event = {
        eventId: crypto.randomUUID(), mode: 'custom' as const, customId: completedLevel.customId || 'shared',
        width: completedLevel.width, height: completedLevel.height, arrows: completedLevel.arrows, exitOrder,
      };
      void submitCloudAnalyticsEvent(playerId, 'gameplay.completion_submitted', { mode: 'custom' });
      void submitCloudGameplayCompletion(playerId, event).then((result) => {
        if (!result || cloudPlayerIdRef.current !== playerId || !cloudIdentityLinkedRef.current) return;
        applyCloudWalletBalance(result.balance, result.revision);
      });
      return;
    }
    const mode = completedLevel.isDaily ? 'daily' : activeChallengeMode !== 'NONE' ? 'challenge' : 'campaign';
    const event = {
      eventId: crypto.randomUUID(),
      mode,
      ...(mode === 'daily'
        ? { dailyDateKey: completedLevel.dailyDateKey ?? getTodayDateKey() }
        : { levelNumber: completedLevel.levelNumber }),
      ...(mode === 'challenge' ? { challengeMode: activeChallengeMode as 'LIMITED_MOVES' | 'NO_HINTS' | 'TIMER' } : {}),
      exitOrder,
    } as const;
    void submitCloudAnalyticsEvent(playerId, 'gameplay.completion_submitted', { mode });
    void submitCloudGameplayCompletion(playerId, event).then((result) => {
      if (!result || cloudPlayerIdRef.current !== playerId || !cloudIdentityLinkedRef.current) return;
      applyCloudWalletBalance(result.balance, result.revision);
    });
  }, [applyCloudWalletBalance]);
  useEffect(() => {
    if (!cloudIdentityLinked) return;
    const timer = window.setTimeout(() => syncAndApplyCloudProgress(progress), 900);
    return () => window.clearTimeout(timer);
  }, [cloudIdentityLinked, progress]);

  useEffect(() => {
    const retry = () => {
      if (cloudIdentityLinkedRef.current) syncAndApplyCloudProgress(cloudProgressRef.current);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') retry();
    };
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', onVisibility);
    let appStateHandle: { remove: () => Promise<void> } | undefined;
    void CapacitorApp.addListener('appStateChange', ({ isActive }) => { if (isActive) retry(); })
      .then((handle) => { appStateHandle = handle; });
    return () => {
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', onVisibility);
      void appStateHandle?.remove();
    };
  }, []);

  const prepareCloudIdentityAction = useCallback(async () => {
    if (!cloudApiConfigured()) throw new Error('Cloud sign-in is not configured.');
    const current = cloudProgressRef.current;
    const synced = await initializeCloudPlayer({ ...current, cloudSync: true });
    if (!synced) throw new Error('Connect to the internet and make sure cloud sync is available before changing accounts.');
  }, []);

  const applyCloudSession = useCallback((session: CloudIdentitySession, keepCurrentSave = false) => {
    const restored = mergeCloudProgress(keepCurrentSave ? cloudProgressRef.current : DEFAULT_PROGRESS, session.cloud);
    cloudWalletRevisionRef.current = session.cloud.wallet.revision ?? -1;
    setCloudPlayerId(session.playerId);
    cloudPlayerIdRef.current = session.playerId;
    storeCloudIdentityLinked(true);
    setProgress({ ...restored, cloudSync: true });
    if (purchases.isNative()) {
      admob.setEntitlementRestorePending(true);
      void purchases.syncRemoveAdsEntitlement().then((owned) => {
        if (!owned || cloudPlayerIdRef.current !== session.playerId) return;
        void cacheVerifiedRemoveAds();
        admob.setAdsRemoved(true);
        setProgress((current) => current.adsRemoved ? current : { ...current, adsRemoved: true });
      }).finally(() => admob.setEntitlementRestorePending(false));
    }
  }, [storeCloudIdentityLinked]);

  const handlePlayGamesSignIn = useCallback(async (mode: 'restore' | 'create' | 'link') => {
    if (mode === 'link') await prepareCloudIdentityAction();
    const session = await signInCloudPlayGames(mode);
    if (mode === 'link' || cloudPlayerIdRef.current !== session.playerId) applyCloudSession(session, mode === 'link');
    if (mode !== 'link') setScreen('HOME');
  }, [applyCloudSession, prepareCloudIdentityAction]);

  useEffect(() => {
    if (cloudIdentityLinkedRef.current || !canAutomaticallyRestorePlayGames()) return;
    let active = true;
    void signInCloudPlayGames('restore', false).then((session) => {
      if (!active || cloudPlayerIdRef.current === session.playerId) return;
      applyCloudSession(session);
      setScreen((current) => current === 'PROFILE' ? 'HOME' : current);
    }).catch(() => { /* The sign-in screen offers an interactive retry. */ });
    return () => { active = false; };
  }, [applyCloudSession]);

  const handleEmailCodeSend = useCallback(async (email: string, action: CloudEmailAction) => {
    if (action === 'link') await prepareCloudIdentityAction();
    await requestCloudEmailOtp(email, action);
  }, [prepareCloudIdentityAction]);

  const handleEmailCodeConfirm = useCallback(async (email: string, code: string, action: CloudEmailAction) => {
    const result = await verifyCloudEmailOtp(email, code, action);
    if (action === 'link') {
      const identity = result as CloudIdentityInfo;
      storeCloudIdentityLinked(true);
      setProgress((current) => ({ ...current, cloudSync: true }));
      return { identity };
    }
    const session = result as CloudIdentitySession;
    applyCloudSession(session);
    setScreen(usesPlayGamesSignIn() && !session.providers.includes('play-games') ? 'PROFILE' : 'HOME');
    return { identity: { providers: session.providers, email: session.email } };
  }, [applyCloudSession, storeCloudIdentityLinked]);
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const notificationUnfinishedLevelRef = useRef(notificationStorage.getUnfinishedLevel());
  const notificationContextRef = useRef(createNotificationContext(progress, notificationUnfinishedLevelRef.current));
  notificationContextRef.current = createNotificationContext(progress, notificationUnfinishedLevelRef.current);
  const notificationRouteHandlerRef = useRef<(route: NotificationRoute, fromSplash?: boolean) => void>(() => undefined);
  const pendingNotificationRouteRef = useRef<NotificationRoute | null>(null);
  const notificationServiceReadyRef = useRef(false);
  useEffect(() => {
    const requestedFps = screen === 'PLAYING' ? fpsLimit : 60;
    setPerformanceFrameTarget(requestedFps);
    requestNativeFrameRate(requestedFps);
  }, [fpsLimit, screen]);

  const [returnToScreen, setReturnToScreen] = useState<ScreenView>('HOME');
  const [coinStoreReturnTo, setCoinStoreReturnTo] =
    useState<ScreenView>('HOME');
  const [overlay, setOverlay] = useState<PlayOverlay>('NONE');
  const [homeEntryAnim, setHomeEntryAnim] = useState<'from-splash' | 'from-sub'>(
    'from-splash'
  );
  const [playEntryAnim, setPlayEntryAnim] = useState<
    'none' | 'slide-in' | 'from-levels'
  >('none');
  const [levelsEntryAnim, setLevelsEntryAnim] = useState<
    'default' | 'from-play'
  >('default');

  const [level, setLevel] = useState<PuzzleLevel>(() => generateCampaignLevel(1));
  const pendingLevelLoadIdRef = useRef(0);
  const exitOrderRef = useRef<string[]>([]);
  const [arrows, setArrows] = useState<Arrow[]>(level.arrows);
  const arrowOccupancyGrid = useMemo(
    () => buildArrowOccupancyGrid(arrows, level.pillars, level.width, level.height),
    [arrows, level.height, level.pillars, level.width]
  );

  const [hearts, setHearts] = useState<number>(MAX_HEARTS);
  const [mistakes, setMistakes] = useState<number>(0);
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [moves, setMoves] = useState<number>(0);
  const [earnedStars, setEarnedStars] = useState<number>(3);
  const [isNewBestMoves, setIsNewBestMoves] = useState<boolean>(false);

  const [flyingArrows, setFlyingArrows] = useState<FlyingArrowAnim[]>([]);
  const [blockedAnims, setBlockedAnims] = useState<BlockedArrowAnim[]>([]);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [hintArrowId, setHintArrowId] = useState<string | null>(null);
  const [stuckArrowIds, setStuckArrowIds] = useState<string[]>([]);
  const [tutorialStep, setTutorialStep] = useState<TutorialStep>('NONE');
  const [boardShakeAt, setBoardShakeAt] = useState<number>(0);
  const [hintShopOpen, setHintShopOpen] = useState<boolean>(false);
  const [pendingUnlockAnim, setPendingUnlockAnim] =
    useState<LevelUnlockAnimation | null>(null);
  const [adLoading, setAdLoading] = useState<boolean>(false);
  const [adNotice, setAdNotice] = useState<string | null>(null);
  const [dailyClaiming, setDailyClaiming] = useState(false);
  const dailyClaimInFlightRef = useRef(false);
  const [bonusCoinsClaimed, setBonusCoinsClaimed] = useState<boolean>(false);
  const [removeAdsPrice, setRemoveAdsPrice] = useState<string>(
    DEFAULT_REMOVE_ADS_PRICE
  );
  const [coinPackPrices, setCoinPackPrices] = useState<Record<string, string>>(
    () => getDefaultCoinPackPrices()
  );
  const [paidPurchasesAvailable, setPaidPurchasesAvailable] = useState(false);
  const purchaseAvailabilityRequest = useRef(0);
  useEffect(() => {
    if (!purchases.isNative() || (screen !== 'HOME' && screen !== 'COIN_STORE')) return;
    const refreshAvailability = async () => {
      if (document.visibilityState !== 'visible') return;
      const request = ++purchaseAvailabilityRequest.current;
      const available = await getCloudPurchaseAvailability();
      if (request === purchaseAvailabilityRequest.current) setPaidPurchasesAvailable(available);
    };
    void refreshAvailability();
    document.addEventListener('visibilitychange', refreshAvailability);
    window.addEventListener('online', refreshAvailability);
    return () => {
      purchaseAvailabilityRequest.current++;
      document.removeEventListener('visibilitychange', refreshAvailability);
      window.removeEventListener('online', refreshAvailability);
    };
  }, [screen]);
  const [iapBusy, setIapBusy] = useState<boolean>(false);
  const [coinIapBusyId, setCoinIapBusyId] = useState<string | null>(null);
  const [aboutPage, setAboutPage] = useState<AboutPage>('main');
  const [notificationRationaleOpen, setNotificationRationaleOpen] = useState(false);
  const dismissNotificationRationale = useCallback(() => {
    setNotificationRationaleOpen(false);
    void notificationService.disable().then(() => setNotificationPreferences(notificationService.getPreferences())).catch(() => undefined);
  }, []);
  const [settingsEntryAnim, setSettingsEntryAnim] = useState<
    'from-parent' | 'from-sub'
  >('from-parent');

  const [challengeMode, setChallengeMode] = useState<ChallengeModeId>('NONE');
  const [moveLimit, setMoveLimit] = useState<number | null>(null);
  const [timeLeftSec, setTimeLeftSec] = useState<number | null>(null);
  const [gameOverReason, setGameOverReason] = useState<GameOverReason>('hearts');
  const [challengeBonusEarned, setChallengeBonusEarned] = useState<number>(0);

  const pendingSharedRawRef = useRef<string | null>(null);
  useMemo(() => {
    if (typeof window === 'undefined' || pendingSharedRawRef.current) return;
    const rawSearch = window.location.search || window.location.hash;
    if (rawSearch && rawSearch.includes('level=')) {
      const decoded = decodeCustomLevelCode(rawSearch);
      if (decoded) {
        pendingSharedRawRef.current = decoded.code;
      }
    }
  }, []);

  const t = useMemo(
    () => getTranslations(progress.language),
    [progress.language]
  );
  const tRef = useRef(t);
  tRef.current = t;

  const tutorialSeenRef = useRef<boolean>(progress.tutorialSeen);
  tutorialSeenRef.current = progress.tutorialSeen;
  const unlockedLevelRef = useRef<number>(progress.unlockedLevel);
  unlockedLevelRef.current = progress.unlockedLevel;
  const bestMovesByLevelRef = useRef<Record<number, number>>(
    progress.bestMovesByLevel
  );
  bestMovesByLevelRef.current = progress.bestMovesByLevel;
  const adsRemovedRef = useRef<boolean>(progress.adsRemoved);
  adsRemovedRef.current = progress.adsRemoved;
  const timeoutsRef = useRef<number[]>([]);
  const adNoticeTimerRef = useRef<number | null>(null);
  const endingRef = useRef<boolean>(false);
  const grantedCoinTokensRef = useRef<Set<string>>(loadGrantedCoinTokens());

  const backStateRef = useRef({
    screen,
    overlay,
    hintShopOpen,
    aboutPage,
    notificationRationaleOpen,
    returnToScreen,
    coinStoreReturnTo,
    isDaily: level.isDaily,
  });
  backStateRef.current = {
    screen,
    overlay,
    hintShopOpen,
    aboutPage,
    notificationRationaleOpen,
    returnToScreen,
    coinStoreReturnTo,
    isDaily: level.isDaily,
  };

  const clearScheduledTimeouts = useCallback(() => {
    for (const id of timeoutsRef.current) {
      window.clearTimeout(id);
    }
    timeoutsRef.current = [];
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timeoutsRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => {
      clearScheduledTimeouts();
      if (adNoticeTimerRef.current !== null) {
        window.clearTimeout(adNoticeTimerRef.current);
      }
    };
  }, [clearScheduledTimeouts]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;
    let handle: { remove: () => Promise<void> } | null = null;

    void CapacitorApp.addListener('backButton', () => {
      const st = backStateRef.current;
      sound.playClick();

      if (st.notificationRationaleOpen) {
        dismissNotificationRationale();
        return;
      }

      if (st.hintShopOpen) {
        setHintShopOpen(false);
        return;
      }

      if (st.screen === 'PLAYING') {
        if (st.overlay === 'NONE') {
          setOverlay('PAUSED');
        } else if (st.overlay === 'PAUSED') {
          setOverlay('NONE');
        } else {
          clearScheduledTimeouts();
          setOverlay('NONE');
          if (st.isDaily) {
            setHomeEntryAnim('from-sub');
            setScreen('HOME');
          } else {
            setLevelsEntryAnim('from-play');
            setScreen('LEVELS');
          }
        }
        return;
      }

      if (st.screen === 'SETTINGS_ABOUT') {
        const previous = getAboutBackPage(st.aboutPage);
        if (previous) setAboutPage(previous);
        else {
          setSettingsEntryAnim('from-sub');
          setScreen('SETTINGS');
        }
        return;
      }

      if (st.screen === 'SETTINGS_THEME' || st.screen === 'SETTINGS_LANGUAGE') {
        setSettingsEntryAnim('from-sub');
        setScreen('SETTINGS');
        return;
      }

      if (st.screen === 'SETTINGS') {
        if (st.returnToScreen === 'HOME') setHomeEntryAnim('from-sub');
        setScreen(st.returnToScreen);
        return;
      }

      if (st.screen === 'COIN_STORE') {
        if (st.coinStoreReturnTo === 'HOME') {
          setHomeEntryAnim('from-sub');
        }
        setScreen(st.coinStoreReturnTo);
        return;
      }

      if (st.screen === 'PROFILE') {
        if (!loginRequired) {
          setHomeEntryAnim('from-sub');
          setScreen('HOME');
        }
        return;
      }

      if (
        st.screen === 'LEVELS' ||
        st.screen === 'DAILY' ||
        st.screen === 'CHALLENGES' ||
        st.screen === 'COSMETICS' ||
        st.screen === 'EDITOR' ||
        st.screen === 'STATS' ||
        st.screen === 'ACHIEVEMENTS' ||
        st.screen === 'GIVEAWAYS'
      ) {
        setHomeEntryAnim('from-sub');
        setScreen('HOME');
        return;
      }

      if (st.screen === 'HOME') void CapacitorApp.exitApp();
    }).then((listener) => {
      if (active) {
        handle = listener;
      } else {
        void listener.remove();
      }
    });

    return () => {
      active = false;
      if (handle) {
        void handle.remove();
      }
    };
  }, [clearScheduledTimeouts, dismissNotificationRationale, loginRequired]);

  useEffect(() => {
    let active = true;
    let appStateHandle: { remove: () => Promise<void> } | null = null;

    const onVisibilityChange = () => {
      sound.setAppActive(document.visibilityState === 'visible');
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    onVisibilityChange();

    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.addListener('appStateChange', ({ isActive }) => {
        sound.setAppActive(isActive);
      }).then((listener) => {
        if (active) {
          appStateHandle = listener;
        } else {
          void listener.remove();
        }
      });
    }

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (appStateHandle) {
        void appStateHandle.remove();
      }
    };
  }, []);

  useEffect(() => {
    admob.setAdsRemoved(progress.adsRemoved && cloudIdentityLinked);
    if (!progress.adsRemoved || !cloudIdentityLinked) {
      void admob.initialize(progress.muted);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress.adsRemoved, cloudIdentityLinked]);

  useEffect(() => {
    let removeTxListener: (() => void) | null = null;
    let active = true;
    admob.setEntitlementRestorePending(purchases.isNative() && cloudIdentityLinkedRef.current);

    const applyCoinGrants = (grants: GrantedCoinPackTx[]) => {
      if (!active || grants.length === 0) return;
      let addedTotal = 0;
      let latestBalance = 0;
      for (const g of grants) {
        if (grantedCoinTokensRef.current.has(g.transactionKey)) continue;
        grantedCoinTokensRef.current.add(g.transactionKey);
        addedTotal += g.coins;
        latestBalance = g.balance;
      }
      if (addedTotal <= 0) return;
      saveGrantedCoinTokens(grantedCoinTokensRef.current);
      setProgress((p) => ({ ...p, coins: latestBalance }));
      sound.playVictory();
      setAdNotice(tRef.current.notices.coinPackSuccess(addedTotal));
    };

    void purchases.fetchRemoveAdsPrice().then((price) => {
      if (active) setRemoveAdsPrice(price);
    });

    void purchases.fetchCoinPackPrices().then((prices) => {
      if (active) setCoinPackPrices(prices);
    });

    void hasCachedVerifiedRemoveAds().then((owned) => {
      if (!active || !owned || !cloudIdentityLinkedRef.current) return;
      admob.setAdsRemoved(true);
      setProgress((p) => (p.adsRemoved ? p : { ...p, adsRemoved: true }));
    });

    void purchases.syncRemoveAdsEntitlement().then(async (owned) => {
      if (!active) return;
      const cached = owned ? false : await hasCachedVerifiedRemoveAds();
      const verified = owned || cached;
      if (owned) void cacheVerifiedRemoveAds();
      admob.setAdsRemoved(verified);
      setProgress((p) => (p.adsRemoved === verified ? p : { ...p, adsRemoved: verified }));
    }).finally(() => admob.setEntitlementRestorePending(false));

    void purchases.syncPendingCoinPurchases().then(applyCoinGrants);

    void purchases
      .onTransactionUpdate(
        (granted) => {
          if (!active || !granted) return;
          void cacheVerifiedRemoveAds();
          admob.setAdsRemoved(true);
          setProgress((p) => (p.adsRemoved ? p : { ...p, adsRemoved: true }));
          setAdNotice(tRef.current.notices.adsRemovedSuccess);
        },
        (coinGrant) => {
          applyCoinGrants([coinGrant]);
        }
      )
      .then((unsub) => {
        if (!active) {
          unsub?.();
        } else {
          removeTxListener = unsub;
        }
      });

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void admob.maybeShowAppOpen();
        if (purchases.isNative()) {
          void purchases.syncPendingCoinPurchases().then(applyCoinGrants);
          if (!adsRemovedRef.current) {
            void purchases.syncRemoveAdsEntitlement().then((owned) => {
              if (!active || !owned) return;
              void cacheVerifiedRemoveAds();
              admob.setAdsRemoved(true);
              setProgress((p) => (p.adsRemoved ? p : { ...p, adsRemoved: true }));
            });
          }
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      removeTxListener?.();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    void admob.syncAudioMuted(progress.muted);
  }, [progress.muted]);

  useEffect(() => {
    if (progress.adsRemoved) {
      void admob.hideBanner();
      return;
    }
    if (screen === 'HOME' || screen === 'LEVELS' || screen === 'PLAYING') {
      void admob.showBottomBanner();
    } else if (screen === 'SPLASH') {
      void admob.hideBanner();
    }
  }, [progress.adsRemoved, screen]);

  useEffect(() => {
    if (loginRequired) {
      clearLocalPlayerProgress();
      return;
    }
    saveProgress(progress);
  }, [loginRequired, progress]);

  // Prewarm next campaign level during idle time so Play / Next Level opens instantaneously
  useEffect(() => {
    const target =
      screen === 'PLAYING'
        ? !level.isDaily && !level.isCustom && level.levelNumber < TOTAL_LEVELS
          ? level.levelNumber + 1
          : null
        : screen === 'HOME' || screen === 'LEVELS'
          ? progress.unlockedLevel
          : null;
    if (target === null) return;
    const timer = window.setTimeout(() => {
      prewarmCampaignLevelInBackground(target);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [level.isCustom, level.isDaily, level.levelNumber, progress.unlockedLevel, screen]);

  useLayoutEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      applyDocumentTheme(progress.theme);
    };
    apply();
    if (progress.theme !== 'system') return;

    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [progress.theme]);

  const triggerHaptic = useCallback(
    (kind: 'clear' | 'blocked_repeat' | 'blocked_mistake' | 'victory') => {
      if (progress.hapticIntensity === 'off') return;
      if (typeof navigator === 'undefined' || !navigator.vibrate) return;
      const strong = progress.hapticIntensity === 'strong';
      const pattern: number | number[] =
        kind === 'clear'
          ? strong
            ? 55
            : 24
          : kind === 'blocked_repeat'
            ? strong
              ? 50
              : 22
            : kind === 'blocked_mistake'
              ? strong
                ? [60, 35, 60]
                : [30, 30, 30]
              : strong
                ? [45, 40, 65]
                : [22, 38, 30];
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported environments
      }
    },
    [progress.hapticIntensity]
  );

  const initBoardState = useCallback(
    (
      generated: PuzzleLevel,
      activeChallengeMode: ChallengeModeId = generated.challengeMode ?? 'NONE'
    ) => {
      if (loginRequired) {
        setScreen('PROFILE');
        return;
      }
      clearScheduledTimeouts();
      endingRef.current = false;
      const budgets = getChallengeBudgets(generated);
      setChallengeMode(activeChallengeMode);
      exitOrderRef.current = [];
      setMoveLimit(
        activeChallengeMode === 'LIMITED_MOVES' ? budgets.moveLimit : null
      );
      setTimeLeftSec(
        activeChallengeMode === 'TIMER' ? budgets.timeLimitSec : null
      );
      setGameOverReason('hearts');
      setChallengeBonusEarned(0);
      setLevel(generated);
      const unfinishedTarget = generated.isCustom
        ? null
        : generated.isDaily
          ? { kind: 'daily' as const, dateKey: generated.dailyDateKey ?? getTodayDateKey() }
          : activeChallengeMode !== 'NONE'
            ? { kind: 'challenge' as const, levelNumber: generated.levelNumber, mode: activeChallengeMode }
            : { kind: 'campaign' as const, levelNumber: generated.levelNumber };
      notificationService.setUnfinishedLevel(unfinishedTarget);
      notificationUnfinishedLevelRef.current = unfinishedTarget;
      notificationContextRef.current = { ...notificationContextRef.current, unfinishedLevel: unfinishedTarget };
      if (notificationServiceReadyRef.current) {
        void notificationService.refresh(notificationContextRef.current).catch(() => undefined);
      }
      setArrows(generated.arrows);
      setHearts(MAX_HEARTS);
      setMistakes(0);
      setHintsUsed(0);
      setCombo(0);
      setBestStreak(0);
      setMoves(0);
      setEarnedStars(3);
      setIsNewBestMoves(false);
      setFlyingArrows([]);
      setBlockedAnims([]);
      setParticles([]);
      setHintArrowId(null);
      setStuckArrowIds([]);
      setBoardShakeAt(0);
      setBonusCoinsClaimed(false);
      setTutorialStep(
        !generated.isDaily &&
          !generated.isCustom &&
          activeChallengeMode === 'NONE' &&
          generated.levelNumber === 1 &&
          !tutorialSeenRef.current
          ? 'STEP_CLEAR'
          : 'NONE'
      );
      setOverlay('NONE');
      setScreen('PLAYING');
    },
    [clearScheduledTimeouts, loginRequired]
  );

  const startCampaignLevel = useCallback(
    async (levelNum: number) => {
      const loadId = ++pendingLevelLoadIdRef.current;
      const sourceScreen = screen;
      const finishMeasure = startPerformanceMeasure('levelLoad.campaign');
      try {
        const generated = await generateCampaignLevelInBackground(levelNum);
        if (
          loadId !== pendingLevelLoadIdRef.current ||
          screenRef.current !== sourceScreen
        ) {
          recordPerformanceMetric('levelLoad.staleResultDiscard', 1);
          return;
        }
        initBoardState(generated, 'NONE');
      } finally {
        finishMeasure();
      }
    },
    [initBoardState, screen]
  );

  const startDailyChallenge = useCallback(
    async (dateKey: string = getTodayDateKey()) => {
      if (!isDailyChallengeDateAvailable(dateKey)) return;
      const loadId = ++pendingLevelLoadIdRef.current;
      const sourceScreen = screen;
      setPlayEntryAnim('slide-in');
      const finishMeasure = startPerformanceMeasure('levelLoad.daily');
      try {
        const generated = await generateDailyChallengeInBackground(dateKey);
        if (
          loadId !== pendingLevelLoadIdRef.current ||
          screenRef.current !== sourceScreen
        ) {
          recordPerformanceMetric('levelLoad.staleResultDiscard', 1);
          return;
        }
        initBoardState(generated, 'NONE');
      } finally {
        finishMeasure();
      }
    },
    [initBoardState, screen]
  );

  const startChallengeLevel = useCallback(
    (generated: PuzzleLevel, mode: ChallengeModeId) => {
      pendingLevelLoadIdRef.current += 1;
      setPlayEntryAnim('slide-in');
      initBoardState({ ...generated, challengeMode: mode }, mode);
    },
    [initBoardState]
  );

  const startCustomLevel = useCallback(
    (customLevel: PuzzleLevel) => {
      pendingLevelLoadIdRef.current += 1;
      setPlayEntryAnim('slide-in');
      initBoardState({ ...customLevel, isCustom: true }, 'NONE');
    },
    [initBoardState]
  );

  const openNotificationRoute = useCallback((route: NotificationRoute, fromSplash = false) => {
    if (!fromSplash && screenRef.current === 'SPLASH') {
      pendingNotificationRouteRef.current = route;
      return;
    }
    if (route.kind === 'screen') {
      setHomeEntryAnim(screenRef.current === 'SPLASH' ? 'from-splash' : 'from-sub');
      setScreen(route.screen);
      return;
    }
    if (route.target.kind === 'campaign') {
      setPlayEntryAnim('slide-in');
      void startCampaignLevel(route.target.levelNumber);
    } else if (route.target.kind === 'daily') {
      void startDailyChallenge(route.target.dateKey);
    } else if (route.target.kind === 'challenge') {
      const { levelNumber, mode } = route.target;
      void generateCampaignLevelInBackground(levelNumber)
        .then((generated) => startChallengeLevel(generated, mode))
        .catch(() => setScreen('CHALLENGES'));
    }
  }, [startCampaignLevel, startChallengeLevel, startDailyChallenge]);
  notificationRouteHandlerRef.current = openNotificationRoute;

  const enableNotifications = useCallback(async () => {
    const result = await notificationService.enable(notificationContextRef.current).catch(() => 'unavailable' as const);
    setNotificationPreferences(notificationService.getPreferences());
    setNotificationDeviceStatus(await notificationService.getDeviceStatus());
    if (result === 'denied' || result === 'already-asked') {
      setAdNotice(getTranslations(cloudProgressRef.current.language).notificationPermissionDenied);
    } else if (result === 'unavailable') {
      setAdNotice(getTranslations(cloudProgressRef.current.language).notificationUnavailable);
    }
  }, []);

  useEffect(() => {
    if (screen !== 'HOME' || loginRequired || !notificationPreferences.enabled ||
        !notificationDeviceStatus.available || notificationStorage.wasPermissionPrompted() ||
        !['prompt', 'prompt-with-rationale'].includes(notificationDeviceStatus.permission)) return;
    const timer = window.setTimeout(() => setNotificationRationaleOpen(true), 1500);
    return () => window.clearTimeout(timer);
  }, [screen, loginRequired, notificationPreferences.enabled, notificationDeviceStatus.available, notificationDeviceStatus.permission]);

  const disableNotifications = useCallback(async () => {
    await notificationService.disable().catch(() => undefined);
    setNotificationPreferences(notificationService.getPreferences());
    setNotificationDeviceStatus(await notificationService.getDeviceStatus());
  }, []);

  const changeNotificationPreference = useCallback((key: NotificationPreferenceKey, value: boolean) => {
    void notificationService.updatePreference(key, value, notificationContextRef.current)
      .then(() => setNotificationPreferences(notificationService.getPreferences()))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    let active = true;
    let lastActive = document.visibilityState === 'visible';
    let appStateHandle: { remove: () => Promise<void> } | null = null;
    const applyAppState = (isActive: boolean) => {
      if (!active || isActive === lastActive) return;
      lastActive = isActive;
      if (isActive) {
        void notificationService.onPlayerReturned(notificationContextRef.current)
          .then(() => notificationService.getDeviceStatus())
          .then((status) => { if (active) setNotificationDeviceStatus(status); })
          .catch(() => undefined);
      } else {
        void notificationService.onPlayerBackgrounded(notificationContextRef.current);
      }
    };
    const onVisibilityChange = () => applyAppState(document.visibilityState === 'visible');

    document.addEventListener('visibilitychange', onVisibilityChange);
    void notificationService.start(
      () => notificationContextRef.current,
      (route) => notificationRouteHandlerRef.current(route)
    ).then(async () => {
      if (!active) return;
      notificationServiceReadyRef.current = true;
      await notificationService.onPlayerReturned(notificationContextRef.current);
      setNotificationPreferences(notificationService.getPreferences());
      setNotificationDeviceStatus(await notificationService.getDeviceStatus());
    }).catch(() => undefined);

    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.addListener('appStateChange', ({ isActive }) => applyAppState(isActive)).then((handle) => {
        if (active) appStateHandle = handle;
        else void handle.remove();
      });
    }

    return () => {
      active = false;
      notificationServiceReadyRef.current = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (appStateHandle) void appStateHandle.remove();
      void notificationService.stop();
    };
  }, []);

  useEffect(() => {
    if (!notificationServiceReadyRef.current || !notificationPreferences.enabled) return;
    void notificationService.refresh(notificationContextRef.current).catch(() => undefined);
  }, [notificationPreferences.enabled, progress.lastLoginClaimDate, progress.loginStreakCount, progress.dailyCompletedDates]);

  useEffect(() => {
    if (screen === 'SPLASH' || loginRequired) return;
    const pending = pendingNotificationRouteRef.current;
    if (!pending) return;
    pendingNotificationRouteRef.current = null;
    openNotificationRoute(pending, true);
  }, [loginRequired, openNotificationRoute, screen]);

  const restartCurrent = useCallback(async () => {
    setPlayEntryAnim('none');
    if (level.isCustom) {
      pendingLevelLoadIdRef.current += 1;
      initBoardState(level, 'NONE');
    } else if (challengeMode !== 'NONE') {
      const loadId = ++pendingLevelLoadIdRef.current;
      const sourceScreen = screen;
      const regenerated = await generateCampaignLevelInBackground(level.levelNumber);
      if (
        loadId !== pendingLevelLoadIdRef.current ||
        screenRef.current !== sourceScreen
      ) {
        recordPerformanceMetric('levelLoad.staleResultDiscard', 1);
        return;
      }
      initBoardState({ ...regenerated, challengeMode }, challengeMode);
    } else if (level.isDaily) {
      const loadId = ++pendingLevelLoadIdRef.current;
      const sourceScreen = screen;
      const regenerated = await generateDailyChallengeInBackground(
        level.dailyDateKey ?? getTodayDateKey()
      );
      if (
        loadId !== pendingLevelLoadIdRef.current ||
        screenRef.current !== sourceScreen
      ) {
        recordPerformanceMetric('levelLoad.staleResultDiscard', 1);
        return;
      }
      initBoardState(regenerated, 'NONE');
    } else {
      await startCampaignLevel(level.levelNumber);
    }
  }, [
    challengeMode,
    initBoardState,
    level,
    screen,
    startCampaignLevel,
  ]);

  const advanceNext = useCallback(async () => {
    if (level.isDaily || level.isCustom || challengeMode !== 'NONE') {
      setOverlay('NONE');
      setHomeEntryAnim('from-sub');
      setScreen(
        level.isCustom
          ? 'EDITOR'
          : challengeMode !== 'NONE'
            ? 'CHALLENGES'
            : 'HOME'
      );
      return;
    }
    if (level.levelNumber < TOTAL_LEVELS) {
      await admob.maybeShowInterstitialOnLevelAdvance();
      setPlayEntryAnim('slide-in');
      await startCampaignLevel(level.levelNumber + 1);
    } else {
      setOverlay('NONE');
      setLevelsEntryAnim('from-play');
      setScreen('LEVELS');
    }
  }, [
    challengeMode,
    level.isCustom,
    level.isDaily,
    level.levelNumber,
    startCampaignLevel,
  ]);

  const toggleMute = useCallback(() => {
    setProgress((p) => {
      const next = !p.muted;
      sound.setMuted(next);
      if (!next) sound.playClick();
      return { ...p, muted: next };
    });
  }, []);

  const toggleMusic = useCallback(() => {
    setProgress((p) => {
      const next = !p.musicEnabled;
      sound.setMusicEnabled(next);
      sound.playClick();
      return { ...p, musicEnabled: next };
    });
  }, []);

  const handleChangeHapticIntensity = useCallback(
    (intensity: HapticIntensity) => {
      sound.playClick();
      if (
        intensity !== 'off' &&
        typeof navigator !== 'undefined' &&
        navigator.vibrate
      ) {
        try {
          navigator.vibrate(intensity === 'strong' ? [50, 35, 50] : 25);
        } catch {
          // Ignore
        }
      }
      setProgress((p) => ({ ...p, hapticIntensity: intensity }));
      try {
        localStorage.setItem(GUEST_HAPTIC_STORAGE_KEY, intensity);
      } catch {
        // Keep the selected vibration mode for this session if storage is unavailable.
      }
    },
    []
  );

  const handleChangeFpsLimit = useCallback((fps: FpsLimit) => {
    sound.playClick();
    setFpsLimit(fps);
    try {
      localStorage.setItem(FPS_LIMIT_STORAGE_KEY, String(fps));
    } catch {
      // Keep the setting for this session if storage is unavailable.
    }
  }, []);

  const handleSelectTheme = useCallback((theme: AppTheme) => {
    applyDocumentTheme(theme);
    try {
      localStorage.setItem(GUEST_THEME_STORAGE_KEY, theme);
    } catch {
      // Keep the chosen appearance for this session if storage is unavailable.
    }
    setProgress((p) => (p.theme === theme ? p : { ...p, theme }));
  }, []);

  const handleSelectLanguage = useCallback((language: AppLanguage) => {
    setProgress((p) => (p.language === language ? p : { ...p, language }));
  }, []);

  const handleHint = useCallback(() => {
    if (
      challengeMode === 'NO_HINTS' ||
      screen !== 'PLAYING' ||
      overlay !== 'NONE' ||
      hintShopOpen ||
      endingRef.current
    ) {
      return;
    }
    sound.unlockAndSyncMusic();
    const smart = findSmartHintArrow(
      arrows,
      level.pillars,
      level.width,
      level.height
    );
    if (!smart) return;
    if (hintArrowId === smart.id) {
      sound.playHint();
      return;
    }
    if (progress.hints <= 0) {
      sound.playClick();
      setHintShopOpen(true);
      return;
    }
    sound.playHint();
    setProgress((p) => ({ ...p, hints: Math.max(0, p.hints - 1) }));
    setHintsUsed((h) => h + 1);
    setHintArrowId(smart.id);
  }, [
    arrows,
    challengeMode,
    hintArrowId,
    hintShopOpen,
    level.height,
    level.pillars,
    level.width,
    overlay,
    progress.hints,
    screen,
  ]);

  const showAdNotice = useCallback((message: string) => {
    setAdNotice(message);
    if (adNoticeTimerRef.current !== null) window.clearTimeout(adNoticeTimerRef.current);
    adNoticeTimerRef.current = window.setTimeout(() => {
      setAdNotice(null);
      adNoticeTimerRef.current = null;
    }, 2600);
  }, []);

  const handleBuyHints = useCallback(
    (amount: number, cost: number) => {
      sound.unlockAndSyncMusic();
      if (progress.coins < cost) return;
      sound.playHint();
      if (cloudIdentityLinkedRef.current) {
        void spendCloudCoins(amount === 3 ? 'hint_pack' : 'hint_single').then((result) => {
          applyCloudWalletBalance(result.balance, result.revision);
          setProgress((current) => ({ ...current, hints: current.hints + result.quantity }));
        }).catch((error: unknown) => {
          showAdNotice(error instanceof Error ? error.message : 'Coins could not be spent. Try again online.');
        });
        return;
      }
      setProgress((p) => {
        if (p.coins < cost) return p;
        return {
          ...p,
          coins: p.coins - cost,
          hints: p.hints + amount,
        };
      });
    },
    [applyCloudWalletBalance, progress.coins, showAdNotice]
  );

  const handleClaimDailyLogin = useCallback(() => {
    sound.unlockAndSyncMusic();
    if (cloudIdentityLinkedRef.current) {
      if (dailyClaimInFlightRef.current) return;
      dailyClaimInFlightRef.current = true;
      setDailyClaiming(true);
      void claimCloudDailyReward()
        .then((cloudReward) => {
          if (!cloudReward) {
            showAdNotice('Connect to the internet to claim the daily reward.');
            return;
          }
          applyCloudWalletBalance(cloudReward.balance, cloudReward.revision);
          setProgress((current) => ({ ...current, loginStreakCount: cloudReward.streakCount, lastLoginClaimDate: cloudReward.dayKey }));
          sound.playSparkle(2);
          sound.playHint();
        })
        .finally(() => {
          dailyClaimInFlightRef.current = false;
          setDailyClaiming(false);
        });
      return;
    }
    const status = getLoginStreakStatus(
      progress.loginStreakCount,
      progress.lastLoginClaimDate
    );
    if (status.claimedToday) return;
    sound.playSparkle(2);
    sound.playHint();
    setProgress((p) => {
      const latest = getLoginStreakStatus(
        p.loginStreakCount,
        p.lastLoginClaimDate
      );
      if (latest.claimedToday) return p;
      return {
        ...p,
        coins: p.coins + latest.todayReward,
        loginStreakCount: latest.nextStreak,
        lastLoginClaimDate: latest.todayKey,
      };
    });
  }, [applyCloudWalletBalance, progress.lastLoginClaimDate, progress.loginStreakCount, showAdNotice]);

  const runRewardedAd = useCallback(
    async (
      onReward: () => void,
      kind: 'rewarded' | 'rewarded_interstitial' = 'rewarded'
    ) => {
      if (adLoading) return;
      sound.unlockAndSyncMusic();
      setAdLoading(true);
      const serverCoinReward = kind === 'rewarded_interstitial' && cloudIdentityLinkedRef.current;
      const expectedPlayerId = cloudPlayerIdRef.current;
      try {
        const rewardSession = serverCoinReward ? await createCloudAdRewardSession() : null;
        const result =
          kind === 'rewarded_interstitial'
            ? await admob.showRewardedInterstitialAd(rewardSession ? { userId: rewardSession.userId, customData: rewardSession.customData } : undefined)
            : await admob.showRewardedAd();
        if (result.rewarded) {
          sound.playHint();
          onReward();
          if (rewardSession && expectedPlayerId) {
            let credited = false;
            for (let attempt = 0; attempt < 12; attempt += 1) {
              await new Promise((resolve) => window.setTimeout(resolve, 1_000));
              if (cloudPlayerIdRef.current !== expectedPlayerId || !cloudIdentityLinkedRef.current) break;
              const status = await getCloudAdRewardStatus(rewardSession.sessionId);
              if (status?.status === 'credited') {
                applyCloudWalletBalance(status.balance, status.revision);
                credited = true;
                break;
              }
              if (status?.status === 'expired') break;
            }
            if (!credited && cloudPlayerIdRef.current === expectedPlayerId) showAdNotice('Your coin reward is waiting for server verification. It will appear when confirmed.');
          }
        } else if (result.reason === 'not_native') {
          showAdNotice(t.notices.adNotNative);
        } else if (result.reason === 'not_ready' || result.reason === 'error') {
          showAdNotice(t.notices.adNotReady);
        }
      } catch (error) {
        showAdNotice(error instanceof Error ? error.message : t.notices.adNotReady);
      } finally {
        setAdLoading(false);
      }
    },
    [adLoading, applyCloudWalletBalance, showAdNotice, t.notices.adNotNative, t.notices.adNotReady]
  );

  const handlePurchaseRemoveAds = useCallback(async () => {
    if (iapBusy || progress.adsRemoved) return;
    sound.unlockAndSyncMusic();
    setIapBusy(true);
    try {
      const outcome = await purchases.purchaseRemoveAds();
      if (outcome.status === 'purchased') {
        void cacheVerifiedRemoveAds();
        admob.setAdsRemoved(true);
        setProgress((p) => ({ ...p, adsRemoved: true }));
        sound.playVictory();
        showAdNotice(t.notices.adsRemovedSuccess);
      } else if (outcome.status === 'pending') {
        showAdNotice(t.notices.purchasePending);
      } else if (outcome.status === 'not_native') {
        showAdNotice(t.notices.purchaseNotNative);
      } else if (outcome.status === 'unavailable') {
        showAdNotice(t.notices.billingUnavailable);
      } else if (outcome.status === 'paused') {
        purchaseAvailabilityRequest.current++;
        setPaidPurchasesAvailable(false);
        showAdNotice(t.notices.purchasesPaused);
      } else if (outcome.status === 'error') {
        showAdNotice(t.notices.purchaseError);
      }
    } finally {
      setIapBusy(false);
    }
  }, [iapBusy, progress.adsRemoved, showAdNotice, t.notices]);

  const handlePurchaseCoinPack = useCallback(
    async (productId: string) => {
      if (coinIapBusyId !== null) return;
      sound.unlockAndSyncMusic();
      setCoinIapBusyId(productId);
      try {
        const outcome = await purchases.purchaseCoinPack(productId);
        if (outcome.status === 'purchased') {
          if (!grantedCoinTokensRef.current.has(outcome.transactionKey)) {
            grantedCoinTokensRef.current.add(outcome.transactionKey);
            saveGrantedCoinTokens(grantedCoinTokensRef.current);
            applyCloudWalletBalance(outcome.balance, outcome.revision);
          }
          sound.playVictory();
          showAdNotice(t.notices.coinPackSuccess(outcome.coins));
        } else if (outcome.status === 'pending') {
          showAdNotice(t.notices.coinPackPending);
        } else if (outcome.status === 'not_native') {
          showAdNotice(t.notices.coinPackNotNative);
        } else if (outcome.status === 'unavailable') {
          showAdNotice(t.notices.billingUnavailable);
        } else if (outcome.status === 'paused') {
          purchaseAvailabilityRequest.current++;
          setPaidPurchasesAvailable(false);
          showAdNotice(t.notices.purchasesPaused);
        } else if (outcome.status === 'error') {
          showAdNotice(t.notices.purchaseError);
        }
      } finally {
        setCoinIapBusyId(null);
      }
    },
    [coinIapBusyId, showAdNotice, t.notices]
  );

  const handleRestorePurchases = useCallback(async () => {
    if (iapBusy) return;
    sound.unlockAndSyncMusic();
    setIapBusy(true);
    try {
      const outcome = await purchases.restoreRemoveAdsPurchase();
      if (outcome.status === 'restored') {
        void cacheVerifiedRemoveAds();
        admob.setAdsRemoved(true);
        setProgress((p) => ({ ...p, adsRemoved: true }));
        sound.playHint();
        showAdNotice(t.notices.restoreSuccess);
      } else if (outcome.status === 'none') {
        showAdNotice(t.notices.restoreNone);
      } else if (outcome.status === 'not_native') {
        showAdNotice(t.notices.restoreNotNative);
      } else {
        showAdNotice(t.notices.restoreError);
      }
    } finally {
      setIapBusy(false);
    }
  }, [iapBusy, showAdNotice, t.notices]);

  const handleOpenAdPrivacyOptions = useCallback(async () => {
    sound.unlockAndSyncMusic();
    const result = await admob.openAdPrivacyOptions();
    if (result === 'not_required') {
      showAdNotice(t.notices.consentNotRequired);
    } else if (result === 'not_native') {
      showAdNotice(t.notices.consentNotNative);
    } else if (result === 'error') {
      showAdNotice(t.notices.consentError);
    }
  }, [showAdNotice, t.notices]);

  const handleShareApp = useCallback(async () => {
    sound.unlockAndSyncMusic();
    const isLocalHost =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1');
    const shareUrl =
      Capacitor.isNativePlatform() || isLocalHost
        ? PLAY_STORE_URL
        : window.location.origin;

    try {
      if (await openNativeShareSheet({
        title: 'Arrows Logic Escape',
        text: t.shareMessage,
        url: shareUrl,
      })) return;
    } catch {
      // Fall back to the browser share flow if native sharing is unavailable.
    }

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Arrows Logic Escape',
          text: t.shareMessage,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as { name?: string } | null)?.name === 'AbortError') {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(`${t.shareMessage} ${shareUrl}`);
      sound.playHint();
      showAdNotice(t.notices.shareCopied);
    } catch {
      showAdNotice(t.notices.shareUnavailable);
    }
  }, [showAdNotice, t.notices.shareCopied, t.notices.shareUnavailable, t.shareMessage]);

  const handleRefillHeart = useCallback(() => {
    if (screen !== 'PLAYING' || overlay !== 'NONE' || endingRef.current) return;
    sound.unlockAndSyncMusic();
    if (hearts >= MAX_HEARTS) {
      sound.playClick();
      return;
    }
    if (!progress.adsRemoved && admob.isNative()) {
      void runRewardedAd(() => {
        setHearts(MAX_HEARTS);
      });
      return;
    }
    if (progress.coins >= 20) {
      sound.playHint();
      if (cloudIdentityLinkedRef.current) {
        void spendCloudCoins('heart_refill').then((result) => {
          applyCloudWalletBalance(result.balance, result.revision);
          setHearts(MAX_HEARTS);
        }).catch((error: unknown) => {
          showAdNotice(error instanceof Error ? error.message : 'Coins could not be spent. Try again online.');
        });
        return;
      }
      setProgress((p) => ({ ...p, coins: Math.max(0, p.coins - 20) }));
      setHearts(MAX_HEARTS);
    } else {
      sound.playClick();
      showAdNotice(
        progress.adsRemoved
          ? t.notices.needCoinsForHearts
          : t.notices.watchAdHeartsNotNative
      );
    }
  }, [
    applyCloudWalletBalance,
    hearts,
    overlay,
    progress.adsRemoved,
    progress.coins,
    runRewardedAd,
    screen,
    showAdNotice,
    t.notices.needCoinsForHearts,
    t.notices.watchAdHeartsNotNative,
  ]);

  const handleWatchAdRevive = useCallback(() => {
    if (screen !== 'PLAYING' || overlay !== 'GAME_OVER') {
      return;
    }
    void runRewardedAd(() => {
      endingRef.current = false;
      setHearts((h) => (h <= 0 ? MAX_HEARTS : h));
      if (gameOverReason === 'moves') {
        setMoveLimit((m) => (m !== null ? m + 5 : null));
      } else if (gameOverReason === 'time') {
        setTimeLeftSec((sec) => (sec !== null ? sec + 25 : null));
      }
      setGameOverReason('hearts');
      setOverlay('NONE');
    });
  }, [gameOverReason, overlay, runRewardedAd, screen]);

  const handleWatchAdHint = useCallback(() => {
    void runRewardedAd(() => {
      setProgress((p) => ({ ...p, hints: p.hints + 1 }));
    });
  }, [runRewardedAd]);

  const handleWatchAdBonusCoins = useCallback(() => {
    if (
      screen !== 'PLAYING' ||
      overlay !== 'LEVEL_COMPLETE' ||
      bonusCoinsClaimed
    ) {
      return;
    }
    void runRewardedAd(() => {
      setBonusCoinsClaimed(true);
      if (!cloudIdentityLinkedRef.current) setProgress((p) => ({ ...p, coins: p.coins + 25 }));
    }, 'rewarded_interstitial');
  }, [
    bonusCoinsClaimed,
    overlay,
    runRewardedAd,
    screen,
  ]);

  const handleArrowClick = useCallback(
    (arrow: Arrow) => {
      if (screen !== 'PLAYING' || overlay !== 'NONE' || endingRef.current) return;
      sound.unlockAndSyncMusic();

      const check = checkArrowStatus(
        arrow,
        arrows,
        level.pillars,
        level.width,
        level.height,
        arrowOccupancyGrid
      );
      const now = performance.now();

      if (check.free) {
        exitOrderRef.current.push(arrow.id);
        sound.playEscape(combo);
        triggerHaptic('clear');

        const nextArrows = arrows.filter((a) => a.id !== arrow.id);
        const affectedRows = new Set<number>();
        const affectedCols = new Set<number>();
        for (const c of arrow.cells) {
          affectedRows.add(c.y);
          affectedCols.add(c.x);
        }

        const remainingRows = new Set<number>();
        const remainingCols = new Set<number>();
        for (const a of nextArrows) {
          for (const c of a.cells) {
            if (affectedRows.has(c.y)) remainingRows.add(c.y);
            if (affectedCols.has(c.x)) remainingCols.add(c.x);
          }
        }

        let clearedLines = 0;
        for (const y of affectedRows) {
          if (!remainingRows.has(y)) clearedLines += 1;
        }
        for (const x of affectedCols) {
          if (!remainingCols.has(x)) clearedLines += 1;
        }
        if (clearedLines > 0) {
          sound.playSparkle(clearedLines);
        }

        const nextCombo = combo + 1;
        const nextBest = Math.max(bestStreak, nextCombo);
        const nextMoves = moves + 1;

        setArrows(nextArrows);
        setStuckArrowIds((prev) => {
          if (prev.length === 0) return prev;
          const remainingIds = prev.filter((id) => id !== arrow.id);
          return filterStillBlockedArrowIds(
            remainingIds,
            nextArrows,
            level.pillars,
            level.width,
            level.height
          );
        });
        setCombo(nextCombo);
        setBestStreak(nextBest);
        setMoves(nextMoves);
        if (hintArrowId === arrow.id) setHintArrowId(null);
        if (tutorialStep === 'STEP_CLEAR') {
          if (nextArrows.length > 0) {
            setTutorialStep('STEP_STUCK');
          } else {
            setTutorialStep('NONE');
            setProgress((p) =>
              p.tutorialSeen ? p : { ...p, tutorialSeen: true }
            );
          }
        }

        const flightDurationMs = 600;
        setFlyingArrows((prev) => [
          ...prev,
          {
            arrow,
            startTime: now,
            duration: flightDurationMs,
          },
        ]);

        const head = arrow.cells[arrow.cells.length - 1];
        const activeArrowColor = getArrowColorCosmetic(progress.equippedArrowColor);
        const newParticles: Particle[] = Array.from({ length: 6 }).map(
          (_, idx) => {
            const angle = (Math.PI * 2 * idx) / 6 + Math.random() * 0.45;
            const speed = 1.6 + Math.random() * 1.8;
            return {
              x: head.x + 0.5,
              y: head.y + 0.5,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              color: activeArrowColor.particleColor,
              size: 4.5,
              bornAt: now,
              life: 0.42,
            };
          }
        );
        setParticles((prev) => [...prev.slice(-24), ...newParticles]);

        scheduleTimeout(() => {
          setFlyingArrows((prev) =>
            prev.filter((f) => f.arrow.id !== arrow.id)
          );
          setParticles((prev) => prev.filter((pt) => pt.bornAt !== now));
        }, Math.max(460, flightDurationMs + 280));

        if (nextArrows.length === 0) {
          endingRef.current = true;
          notificationService.setUnfinishedLevel(null);
          notificationUnfinishedLevelRef.current = null;
          notificationContextRef.current = { ...notificationContextRef.current, unfinishedLevel: null };
          if (notificationServiceReadyRef.current) {
            void notificationService.refresh(notificationContextRef.current).catch(() => undefined);
          }
          const stars =
            mistakes === 0 && hintsUsed === 0
              ? 3
              : mistakes + hintsUsed <= 1
                ? 2
                : 1;
          setEarnedStars(stars);

          const bonusCoins =
            challengeMode !== 'NONE' ? CHALLENGE_WIN_BONUS_COINS : 0;
          setChallengeBonusEarned(bonusCoins);
          recordCloudGameplayCompletion(level, challengeMode, [...exitOrderRef.current]);

          scheduleTimeout(() => {
            sound.playVictory();
            triggerHaptic('victory');
            if (!level.isDaily && !level.isCustom && challengeMode === 'NONE') {
              const prevBest = bestMovesByLevelRef.current[level.levelNumber];
              setIsNewBestMoves(prevBest === undefined || nextMoves < prevBest);
              const prevUnlocked = unlockedLevelRef.current;
              const unlockedAfterWin = Math.min(
                TOTAL_LEVELS,
                Math.max(prevUnlocked, level.levelNumber + 1)
              );
              if (unlockedAfterWin > prevUnlocked) {
                setPendingUnlockAnim((existing) => ({
                  fromLevel: existing ? existing.fromLevel : prevUnlocked,
                  toLevel: unlockedAfterWin,
                }));
              }
            }
            setProgress((prev) => {
              const bestStreakEver = Math.max(prev.bestStreakAllTime, nextBest);
              const perfectBonus = stars === 3 ? 1 : 0;

              if (level.isDaily) {
                const dateKey = level.dailyDateKey ?? getTodayDateKey();
                const alreadyDone = prev.dailyCompletedDates.includes(dateKey);
                return {
                  ...prev,
                  dailyCompletedDates: alreadyDone
                    ? prev.dailyCompletedDates
                    : [...prev.dailyCompletedDates, dateKey],
                  coins: cloudIdentityLinkedRef.current ? prev.coins : prev.coins + (alreadyDone ? 10 : 50),
                  totalCleared: prev.totalCleared + 1,
                  perfectClears: prev.perfectClears + perfectBonus,
                  bestStreakAllTime: bestStreakEver,
                };
              }

              if (level.isCustom) {
                return {
                  ...prev,
                  coins: cloudIdentityLinkedRef.current ? prev.coins : prev.coins + 10,
                  totalCleared: prev.totalCleared + 1,
                  perfectClears: prev.perfectClears + perfectBonus,
                  bestStreakAllTime: bestStreakEver,
                };
              }

              if (challengeMode !== 'NONE') {
                return {
                  ...prev,
                  coins: cloudIdentityLinkedRef.current ? prev.coins : prev.coins + CAMPAIGN_WIN_COINS + CHALLENGE_WIN_BONUS_COINS,
                  challengesCompleted: prev.challengesCompleted + 1,
                  totalCleared: prev.totalCleared + 1,
                  perfectClears: prev.perfectClears + perfectBonus,
                  bestStreakAllTime: bestStreakEver,
                };
              }

              const prevStars = prev.starsByLevel[level.levelNumber] ?? 0;
              const prevBestMoves = prev.bestMovesByLevel[level.levelNumber];
              const nextUnlocked = Math.min(
                TOTAL_LEVELS,
                Math.max(prev.unlockedLevel, level.levelNumber + 1)
              );

              return {
                ...prev,
                unlockedLevel: nextUnlocked,
                starsByLevel: {
                  ...prev.starsByLevel,
                  [level.levelNumber]: Math.max(prevStars, stars),
                },
                bestMovesByLevel: {
                  ...prev.bestMovesByLevel,
                  [level.levelNumber]:
                    prevBestMoves !== undefined
                      ? Math.min(prevBestMoves, nextMoves)
                      : nextMoves,
                },
                coins: cloudIdentityLinkedRef.current ? prev.coins : prev.coins + CAMPAIGN_WIN_COINS,
                totalCleared: prev.totalCleared + 1,
                perfectClears: prev.perfectClears + perfectBonus,
                bestStreakAllTime: bestStreakEver,
              };
            });
            setFlyingArrows([]);
            setBlockedAnims([]);
            setParticles([]);
            setOverlay('LEVEL_COMPLETE');
          }, 320);
        } else if (moveLimit !== null && nextMoves >= moveLimit) {
          endingRef.current = true;
          setGameOverReason('moves');
          scheduleTimeout(() => {
            sound.playGameOver();
            setOverlay('GAME_OVER');
          }, 260);
        }
      } else if (check.blockerCell) {
        const alreadyStuck = stuckArrowIds.includes(arrow.id);
        sound.playBlocked();

        const blockedAnimation: BlockedArrowAnim = {
          arrowId: arrow.id,
          blockerCell: check.blockerCell,
          startTime: now,
          duration: 260,
        };
        setBlockedAnims((prev) => [
          ...prev.filter((b) => b.arrowId !== arrow.id),
          blockedAnimation,
        ]);

        scheduleTimeout(() => {
          setBlockedAnims((prev) =>
            prev.filter((b) => b !== blockedAnimation)
          );
        }, 280);

        if (alreadyStuck) {
          triggerHaptic('blocked_repeat');
          return;
        }

        triggerHaptic('blocked_mistake');
        setBoardShakeAt(now);
        setStuckArrowIds((prev) =>
          prev.includes(arrow.id) ? prev : [...prev, arrow.id]
        );
        setCombo(0);
        const nextMistakeMoves = moves + 1;
        setMistakes((m) => m + 1);
        setMoves(nextMistakeMoves);
        if (tutorialStep === 'STEP_CLEAR') {
          setTutorialStep('STEP_STUCK');
        }

        const sparks: Particle[] = Array.from({ length: 6 }).map((_, idx) => {
          const angle = (Math.PI * 2 * idx) / 6 + Math.random() * 0.4;
          return {
            x: check.blockerCell!.x + 0.5,
            y: check.blockerCell!.y + 0.5,
            vx: Math.cos(angle) * 2.1,
            vy: Math.sin(angle) * 2.1,
            color: '#E11D48',
            size: 4,
            bornAt: now,
            life: 0.34,
          };
        });
        setParticles((prev) => [...prev.slice(-24), ...sparks]);
        scheduleTimeout(() => {
          setParticles((prev) => prev.filter((pt) => pt.bornAt !== now));
        }, 380);

        const nextHearts = Math.max(0, hearts - 1);
        setHearts(nextHearts);
        if (nextHearts === 0) {
          endingRef.current = true;
          setGameOverReason('hearts');
          scheduleTimeout(() => {
            sound.playGameOver();
            setOverlay('GAME_OVER');
          }, 250);
        } else if (moveLimit !== null && nextMistakeMoves >= moveLimit) {
          endingRef.current = true;
          setGameOverReason('moves');
          scheduleTimeout(() => {
            sound.playGameOver();
            setOverlay('GAME_OVER');
          }, 250);
        }
      }
    },
    [
      arrows,
      arrowOccupancyGrid,
      bestStreak,
      challengeMode,
      combo,
      hearts,
      hintArrowId,
      hintsUsed,
      level.dailyDateKey,
      level.height,
      level.isCustom,
      level.isDaily,
      level.levelNumber,
      level.pillars,
      level.width,
      mistakes,
      moveLimit,
      moves,
      overlay,
      progress.equippedArrowColor,
      recordCloudGameplayCompletion,
      scheduleTimeout,
      screen,
      stuckArrowIds,
      triggerHaptic,
      tutorialStep,
    ]
  );

  // Timed Challenge countdown loop
  useEffect(() => {
    if (
      screen !== 'PLAYING' ||
      overlay !== 'NONE' ||
      hintShopOpen ||
      challengeMode !== 'TIMER' ||
      timeLeftSec === null ||
      endingRef.current
    ) {
      return;
    }
    if (timeLeftSec <= 0) {
      endingRef.current = true;
      setGameOverReason('time');
      sound.playGameOver();
      setOverlay('GAME_OVER');
      return;
    }
    const id = window.setInterval(() => {
      setTimeLeftSec((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => window.clearInterval(id);
  }, [challengeMode, hintShopOpen, overlay, screen, timeLeftSec]);

  const handleBuyOrEquipCosmetic = useCallback(
    async (category: 'arrowColor' | 'boardStyle' | 'boardTheme', id: string, price: number) => {
      sound.unlockAndSyncMusic();
      const alreadyUnlocked = progress.unlockedCosmetics.includes(id);
      if (!alreadyUnlocked && price > 0 && cloudIdentityLinkedRef.current) {
        if (!progress.cloudSync || !cloudApiConfigured() || !navigator.onLine) {
          showAdNotice('Connect to the internet before spending account coins.');
          return;
        }
        try {
          const result = await purchaseCloudCosmetic(id);
          applyCloudWalletBalance(result.balance, result.revision);
          setProgress((prev) => ({
            ...prev,
            unlockedCosmetics: prev.unlockedCosmetics.includes(id) ? prev.unlockedCosmetics : [...prev.unlockedCosmetics, id],
            equippedArrowColor: category === 'arrowColor' ? (id as ArrowColorId) : prev.equippedArrowColor,
            equippedBoardStyle: category === 'boardStyle' ? (id as BoardStyleId) : prev.equippedBoardStyle,
            equippedBoardTheme: category === 'boardTheme' ? (id as BoardThemeId) : prev.equippedBoardTheme,
          }));
          sound.playHint();
        } catch {
          showAdNotice(t.notices.purchaseError);
          void initializeCloudPlayer(progress).then((remote) => {
            if (remote) setProgress((current) => mergeCloudProgress(current, remote, current.hints !== progress.hints));
          });
        }
        return;
      }
      setProgress((prev) => {
        const isUnlocked = price === 0 || prev.unlockedCosmetics.includes(id);
        if (!isUnlocked && prev.coins < price) {
          return prev;
        }
        sound.playHint();
        const nextUnlocked = isUnlocked
          ? prev.unlockedCosmetics
          : [...prev.unlockedCosmetics, id];
        const nextCoins = isUnlocked ? prev.coins : prev.coins - price;
        return {
          ...prev,
          coins: nextCoins,
          unlockedCosmetics: nextUnlocked,
          equippedArrowColor:
            category === 'arrowColor'
              ? (id as ArrowColorId)
              : prev.equippedArrowColor,
          equippedBoardStyle:
            category === 'boardStyle'
              ? (id as BoardStyleId)
              : prev.equippedBoardStyle,
          equippedBoardTheme:
            category === 'boardTheme'
              ? (id as BoardThemeId)
              : prev.equippedBoardTheme,
        };
      });
    },
    [progress.cloudSync, progress.unlockedCosmetics, progress, showAdNotice, t.notices.purchaseError]
  );

  const handleSaveCustomLevel = useCallback((entry: CustomLevelEntry) => {
    setProgress((prev) => ({
      ...prev,
      customLevels: [
        entry,
        ...prev.customLevels.filter((item) => item.id !== entry.id),
      ].slice(0, 24),
    }));
  }, []);

  const handleDeleteCustomLevel = useCallback((id: string) => {
    setProgress((prev) => ({
      ...prev,
      customLevels: prev.customLevels.filter((item) => item.id !== id),
    }));
  }, []);

  const handleImportCustomCode = useCallback(
    (raw: string): PuzzleLevel | null => {
      const decoded = decodeCustomLevelCode(raw);
      if (!decoded) return null;
      const entry: CustomLevelEntry = {
        id: `imp_${Date.now()}`,
        title: decoded.title,
        width: decoded.level.width,
        height: decoded.level.height,
        arrows: decoded.level.arrows,
        createdAt: Date.now(),
        code: decoded.code,
      };
      setProgress((prev) => ({
        ...prev,
        customLevels: [
          entry,
          ...prev.customLevels.filter((x) => x.code !== decoded.code),
        ].slice(0, 24),
      }));
      return { ...decoded.level, customId: entry.id };
    },
    []
  );

  // Global keyboard shortcuts during play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (hintShopOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          sound.playClick();
          setHintShopOpen(false);
        }
        return;
      }
      if (screen !== 'PLAYING') return;
      const key = e.key.toLowerCase();

      if (overlay === 'NONE') {
        if (e.key === 'Escape') {
          e.preventDefault();
          sound.playClick();
          setOverlay('PAUSED');
        } else if (key === 'h') {
          e.preventDefault();
          handleHint();
        } else if (key === 'r') {
          e.preventDefault();
          sound.playClick();
          restartCurrent();
        } else if (key === 'm') {
          toggleMute();
        }
      } else if (overlay === 'PAUSED') {
        if (e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault();
          sound.playClick();
          setOverlay('NONE');
        }
      } else if (overlay === 'LEVEL_COMPLETE') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          sound.playClick();
          advanceNext();
        }
      } else if (overlay === 'GAME_OVER') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          sound.playClick();
          restartCurrent();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    advanceNext,
    handleHint,
    hintShopOpen,
    overlay,
    restartCurrent,
    screen,
    toggleMute,
  ]);

  const clearedCount = useMemo(
    () => level.arrows.length - arrows.length,
    [arrows.length, level.arrows.length]
  );

  const progressRatio = useMemo(
    () =>
      level.arrows.length > 0
        ? Math.min(1, Math.max(0, clearedCount / level.arrows.length))
        : 0,
    [clearedCount, level.arrows.length]
  );

  const progressPercent = useMemo(
    () => Math.round(progressRatio * 100),
    [progressRatio]
  );

  const isProgressComplete = progressPercent === 100;

  const tutorialTarget = useMemo<{
    id: string;
    tone: 'free' | 'stuck';
  } | null>(() => {
    if (
      screen !== 'PLAYING' ||
      overlay !== 'NONE' ||
      tutorialStep === 'NONE' ||
      arrows.length === 0
    ) {
      return null;
    }
    if (tutorialStep === 'STEP_CLEAR') {
      const freeArrow = findSmartHintArrow(
        arrows,
        level.pillars,
        level.width,
        level.height
      );
      return freeArrow ? { id: freeArrow.id, tone: 'free' } : null;
    }
    const existingStuck = stuckArrowIds.find((id) =>
      arrows.some((a) => a.id === id)
    );
    if (existingStuck) {
      return { id: existingStuck, tone: 'stuck' };
    }
    const blocked = arrows.find(
      (a) =>
        !checkArrowStatus(a, arrows, level.pillars, level.width, level.height, arrowOccupancyGrid)
          .free
    );
    return blocked ? { id: blocked.id, tone: 'stuck' } : null;
  }, [
    arrows,
    arrowOccupancyGrid,
    level.height,
    level.pillars,
    level.width,
    overlay,
    screen,
    stuckArrowIds,
    tutorialStep,
  ]);

  const boardFooterLeft = useMemo(
    () =>
      challengeMode === 'NO_HINTS' ? (
        <div className="inline-flex items-center gap-1.5 px-3 h-10 rounded-full bg-slate-200/80 text-slate-600 text-xs font-semibold">
          <Lock className="w-3.5 h-3.5" />
          <span>{t.hintsDisabledBadge}</span>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleHint}
            title={
              progress.hints > 0
                ? `${t.useHint} (${progress.hints} · H)`
                : t.hintShop
            }
            aria-label={
              progress.hints > 0
                ? `${t.useHint} (${progress.hints})`
                : t.hintShop
            }
            className="relative w-10 h-10 rounded-full bg-[#FFE600] hover:brightness-95 active:translate-y-px text-slate-950 flex items-center justify-center shadow-[0_3px_0_#D1B600,0_5px_12px_rgba(234,179,8,0.28)] transition-all cursor-pointer"
          >
            <Lightbulb className="w-5 h-5 stroke-[2.2]" />
            <span
              className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono-num font-bold leading-none flex items-center justify-center border-2 border-white shadow-xs ${
                progress.hints > 0
                  ? 'bg-slate-950 text-white'
                  : 'bg-violet-600 text-white'
              }`}
            >
              {progress.hints > 0 ? progress.hints : '+'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.unlockAndSyncMusic();
              sound.playClick();
              setHintShopOpen(true);
            }}
            title={t.hintShop}
            aria-label={t.hintShop}
            className="w-10 h-10 rounded-full bg-violet-600 hover:bg-violet-700 active:translate-y-px text-white flex items-center justify-center shadow-[0_3px_0_#4C1D95,0_5px_12px_rgba(109,40,217,0.24)] transition-all cursor-pointer"
          >
            <Plus className="w-5 h-5 stroke-[2.6]" />
          </button>
        </div>
      ),
    [challengeMode, handleHint, progress.hints, t.hintShop, t.hintsDisabledBadge, t.useHint]
  );

  const dismissTutorial = useCallback(() => {
    sound.playClick();
    setTutorialStep('NONE');
    setProgress((p) => (p.tutorialSeen ? p : { ...p, tutorialSeen: true }));
  }, []);

  if (screen === 'SPLASH') {
    return (
      <SplashScreen
        language={progress.language}
        onFinish={() => {
          if (loginRequired) {
            setScreen('PROFILE');
            return;
          }
          if (pendingNotificationRouteRef.current) {
            setHomeEntryAnim('from-splash');
            setScreen('HOME');
            return;
          }
          const sharedRaw = pendingSharedRawRef.current;
          if (sharedRaw) {
            pendingSharedRawRef.current = null;
            if (typeof window !== 'undefined' && window.history.replaceState) {
              window.history.replaceState(null, '', window.location.pathname);
            }
            const loaded = handleImportCustomCode(sharedRaw);
            if (loaded) {
              setPlayEntryAnim('slide-in');
              initBoardState(loaded, 'NONE');
              showAdNotice(t.notices.sharedLevelLoaded);
              return;
            }
          }
          setHomeEntryAnim('from-splash');
          setScreen('HOME');
          void admob.maybeShowAppOpen();
        }}
      />
    );
  }

  if (screen === 'HOME') {
    return (
      <HomeScreen
        progress={progress}
        removeAdsPrice={removeAdsPrice}
        paidPurchasesAvailable={paidPurchasesAvailable}
        iapBusy={iapBusy}
        entryAnim={homeEntryAnim}
        notificationRationaleOpen={notificationRationaleOpen}
        onEnableNotifications={() => { setNotificationRationaleOpen(false); void enableNotifications(); }}
        onDismissNotificationRationale={dismissNotificationRationale}
        statusNotice={adNotice}
        onPlayContinue={() => {
          setPlayEntryAnim('slide-in');
          startCampaignLevel(progress.unlockedLevel);
        }}
        onOpenLevels={() => {
          setLevelsEntryAnim('default');
          setScreen('LEVELS');
        }}
        onOpenDaily={() => setScreen('DAILY')}
        onOpenChallenges={() => setScreen('CHALLENGES')}
        onOpenCosmetics={() => setScreen('COSMETICS')}
        onOpenCoinStore={() => {
          setCoinStoreReturnTo('HOME');
          setScreen('COIN_STORE');
        }}
        onOpenStats={() => setScreen('STATS')}
        onOpenAchievements={() => setScreen(loginRequired ? 'PROFILE' : 'ACHIEVEMENTS')}
        onOpenProfile={() => setScreen('PROFILE')}
        onOpenSettings={() => {
          setAboutPage('main');
          setSettingsEntryAnim('from-parent');
          setReturnToScreen('HOME');
          setScreen('SETTINGS');
        }}
        onClaimDailyLogin={handleClaimDailyLogin}
        dailyClaiming={dailyClaiming}
        onPurchaseRemoveAds={() => {
          void handlePurchaseRemoveAds();
        }}
      />
    );
  }

  if (screen === 'LEVELS') {
    return (
      <LevelsScreen
        progress={progress}
        unlockAnim={pendingUnlockAnim}
        entryAnim={levelsEntryAnim}
        onConsumeUnlockAnim={() => setPendingUnlockAnim(null)}
        onStartLevel={(lvl) => {
          setPlayEntryAnim('from-levels');
          startCampaignLevel(lvl);
        }}
        onBack={() => {
          setHomeEntryAnim('from-sub');
          setScreen('HOME');
        }}
      />
    );
  }

  if (screen === 'DAILY') {
    return (
      <DailyChallengeScreen
        progress={progress}
        onPlayDaily={(dateKey) => startDailyChallenge(dateKey)}
        onBack={() => {
          setHomeEntryAnim('from-sub');
          setScreen('HOME');
        }}
      />
    );
  }

  if (screen === 'CHALLENGES') {
    return (
      <Suspense fallback={<PhoneShell><div className="flex-1 min-h-0" /></PhoneShell>}>
        <ChallengeModesScreen
          progress={progress}
          onStartChallenge={startChallengeLevel}
          onBack={() => {
            setHomeEntryAnim('from-sub');
            setScreen('HOME');
          }}
        />
      </Suspense>
    );
  }

  if (screen === 'COSMETICS') {
    return (
      <Suspense fallback={<PhoneShell><div className="flex-1 min-h-0" /></PhoneShell>}>
        <CosmeticsShopScreen
          progress={progress}
          onBuyOrEquipCosmetic={handleBuyOrEquipCosmetic}
          onOpenCoinStore={() => {
            setCoinStoreReturnTo('COSMETICS');
            setScreen('COIN_STORE');
          }}
          onBack={() => {
            setHomeEntryAnim('from-sub');
            setScreen('HOME');
          }}
        />
      </Suspense>
    );
  }

  if (screen === 'COIN_STORE') {
    return (
      <Suspense fallback={<PhoneShell><div className="flex-1 min-h-0" /></PhoneShell>}>
        <CoinStoreScreen
          progress={progress}
          packPrices={coinPackPrices}
          paidPurchasesAvailable={paidPurchasesAvailable}
          busyProductId={coinIapBusyId}
          statusNotice={adNotice}
          onPurchasePack={(productId) => {
            void handlePurchaseCoinPack(productId);
          }}
          onBack={() => {
            if (coinStoreReturnTo === 'HOME') {
              setHomeEntryAnim('from-sub');
            }
            setScreen(coinStoreReturnTo);
          }}
        />
      </Suspense>
    );
  }

  if (screen === 'EDITOR') {
    return (
      <Suspense fallback={<PhoneShell><div className="flex-1 min-h-0" /></PhoneShell>}>
        <PuzzleEditorScreen
          progress={progress}
          onPlayCustomLevel={startCustomLevel}
          onSaveCustomLevel={handleSaveCustomLevel}
          onDeleteCustomLevel={handleDeleteCustomLevel}
          onImportCustomCode={handleImportCustomCode}
          onBack={() => {
            setHomeEntryAnim('from-sub');
            setScreen('HOME');
          }}
        />
      </Suspense>
    );
  }

  if (screen === 'STATS') {
    return (
      <StatisticsScreen
        progress={progress}
        onBack={() => {
          setHomeEntryAnim('from-sub');
          setScreen('HOME');
        }}
      />
    );
  }

  if (screen === 'ACHIEVEMENTS') {
    return (
      <AchievementsScreen
        progress={progress}
        playerId={cloudPlayerId}
        onClaim={async (achievementId) => {
          const result = await claimCloudAchievement(achievementId);
          if (!result) return false;
          applyCloudWalletBalance(result.balance, result.revision);
          return true;
        }}
        onBack={() => {
          setHomeEntryAnim('from-sub');
          setScreen('HOME');
        }}
      />
    );
  }

  if (screen === 'GIVEAWAYS') {
    return (
      <GiveawaysScreen
        language={progress.language}
        playerId={cloudPlayerId}
        onSignIn={() => setScreen('PROFILE')}
        onClaim={(balance, revision) => applyCloudWalletBalance(balance, revision)}
        onBack={() => {
          setHomeEntryAnim('from-sub');
          setScreen('HOME');
        }}
      />
    );
  }

  if (screen === 'PROFILE') {
    return (
      <ProfileScreen
        progress={progress}
        onUpdateName={(name) =>
          setProgress((p) => ({ ...p, playerName: name, updatedAt: new Date().toISOString() }))
        }
        onLogoutCloudAccount={async () => {
          let playerId = cloudPlayerId;
          if (!playerId) {
            const synced = await initializeCloudPlayer({ ...cloudProgressRef.current, cloudSync: true });
            playerId = synced?.playerId ?? null;
          }
          const logoutTask = logoutCloudPlayer();
          clearLocalPlayerProgress();
          grantedCoinTokensRef.current = new Set();
          cloudWalletRevisionRef.current = -1;
          setCloudPlayerId(null);
          cloudPlayerIdRef.current = null;
          setAnalyticsConsent(false);
          storeCloudIdentityLinked(false);
          setProgress({ ...DEFAULT_PROGRESS, playerName: '', theme: loadGuestTheme(), hapticIntensity: loadGuestHapticIntensity(), cloudSync: false });
          await logoutTask;
        }}
        onDeleteCloudAccount={async () => {
          await deleteCloudAccount();
          clearLocalPlayerProgress();
          grantedCoinTokensRef.current = new Set();
          cloudWalletRevisionRef.current = -1;
          setCloudPlayerId(null);
          cloudPlayerIdRef.current = null;
          setAnalyticsConsent(false);
          storeCloudIdentityLinked(false);
          setProgress({ ...DEFAULT_PROGRESS, playerName: '', theme: loadGuestTheme(), hapticIntensity: loadGuestHapticIntensity(), cloudSync: false });
        }}
        cloudIdentityLinked={cloudIdentityLinked}
        loginRequired={loginRequired}
        onLoadAuthStatus={getCloudAuthStatus}
        onLoadLinkedAuth={getCloudIdentityInfo}
        usesPlayGames={usesPlayGamesSignIn()}
        playGamesLinked={hasPlayGamesSession()}
        onPlayGamesSignIn={handlePlayGamesSignIn}
        onSendEmailCode={handleEmailCodeSend}
        onConfirmEmailCode={handleEmailCodeConfirm}
        onBack={() => {
          setHomeEntryAnim('from-sub');
          setScreen('HOME');
        }}
      />
    );
  }

  if (screen === 'SETTINGS') {
    return (
      <SettingsScreen
        musicEnabled={progress.musicEnabled}
        muted={progress.muted}
        hapticIntensity={progress.hapticIntensity}
        fpsLimit={fpsLimit}
        theme={progress.theme}
        language={progress.language}
        adsRemoved={progress.adsRemoved}
        analyticsConsent={analyticsConsent}
        analyticsAvailable={Boolean(cloudPlayerId)}
        notificationPreferences={notificationPreferences}
        notificationDeviceStatus={notificationDeviceStatus}
        iapBusy={iapBusy}
        entryAnim={settingsEntryAnim}
        statusNotice={adNotice}
        onToggleMusic={toggleMusic}
        onToggleMute={toggleMute}
        onChangeHapticIntensity={handleChangeHapticIntensity}
        onChangeFpsLimit={handleChangeFpsLimit}
        onOpenTheme={() => setScreen('SETTINGS_THEME')}
        onOpenLanguage={() => setScreen('SETTINGS_LANGUAGE')}
        onOpenAbout={() => {
          setAboutPage('main');
          setScreen('SETTINGS_ABOUT');
        }}
        onRestorePurchases={() => {
          void handleRestorePurchases();
        }}
        onToggleAnalyticsConsent={() => {
          const playerId = cloudPlayerIdRef.current;
          if (!playerId) return;
          const next = !analyticsConsent;
          setAnalyticsConsent(next);
          void setCloudAnalyticsConsent(playerId, next).then((saved) => { if (!saved) setAnalyticsConsent(!next); });
        }}
        notificationRationaleOpen={notificationRationaleOpen}
        onRequestNotifications={() => setNotificationRationaleOpen(true)}
        onDismissNotificationRationale={dismissNotificationRationale}
        onEnableNotifications={() => { setNotificationRationaleOpen(false); void enableNotifications(); }}
        onDisableNotifications={() => { void disableNotifications(); }}
        onChangeNotificationPreference={changeNotificationPreference}
        onOpenAdPrivacyOptions={() => {
          void handleOpenAdPrivacyOptions();
        }}
        onShareApp={() => {
          void handleShareApp();
        }}
        onBack={() => {
          if (returnToScreen === 'HOME') {
            setHomeEntryAnim('from-sub');
          }
          setScreen(returnToScreen);
        }}
      />
    );
  }

  if (screen === 'SETTINGS_THEME') {
    return (
      <ThemeSettingsScreen
        theme={progress.theme}
        language={progress.language}
        onSelectTheme={handleSelectTheme}
        onBack={() => {
          setSettingsEntryAnim('from-sub');
          setScreen('SETTINGS');
        }}
      />
    );
  }

  if (screen === 'SETTINGS_LANGUAGE') {
    return (
      <LanguageSettingsScreen
        language={progress.language}
        onSelectLanguage={handleSelectLanguage}
        onBack={() => {
          setSettingsEntryAnim('from-sub');
          setScreen('SETTINGS');
        }}
      />
    );
  }

  if (screen === 'SETTINGS_ABOUT') {
    return (
      <AboutSettingsScreen
        language={progress.language}
        page={aboutPage}
        playerId={cloudPlayerId || null}
        onNavigate={setAboutPage}
        onShareApp={() => { void handleShareApp(); }}
        onBack={() => {
          const previous = getAboutBackPage(aboutPage);
          if (previous) setAboutPage(previous);
          else {
            setSettingsEntryAnim('from-sub');
            setScreen('SETTINGS');
          }
        }}
      />
    );
  }

  const currentBestMoves =
    !level.isDaily && !level.isCustom && challengeMode === 'NONE'
      ? progress.bestMovesByLevel[level.levelNumber]
      : undefined;

  const activeBoardTheme = getBoardThemeCosmetic(progress.equippedBoardTheme);
  const movesLeft = moveLimit !== null ? Math.max(0, moveLimit - moves) : null;
  const formattedTimer =
    timeLeftSec !== null
      ? `${Math.floor(timeLeftSec / 60)}:${String(timeLeftSec % 60).padStart(2, '0')}`
      : null;

  return (
    <PhoneShell showWaves={false}>
      {/* Gameplay surface styled by active board theme */}
      <div
        className={`flex-1 flex flex-col ${activeBoardTheme.playSurfaceClass} min-h-0 ${
          playEntryAnim === 'from-levels'
            ? 'animate-play-screen-enter'
            : playEntryAnim === 'slide-in'
              ? 'animate-screen-enter-right'
              : ''
        }`}
      >
        {/* Top Perimeter HUD */}
        <header
          className={`relative z-20 px-3.5 pt-3.5 pb-1.5 flex items-start justify-between gap-2 shrink-0 ${
            playEntryAnim === 'from-levels' ? 'animate-play-hud-enter' : ''
          }`}
        >
          {/* Left Stack: Glossy Pink Restart Circle + Hearts + Combo / Challenge Counter */}
          <div className="flex flex-col items-start gap-2">
            <button
              type="button"
              onClick={() => {
                sound.unlockAndSyncMusic();
                sound.playClick();
                restartCurrent();
              }}
              title="Restart (R)"
              aria-label="Restart level"
              className="w-9 h-9 rounded-full bg-gradient-to-b from-[#FF5D92] to-[#EE3A75] hover:brightness-105 active:translate-y-px text-white flex items-center justify-center shadow-[0_3px_0_#C7245A,0_5px_12px_rgba(238,58,117,0.28)] transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 stroke-[2.5]" />
            </button>

            <div className="flex items-center gap-1.5 flex-wrap">
              <div
                className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-[#6A4DF4] to-[#5B3EEB] text-white text-sm font-mono-num font-bold shadow-[0_2px_0_#462CC2]"
                aria-label={`Hearts: ${hearts} of ${MAX_HEARTS}`}
              >
                <Heart className="w-4 h-4 text-[#FF1E3C] fill-[#FF1E3C]" />
                <span>{hearts}</span>
              </div>

              <div
                key={combo}
                title="Consecutive clears combo"
                aria-label={`Combo: ${combo}x`}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-mono-num font-bold transition-colors ${
                  combo >= 5
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs animate-progress-label-pop'
                    : combo > 0
                      ? 'bg-amber-50 border border-amber-200 text-amber-700 animate-progress-label-pop'
                      : 'bg-slate-100 border border-slate-200 text-slate-400'
                }`}
              >
                <Flame
                  className={`w-3.5 h-3.5 ${
                    combo >= 5
                      ? 'text-yellow-100 fill-yellow-200'
                      : combo > 0
                        ? 'text-orange-500 fill-orange-500'
                        : 'text-slate-400'
                  }`}
                />
                <span>{combo}x</span>
              </div>

              {movesLeft !== null && (
                <div
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-mono-num font-bold border ${
                    movesLeft <= 3
                      ? 'bg-rose-50 border-rose-300 text-rose-600 animate-progress-label-pop'
                      : 'bg-violet-50 border-violet-200 text-violet-700'
                  }`}
                >
                  <Footprints className="w-3 h-3" />
                  <span>{t.movesLeftLabel(movesLeft)}</span>
                </div>
              )}

              {formattedTimer !== null && (
                <div
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-mono-num font-bold border ${
                    (timeLeftSec ?? 99) <= 10
                      ? 'bg-rose-50 border-rose-300 text-rose-600 animate-progress-label-pop'
                      : 'bg-amber-50 border-amber-200 text-amber-700'
                  }`}
                >
                  <Timer className="w-3 h-3" />
                  <span>{formattedTimer}</span>
                </div>
              )}
            </div>
          </div>

          {/* Center: Beveled Periwinkle Level Pill (opens Pause) */}
          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setOverlay('PAUSED');
              }}
              className="px-5 py-1.5 rounded-lg bg-[#768FCE] hover:brightness-105 active:translate-y-px font-display font-bold text-base text-white shadow-[0_3px_0_#5972B3] transition-all cursor-pointer whitespace-nowrap"
            >
              {level.isCustom
                ? level.title.slice(0, 14)
                : level.isDaily
                  ? t.dailyHeaderLabel(level.levelNumber)
                  : t.levelLabel(level.levelNumber)}
            </button>
            <span className="mt-1 text-[11px] font-mono-num text-slate-400">
              {challengeMode === 'NO_HINTS'
                ? `${t.hintsDisabledBadge} · ${arrows.length}/${level.arrows.length}`
                : `${t.difficulty[level.difficulty]} · ${arrows.length}/${level.arrows.length}`}
            </span>
          </div>

          {/* Right Stack: Pause Circle + Red Heart / Green +5 Badge */}
          <div className="flex flex-col items-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setOverlay('PAUSED');
              }}
              title={`${t.paused} (Esc)`}
              aria-label={t.paused}
              className="w-9 h-9 rounded-full bg-white hover:bg-slate-50 active:translate-y-px border border-slate-200 text-slate-700 flex items-center justify-center shadow-[0_3px_0_#CBD5E1,0_5px_10px_rgba(15,23,42,0.08)] transition-all cursor-pointer"
            >
              <Pause className="w-4 h-4 stroke-[2.4]" />
            </button>

            <button
              type="button"
              onClick={handleRefillHeart}
              title={
                hearts < MAX_HEARTS
                  ? progress.adsRemoved || !admob.isNative()
                    ? 'Refill hearts (20 coins)'
                    : 'Watch ad to restore hearts'
                  : 'Hearts full'
              }
              aria-label="Heart boost"
              className="flex flex-col items-center gap-0.5 cursor-pointer group"
            >
              <Heart className="w-5 h-5 text-[#EF1A2D] fill-[#EF1A2D] group-hover:scale-105 transition-transform" />
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#16B926] text-white text-[10px] font-mono-num font-bold leading-none shadow-xs">
                {progress.adsRemoved ? (
                  <>
                    <Coins className="w-2.5 h-2.5" />
                    <span>20</span>
                  </>
                ) : (
                  <>
                    <Clapperboard className="w-2.5 h-2.5" />
                    <span>+5</span>
                  </>
                )}
              </span>
            </button>
          </div>
        </header>

        {/* Level Progress Bar directly below Main HUD */}
        <div
          className={`relative z-20 px-4 pb-1.5 flex items-center gap-2.5 shrink-0 ${
            playEntryAnim === 'from-levels' ? 'animate-play-hud-enter' : ''
          }`}
        >
          <div
            role="progressbar"
            aria-label="Level completion progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPercent}
            className={`relative flex-1 h-2 rounded-full bg-slate-100 border overflow-hidden transition-colors duration-200 ${
              isProgressComplete
                ? 'animate-progress-celebrate border-emerald-400'
                : 'border-slate-200'
            }`}
          >
            <div
              className="h-full w-full origin-left bg-gradient-to-r from-violet-500 via-sky-500 to-emerald-500 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{ transform: `scaleX(${progressRatio})` }}
            />
            {isProgressComplete && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/85 to-transparent animate-progress-shimmer"
              />
            )}
          </div>
          <span
            className={`font-mono-num text-xs w-9 text-right shrink-0 transition-colors duration-200 ${
              isProgressComplete
                ? 'text-emerald-600 font-semibold animate-progress-label-pop'
                : 'text-slate-500'
            }`}
          >
            {progressPercent}%
          </span>
        </div>

        {/* Playfield with Customized Animated Arrows */}
        <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-2 pb-3 min-h-0">
          <div
            className={`w-full h-full flex items-center justify-center min-h-0 ${
              playEntryAnim === 'from-levels' ? 'animate-play-board-enter' : ''
            }`}
          >
            <ArrowBoard
              width={level.width}
              height={level.height}
              arrows={arrows}
              pillars={level.pillars}
              flyingArrows={flyingArrows}
              blockedAnims={blockedAnims}
              particles={particles}
              hintArrowId={hintArrowId}
              stuckArrowIds={stuckArrowIds}
              tutorialArrowId={tutorialTarget?.id ?? null}
              tutorialTone={tutorialTarget?.tone ?? 'free'}
              boardShakeAt={boardShakeAt}
              onArrowClick={handleArrowClick}
              interactive={overlay === 'NONE' && !hintShopOpen}
              maxBoardPx={400}
              arrowColorId={progress.equippedArrowColor}
              boardStyleId={progress.equippedBoardStyle}
              boardThemeId={progress.equippedBoardTheme}
              fpsLimit={fpsLimit}
              footerLeft={boardFooterLeft}
            />
          </div>

          {/* Non-intrusive Interactive Level 1 Tutorial Coach */}
          {overlay === 'NONE' && !hintShopOpen && (
            <TutorialCoach
              step={tutorialStep}
              language={progress.language}
              onNext={() => {
                sound.playClick();
                setTutorialStep('STEP_STUCK');
              }}
              onBack={() => {
                sound.playClick();
                setTutorialStep('STEP_CLEAR');
              }}
              onSkip={dismissTutorial}
              onFinish={dismissTutorial}
            />
          )}
        </main>
      </div>

      {/* Modals & Completion Screens inside PhoneShell */}
      <GameModals
        overlay={overlay}
        language={progress.language}
        levelNumber={level.levelNumber}
        difficulty={level.difficulty}
        isDaily={level.isDaily}
        isCustom={level.isCustom}
        challengeMode={challengeMode}
        gameOverReason={gameOverReason}
        challengeBonusCoins={challengeBonusEarned}
        moves={moves}
        bestMoves={currentBestMoves}
        isNewBestMoves={isNewBestMoves}
        earnedStars={earnedStars}
        coins={progress.coins}
        canReplayTutorial={
          !level.isDaily &&
          !level.isCustom &&
          challengeMode === 'NONE' &&
          level.levelNumber === 1
        }
        adLoading={adLoading}
        bonusCoinsClaimed={bonusCoinsClaimed}
        onReplayTutorial={() => {
          sound.playClick();
          setOverlay('NONE');
          setTutorialStep('STEP_CLEAR');
        }}
        onResume={() => {
          sound.playClick();
          setOverlay('NONE');
        }}
        onRestart={() => {
          sound.playClick();
          restartCurrent();
        }}
        onNextLevel={() => {
          sound.playClick();
          void advanceNext();
        }}
        onWatchAdRevive={handleWatchAdRevive}
        onWatchAdBonusCoins={handleWatchAdBonusCoins}
        onOpenLevels={() => {
          clearScheduledTimeouts();
          sound.playClick();
          setOverlay('NONE');
          setLevelsEntryAnim('from-play');
          setScreen(level.isCustom ? 'EDITOR' : 'LEVELS');
        }}
        onOpenSettings={() => {
          sound.playClick();
          setOverlay('NONE');
          setAboutPage('main');
          setSettingsEntryAnim('from-parent');
          setReturnToScreen('PLAYING');
          setScreen('SETTINGS');
        }}
        onMainMenu={() => {
          clearScheduledTimeouts();
          sound.playClick();
          setOverlay('NONE');
          setHomeEntryAnim('from-sub');
          setScreen('HOME');
        }}
      />

      <HintShopModal
        open={hintShopOpen}
        language={progress.language}
        coins={progress.coins}
        hints={progress.hints}
        canUseHintNow={overlay === 'NONE' && challengeMode !== 'NO_HINTS'}
        adLoading={adLoading}
        onBuyHints={handleBuyHints}
        onWatchAdHint={handleWatchAdHint}
        onOpenCoinStore={() => {
          sound.playClick();
          setHintShopOpen(false);
          setCoinStoreReturnTo('PLAYING');
          setScreen('COIN_STORE');
        }}
        onUseHintNow={() => {
          setHintShopOpen(false);
          if (progress.hints <= 0 || challengeMode === 'NO_HINTS') return;
          const smart = findSmartHintArrow(
            arrows,
            level.pillars,
            level.width,
            level.height
          );
          if (!smart) return;
          if (hintArrowId === smart.id) {
            sound.playHint();
            return;
          }
          sound.playHint();
          setHintsUsed((h) => h + 1);
          setHintArrowId(smart.id);
          setProgress((p) => ({ ...p, hints: Math.max(0, p.hints - 1) }));
        }}
        onClose={() => {
          sound.playClick();
          setHintShopOpen(false);
        }}
      />

      {adNotice && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-xl bg-slate-900/95 text-white text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {adNotice}
        </div>
      )}
    </PhoneShell>
  );
}
