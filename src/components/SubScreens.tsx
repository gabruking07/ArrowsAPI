import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Code,
  Crown,
  BookOpen,
  ExternalLink,
  FileText,
  Flame,
  Gauge,
  Gift,
  Globe,
  Grid,
  Info,
  Lightbulb,
  Lock,
  LoaderCircle,
  LogOut,
  Mail,
  Monitor,
  Moon,
  Music,
  Palette,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  Smartphone,
  Star,
  Sun,
  Target,
  Trash2,
  Trophy,
  User,
  Volume2,
  X,
} from 'lucide-react';
import {
  DAILY_CHALLENGE_START_DATE,
  formatDateKey,
  getDailyDayNumber,
  getDailyStreak,
  getDaysInMonth,
  getDifficultyForNumber,
  getFirstWeekdayOfMonth,
  getLoginStreakStatus,
  getTodayDateKey,
  isDailyChallengeDateAvailable,
  parseDateKey,
} from '../game/puzzleGenerator';
import { getTranslations } from '../game/i18n';
import { claimCloudGiveaway, getCloudAchievements, getCloudGiveawayEntries, getCloudGiveaways, joinCloudGiveaway, type CloudAchievement, type CloudGiveaway, type CloudGiveawayEntry } from '../game/cloud';
import type { CloudAuthStatus, CloudIdentityInfo } from '../game/cloud';
import { sound } from '../game/sound';
import type { NotificationDeviceStatus, NotificationPreferences, NotificationPreferenceKey } from '../game/notifications/NotificationTypes';
import {
  AppLanguage,
  AppTheme,
  DAILY_STREAK_REWARDS,
  FpsLimit,
  HapticIntensity,
  LevelUnlockAnimation,
  SavedProgress,
  TOTAL_LEVELS,
} from '../game/types';
import { PhoneShell } from './PhoneShell';

const PRIVACY_POLICY_URL =
  (import.meta.env.VITE_PRIVACY_POLICY_URL as string | undefined)?.trim() || '';

const PORTFOLIO_DISPLAY_URL = 'www.kenoratech.com';
const PORTFOLIO_HREF = 'https://www.kenoratech.com/';

const PortfolioPreviewBox: React.FC<{
  language: AppLanguage;
  onClose: () => void;
}> = ({ language, onClose }) => {
  const t = getTranslations(language);
  const [frameLoaded, setFrameLoaded] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setFrameLoaded(true), 2800);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Raj Patel Portfolio"
      className="absolute inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] flex items-center justify-center p-5"
    >
      <div className="w-full max-w-[332px] h-[390px] rounded-2xl bg-white dark:bg-slate-900 border border-violet-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col">
        <div className="h-11 px-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/70 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <Globe className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />
            <span className="text-[11px] font-mono-num font-medium text-slate-700 dark:text-slate-200 truncate">
              {PORTFOLIO_DISPLAY_URL}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <a
              href={PORTFOLIO_HREF}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t.openPortfolio}
              title={t.openPortfolio}
              className="w-7 h-7 rounded-full text-slate-500 hover:text-violet-700 dark:text-slate-400 dark:hover:text-violet-300 hover:bg-violet-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              aria-label={t.close}
              className="w-7 h-7 rounded-full text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative flex-1 min-h-0 bg-white dark:bg-slate-950">
          {!frameLoaded && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/85 dark:bg-slate-950/85 z-10">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.loadingPage}
              </span>
            </div>
          )}
          <iframe
            src={PORTFOLIO_HREF}
            title="Raj Patel Portfolio"
            onLoad={() => setFrameLoaded(true)}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            referrerPolicy="no-referrer"
            className="w-full h-full border-0 bg-white"
          />
        </div>

        <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            {t.developedBy}
          </span>
          <a
            href={PORTFOLIO_HREF}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-semibold shrink-0 transition-colors"
          >
            <span>{t.openPortfolio}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
};

interface SubHeaderProps {
  title: string;
  onBack: () => void;
  hideBack?: boolean;
  rightSlot?: React.ReactNode;
}

const SubHeader: React.FC<SubHeaderProps> = ({ title, onBack, hideBack, rightSlot }) => (
  <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3 shrink-0">
    {hideBack ? <span className="w-9" /> : (
      <button
        type="button"
        onClick={() => {
          sound.unlockAndSyncMusic();
          sound.playClick();
          onBack();
        }}
        aria-label="Back"
        className="w-9 h-9 -ml-1.5 rounded-full text-slate-700 dark:text-slate-200 hover:bg-violet-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-5 h-5" />
      </button>
    )}
    <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white tracking-tight">
      {title}
    </h2>
    <div className="min-w-[36px] flex justify-end">{rightSlot}</div>
  </div>
);

function getCompletedLevelCount(progress: SavedProgress): number {
  return Object.values(progress.starsByLevel).filter((s) => s > 0).length;
}

function getTotalStars(progress: SavedProgress): number {
  return Object.values(progress.starsByLevel).reduce((acc, s) => acc + s, 0);
}

function getBestMovesEver(progress: SavedProgress): number | null {
  const vals = Object.values(progress.bestMovesByLevel).filter((v) => v > 0);
  if (vals.length === 0) return null;
  return Math.min(...vals);
}

const ArrowsEmblem: React.FC<{ size?: 'lg' | 'md' }> = ({ size = 'lg' }) => {
  const box = size === 'lg' ? 'w-28 h-28' : 'w-24 h-24';
  return (
    <div className={`relative ${box} flex items-center justify-center`}>
      <img
        src="/assets/arrows/app-icon.png"
        alt="Arrows Logic Escape logo"
        referrerPolicy="no-referrer"
        className="relative z-10 w-20 h-20 object-contain"
      />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                               SPLASH SCREEN                                */
/* -------------------------------------------------------------------------- */

interface SplashScreenProps {
  language: AppLanguage;
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  language,
  onFinish,
}) => {
  const [showPublisher, setShowPublisher] = useState(true);
  const t = getTranslations(language);

  useEffect(() => {
    const publisherTimer = window.setTimeout(() => setShowPublisher(false), 650);
    const finishTimer = window.setTimeout(onFinish, 2000);
    return () => {
      window.clearTimeout(publisherTimer);
      window.clearTimeout(finishTimer);
    };
  }, [onFinish]);

  return (
    <PhoneShell showWaves={false}>
      <div
        onClick={onFinish}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onFinish();
        }}
        className="flex-1 flex flex-col items-center justify-center px-8 gap-5 cursor-pointer bg-[#01011E] text-white"
      >
        {showPublisher ? (
          <div className="flex flex-col items-center gap-2 text-center animate-splash-fade-in">
            <span className="font-display text-lg font-semibold tracking-tight text-slate-100">
              KenoraTech
            </span>
            <span className="text-[10px] font-medium tracking-[0.16em] text-slate-400">
              PRESENTS
            </span>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center animate-splash-fade-in">
            <img
              src="/assets/arrows/app-icon.png"
              alt=""
              aria-hidden="true"
              className="w-24 h-24 object-contain"
            />
            <h1 className="font-display text-xl font-bold tracking-tight leading-tight mt-1">
              ARROWS
            </h1>
            <p className="mt-2 text-xs font-medium text-indigo-200">
              LOGIC ESCAPE
            </p>
            <p className="mt-2 text-[10px] font-medium text-slate-400">
              THINK. UNBLOCK. ESCAPE.
            </p>
            <div
              role="progressbar"
              aria-label={t.loading}
              aria-valuetext={t.loading}
              className="relative w-28 h-4 mt-2 overflow-hidden"
            >
              <div className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-slate-700" />
              <div className="absolute left-0 top-0 h-4 w-4 text-violet-400 animate-splash-arrow">
                <ArrowRight className="h-4 w-4 stroke-[2.5] drop-shadow-[0_0_5px_rgba(139,92,246,0.85)]" />
              </div>
            </div>
            <span className="mt-0.5 text-xs font-medium text-slate-200">
              {t.loading}
            </span>
          </div>
        )}
      </div>
    </PhoneShell>
  );
};

/* -------------------------------------------------------------------------- */
/*                                 HOME SCREEN                                */
/* -------------------------------------------------------------------------- */

interface HomeScreenProps {
  progress: SavedProgress;
  removeAdsPrice: string;
  iapBusy: boolean;
  entryAnim?: 'from-splash' | 'from-sub';
  aboutOpen?: boolean;
  portfolioOpen?: boolean;
  statusNotice?: string | null;
  onSetAboutOpen?: (open: boolean) => void;
  onSetPortfolioOpen?: (open: boolean) => void;
  onPlayContinue: () => void;
  onOpenLevels: () => void;
  onOpenDaily: () => void;
  onOpenChallenges: () => void;
  onOpenCosmetics: () => void;
  onOpenCoinStore: () => void;
  onOpenStats: () => void;
  onOpenAchievements: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onClaimDailyLogin: () => void;
  dailyClaiming: boolean;
  onPurchaseRemoveAds: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  progress,
  removeAdsPrice,
  iapBusy,
  entryAnim = 'from-splash',
  aboutOpen,
  portfolioOpen,
  statusNotice = null,
  onSetAboutOpen,
  onSetPortfolioOpen,
  onPlayContinue,
  onOpenLevels,
  onOpenDaily,
  onOpenChallenges,
  onOpenCosmetics,
  onOpenCoinStore,
  onOpenStats,
  onOpenAchievements,
  onOpenProfile,
  onOpenSettings,
  onClaimDailyLogin,
  dailyClaiming,
  onPurchaseRemoveAds,
}) => {
  const [localAbout, setLocalAbout] = useState(false);
  const [localPortfolio, setLocalPortfolio] = useState(false);
  const showAbout = aboutOpen ?? localAbout;
  const showPortfolio = portfolioOpen ?? localPortfolio;
  const setShowPortfolio = (open: boolean) => {
    setLocalPortfolio(open);
    onSetPortfolioOpen?.(open);
  };
  const setShowAbout = (open: boolean) => {
    setLocalAbout(open);
    onSetAboutOpen?.(open);
    if (!open) {
      setShowPortfolio(false);
    }
  };
  const [streakPulseKey, setStreakPulseKey] = useState<number>(0);
  const prevStreakCountRef = useRef<number>(progress.loginStreakCount);
  const t = getTranslations(progress.language);
  const streakStatus = getLoginStreakStatus(
    progress.loginStreakCount,
    progress.lastLoginClaimDate
  );

  useEffect(() => {
    if (progress.loginStreakCount > prevStreakCountRef.current) {
      setStreakPulseKey((k) => k + 1);
    }
    prevStreakCountRef.current = progress.loginStreakCount;
  }, [progress.loginStreakCount]);

  useEffect(() => {
    if (streakPulseKey === 0) return;
    const timer = window.setTimeout(() => setStreakPulseKey(0), 1100);
    return () => window.clearTimeout(timer);
  }, [streakPulseKey]);

  const handleAction = (fn: () => void) => {
    sound.unlockAndSyncMusic();
    sound.playClick();
    fn();
  };

  return (
    <PhoneShell>
      <div
        className={`flex-1 flex flex-col min-h-0 ${
          entryAnim === 'from-sub'
            ? 'animate-screen-enter-left'
            : 'animate-screen-enter-up'
        }`}
      >
        {/* Top Row: Profile Avatar (Left) + Coins (Right) */}
      <div className="flex items-center justify-between px-5 pt-5 shrink-0">
        <button
          type="button"
          onClick={() => handleAction(onOpenProfile)}
          aria-label={t.profile}
          title={t.profile}
          className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 hover:from-violet-400 hover:to-indigo-500 text-white flex items-center justify-center shadow-[0_6px_16px_rgba(109,40,217,0.28)] transition-all cursor-pointer"
        >
          <User className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => handleAction(onOpenCoinStore)}
          aria-label={`${t.coinStoreTitle} — ${progress.coins.toLocaleString(t.localeCode)} ${t.coinsLabel}`}
          className="h-9 pl-3 pr-2 rounded-full bg-amber-50/90 dark:bg-amber-950/40 hover:bg-amber-100/90 dark:hover:bg-amber-900/50 border border-amber-200/80 dark:border-amber-800/60 shadow-xs inline-flex items-center gap-1.5 text-sm font-mono-num font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <Coins className="w-4 h-4 text-amber-500 shrink-0" />
          <span>{progress.coins.toLocaleString(t.localeCode)}</span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t.coinsLabel}
          </span>
          <span className="ml-0.5 w-4 h-4 rounded-full bg-amber-500 text-white inline-flex items-center justify-center shrink-0">
            <Plus className="w-2.5 h-2.5 stroke-[3]" />
          </span>
        </button>
      </div>

      {/* Center Logo, 7-Day Streak & Menu Stack */}
      <div className="flex-1 min-h-0 overflow-y-auto px-5">
        <div className="min-h-full flex flex-col items-center justify-center gap-3.5 py-2">
          <div className="flex flex-col items-center gap-1 text-center">
            <ArrowsEmblem size="md" />
            <h1 className="font-display text-[26px] font-bold tracking-tight text-slate-950 dark:text-white text-balance leading-tight">
              Arrows Logic Escape
            </h1>
          </div>

          {/* 7-Day Daily Login Streak Card */}
          <section
            aria-label={t.dailyStreak}
            className="w-full rounded-2xl bg-white/95 dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-[0_6px_18px_rgba(91,33,182,0.06)] p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="relative inline-flex items-center justify-center w-4 h-4 shrink-0">
                  {streakPulseKey > 0 && (
                    <span
                      key={`halo-${streakPulseKey}`}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full bg-amber-400/55 animate-streak-halo"
                    />
                  )}
                  <Flame
                    key={`flame-${streakPulseKey}`}
                    className={`relative w-4 h-4 text-orange-500 fill-orange-500 ${
                      streakPulseKey > 0
                        ? 'animate-streak-flame'
                        : streakStatus.currentStreak >= 2
                          ? 'drop-shadow-[0_0_4px_rgba(249,115,22,0.35)]'
                          : ''
                    }`}
                  />
                </span>
                <span className="font-display text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                  {t.dailyStreak}
                </span>
                <span
                  aria-hidden="true"
                  className="text-slate-300 dark:text-slate-600 text-xs"
                >
                  ·
                </span>
                <span
                  key={`count-${streakPulseKey}`}
                  className={`text-xs font-mono-num text-slate-500 dark:text-slate-400 truncate ${
                    streakPulseKey > 0
                      ? 'text-orange-600 dark:text-amber-300 font-semibold animate-progress-label-pop'
                      : ''
                  }`}
                >
                  {streakStatus.currentStreak > 0
                    ? t.dayShort(streakStatus.currentStreak)
                    : t.dayCycle(1)}
                </span>
              </div>

              {streakStatus.claimedToday ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0">
                  <Check className="w-3.5 h-3.5" />
                  <span>{t.claimed}</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onClaimDailyLogin}
                  disabled={dailyClaiming}
                  aria-busy={dailyClaiming}
                  className="h-7 px-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 active:scale-[0.98] text-white text-xs font-mono-num font-bold shadow-xs inline-flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-70 disabled:cursor-wait"
                >
                  {dailyClaiming ? (
                    <><LoaderCircle className="w-3 h-3 animate-spin" /><span>{t.wait}</span></>
                  ) : (
                    <>
                      <Coins className="w-3 h-3" />
                      <span>{t.claimPlus(streakStatus.todayReward)}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="grid grid-cols-7 gap-1 mt-2">
              {DAILY_STREAK_REWARDS.map((reward, idx) => {
                const dayNum = idx + 1;
                const isClaimed = streakStatus.claimedToday
                  ? dayNum <= streakStatus.activeCycleDay
                  : dayNum < streakStatus.activeCycleDay;
                const isTodayReady =
                  !streakStatus.claimedToday &&
                  dayNum === streakStatus.activeCycleDay;

                if (isTodayReady) {
                  return (
                    <button
                      key={dayNum}
                      type="button"
                      onClick={onClaimDailyLogin}
                      disabled={dailyClaiming}
                      aria-busy={dailyClaiming}
                      aria-label={t.claimPlus(reward)}
                      className="py-1.5 px-0.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-400 dark:border-amber-500 flex flex-col items-center justify-center gap-0.5 shadow-xs hover:brightness-95 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                    >
                      <span className="text-[10px] font-mono-num font-bold text-amber-800 dark:text-amber-300 leading-none">
                        D{dayNum}
                      </span>
                      <Coins className="w-3 h-3 text-amber-500 my-0.5" />
                      <span className="text-[10px] font-mono-num font-bold text-amber-900 dark:text-amber-200 leading-none">
                        +{reward}
                      </span>
                    </button>
                  );
                }

                return (
                  <div
                    key={dayNum}
                    className={`py-1.5 px-0.5 rounded-xl border flex flex-col items-center justify-center gap-0.5 ${
                      isClaimed
                        ? 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60'
                        : 'bg-slate-50/90 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-800'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-mono-num font-semibold leading-none ${
                        isClaimed
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      D{dayNum}
                    </span>
                    {isClaimed ? (
                      <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400 my-0.5" />
                    ) : dayNum === 7 ? (
                      <Crown className="w-3 h-3 text-amber-400 my-0.5" />
                    ) : (
                      <Coins className="w-3 h-3 text-slate-300 dark:text-slate-600 my-0.5" />
                    )}
                    <span
                      className={`text-[10px] font-mono-num font-semibold leading-none ${
                        isClaimed
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : dayNum === 7
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      +{reward}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="w-full flex flex-col gap-2.5">
            {/* Primary Play Pill */}
            <button
              type="button"
              onClick={() => handleAction(onPlayContinue)}
              className="w-full h-12 rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 hover:brightness-105 active:scale-[0.99] text-white font-display font-bold text-lg shadow-[0_12px_26px_rgba(109,40,217,0.32)] inline-flex items-center justify-center gap-2.5 transition-all cursor-pointer"
            >
              <Play className="w-5 h-5 fill-white" />
              <span>{t.play}</span>
            </button>

            {/* Menu Pill Buttons */}
            <button
              type="button"
              onClick={() => handleAction(onOpenLevels)}
              className="w-full h-11 px-5 rounded-full bg-gradient-to-b from-white to-violet-50/80 dark:from-slate-900 dark:to-slate-900 hover:to-violet-100/70 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.06)] flex items-center gap-3.5 transition-all cursor-pointer"
            >
              <Grid className="w-5 h-5 text-indigo-700 dark:text-violet-400 shrink-0" />
              <span className="font-display font-semibold text-base text-slate-800 dark:text-slate-100">
                {t.levels}
              </span>
              <span className="ml-auto text-xs font-mono-num text-slate-400 dark:text-slate-500">
                {getCompletedLevelCount(progress)}/{TOTAL_LEVELS}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenDaily)}
              className="w-full h-11 px-5 rounded-full bg-gradient-to-b from-white to-violet-50/80 dark:from-slate-900 dark:to-slate-900 hover:to-violet-100/70 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.06)] flex items-center gap-3.5 transition-all cursor-pointer"
            >
              <Calendar className="w-5 h-5 text-slate-700 dark:text-indigo-400 shrink-0" />
              <span className="font-display font-semibold text-base text-slate-800 dark:text-slate-100">
                {t.daily}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenChallenges)}
              className="w-full h-11 px-5 rounded-full bg-gradient-to-b from-white to-violet-50/80 dark:from-slate-900 dark:to-slate-900 hover:to-violet-100/70 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.06)] flex items-center gap-3.5 transition-all cursor-pointer"
            >
              <Target className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
              <span className="font-display font-semibold text-base text-slate-800 dark:text-slate-100">
                {t.challengesTitle}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenCosmetics)}
              className="w-full h-11 px-5 rounded-full bg-gradient-to-b from-white to-violet-50/80 dark:from-slate-900 dark:to-slate-900 hover:to-violet-100/70 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.06)] flex items-center gap-3.5 transition-all cursor-pointer"
            >
              <Palette className="w-5 h-5 text-violet-600 dark:text-violet-400 shrink-0" />
              <span className="font-display font-semibold text-base text-slate-800 dark:text-slate-100">
                {t.cosmeticsTitle}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenCoinStore)}
              className="w-full h-11 px-5 rounded-full bg-gradient-to-b from-white to-amber-50/70 dark:from-slate-900 dark:to-slate-900 hover:to-amber-100/60 dark:hover:bg-slate-800 border border-amber-200/80 dark:border-amber-800/50 shadow-[0_6px_16px_rgba(245,158,11,0.08)] flex items-center gap-3.5 transition-all cursor-pointer"
            >
              <Coins className="w-5 h-5 text-amber-500 shrink-0" />
              <span className="font-display font-semibold text-base text-slate-800 dark:text-slate-100">
                {t.coinStoreTitle}
              </span>
              <span className="ml-auto text-xs font-mono-num font-bold text-amber-700 dark:text-amber-300">
                ₹19+
              </span>
            </button>

            <button
              type="button"
              disabled
              aria-label={`${t.editorTitle} - Coming soon`}
              className="w-full h-11 px-5 rounded-full bg-gradient-to-b from-white to-violet-50/80 dark:from-slate-900 dark:to-slate-900 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.06)] flex items-center gap-3.5 opacity-70 cursor-not-allowed"
            >
              <Pencil className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-display font-semibold text-base text-slate-800 dark:text-slate-100">
                {t.editorTitle}
              </span>
              <span className="ml-auto rounded-full bg-violet-100 dark:bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-violet-700 dark:text-violet-300 whitespace-nowrap">
                Coming soon
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenStats)}
              className="w-full h-11 px-5 rounded-full bg-gradient-to-b from-white to-violet-50/80 dark:from-slate-900 dark:to-slate-900 hover:to-violet-100/70 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.06)] flex items-center gap-3.5 transition-all cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="w-5 h-5 text-indigo-700 dark:text-sky-400 shrink-0 fill-current"
              >
                <rect x="3" y="13" width="4" height="8" rx="1" />
                <rect x="10" y="9" width="4" height="12" rx="1" />
                <rect x="17" y="4" width="4" height="17" rx="1" />
              </svg>
              <span className="font-display font-semibold text-base text-slate-800 dark:text-slate-100">
                {t.statistics}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleAction(onOpenAchievements)}
              className="w-full h-11 px-5 rounded-full bg-gradient-to-b from-white to-violet-50/80 dark:from-slate-900 dark:to-slate-900 hover:to-violet-100/70 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.06)] flex items-center gap-3.5 transition-all cursor-pointer"
            >
              <Trophy className="w-5 h-5 text-amber-500 shrink-0" />
              <span className="font-display font-semibold text-base text-slate-800 dark:text-slate-100">
                {t.achievements}
              </span>
            </button>

            <button
              type="button"
              disabled
              aria-label={`${t.giveaways} - Coming soon`}
              className="w-full h-11 px-5 rounded-full bg-gradient-to-b from-white to-violet-50/80 dark:from-slate-900 dark:to-slate-900 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.06)] flex items-center gap-3.5 opacity-70 cursor-not-allowed"
            >
              <Gift className="w-5 h-5 text-fuchsia-600 dark:text-fuchsia-400 shrink-0" />
              <span className="font-display font-semibold text-base text-slate-800 dark:text-slate-100">{t.giveaways}</span>
              <span className="ml-auto rounded-full bg-violet-100 dark:bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-violet-700 dark:text-violet-300 whitespace-nowrap">
                Coming soon
              </span>
            </button>

            {!progress.adsRemoved && (
              <button
                type="button"
                disabled={iapBusy}
                onClick={() => handleAction(onPurchaseRemoveAds)}
                className="w-full h-11 px-5 rounded-full bg-gradient-to-r from-amber-50 to-orange-50/90 dark:from-amber-950/35 dark:to-orange-950/30 hover:brightness-95 disabled:opacity-60 border border-amber-200/90 dark:border-amber-800/60 shadow-[0_6px_16px_rgba(245,158,11,0.1)] flex items-center gap-3.5 transition-all cursor-pointer"
              >
                <ShieldCheck className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="font-display font-semibold text-base text-slate-800 dark:text-slate-100 whitespace-nowrap">
                  {t.removeAds}
                </span>
                <span className="ml-auto text-xs font-mono-num font-bold text-amber-700 dark:text-amber-300 whitespace-nowrap">
                  {iapBusy ? '...' : removeAdsPrice}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom 3 Circular Utility Buttons */}
      <div className="flex items-center justify-center gap-5 pb-7 pt-2">
        <button
          type="button"
          onClick={() => handleAction(onOpenSettings)}
          aria-label={t.settings}
          title={t.settings}
          className="w-11 h-11 rounded-full bg-white/95 dark:bg-slate-900 hover:bg-violet-50 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.08)] text-indigo-800 dark:text-violet-300 flex items-center justify-center transition-colors cursor-pointer"
        >
          <Settings className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => handleAction(onOpenAchievements)}
          aria-label={t.achievements}
          title={t.achievements}
          className="w-11 h-11 rounded-full bg-white/95 dark:bg-slate-900 hover:bg-violet-50 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.08)] text-indigo-800 dark:text-violet-300 flex items-center justify-center transition-colors cursor-pointer"
        >
          <Star className="w-5 h-5 fill-indigo-800 dark:fill-violet-300" />
        </button>
        <button
          type="button"
          onClick={() => handleAction(() => setShowAbout(true))}
          aria-label={t.aboutArrows}
          title={t.aboutArrows}
          className="w-11 h-11 rounded-full bg-white/95 dark:bg-slate-900 hover:bg-violet-50 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.08)] text-indigo-800 dark:text-violet-300 flex items-center justify-center transition-colors cursor-pointer"
        >
          <Info className="w-5 h-5" />
        </button>
      </div>
      </div>

      {/* Inline About Popover inside frame */}
      {showAbout && (
        <div className="absolute inset-0 z-40 bg-slate-950/35 backdrop-blur-[2px] flex items-center justify-center p-6">
          <div className="w-full rounded-3xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 p-6 shadow-2xl flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                {t.aboutArrows}
              </h3>
              <button
                type="button"
                onClick={() => setShowAbout(false)}
                aria-label={t.close}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {t.aboutBody}
            </p>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setShowPortfolio(true);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-violet-50/90 dark:bg-slate-800/80 hover:bg-violet-100/80 dark:hover:bg-slate-800 border border-violet-200/80 dark:border-slate-700 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-violet-800 dark:text-violet-300">
                  {t.developedBy}
                </div>
                <div className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 truncate">
                  {PORTFOLIO_DISPLAY_URL}
                </div>
              </div>
              <ExternalLink className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => setShowAbout(false)}
              className="mt-1 w-full py-2.5 rounded-full bg-violet-600 text-white text-sm font-semibold cursor-pointer"
            >
              {t.gotIt}
            </button>
          </div>
        </div>
      )}

      {showPortfolio && (
        <PortfolioPreviewBox
          language={progress.language}
          onClose={() => setShowPortfolio(false)}
        />
      )}

      {statusNotice && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-xl bg-slate-900/95 text-white text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {statusNotice}
        </div>
      )}
    </PhoneShell>
  );
};

/* -------------------------------------------------------------------------- */
/*                                LEVELS SCREEN                               */
/* -------------------------------------------------------------------------- */

interface LevelsScreenProps {
  progress: SavedProgress;
  unlockAnim?: LevelUnlockAnimation | null;
  entryAnim?: 'default' | 'from-play';
  onConsumeUnlockAnim?: () => void;
  onStartLevel: (levelNum: number) => void;
  onBack: () => void;
}

const LEVELS_PER_PAGE = 50; // 5x10 grid
const TOTAL_PAGES = Math.ceil(TOTAL_LEVELS / LEVELS_PER_PAGE); // 40 pages (1-50 .. 1951-2000)

export const LevelsScreen: React.FC<LevelsScreenProps> = ({
  progress,
  unlockAnim = null,
  entryAnim = 'default',
  onConsumeUnlockAnim,
  onStartLevel,
  onBack,
}) => {
  const t = getTranslations(progress.language);
  const unlockedLevel = progress.unlockedLevel;
  const currentUnlockedPage = Math.min(
    TOTAL_PAGES,
    Math.max(1, Math.ceil(unlockedLevel / LEVELS_PER_PAGE))
  );
  const [page, setPage] = useState<number>(currentUnlockedPage);
  const [launchingLevel, setLaunchingLevel] = useState<number | null>(null);
  const launchTimerRef = useRef<number | null>(null);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    return () => {
      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
      }
    };
  }, []);

  const [activeUnlock] = useState<LevelUnlockAnimation | null>(() =>
    unlockAnim && unlockAnim.toLevel > unlockAnim.fromLevel ? unlockAnim : null
  );
  const [animPhase, setAnimPhase] = useState<'idle' | 'pre' | 'filling' | 'unlocked'>(() =>
    activeUnlock && !prefersReducedMotion ? 'pre' : 'idle'
  );
  const consumedRef = useRef(false);

  const consumeOnce = () => {
    if (!consumedRef.current && activeUnlock) {
      consumedRef.current = true;
      onConsumeUnlockAnim?.();
    }
  };

  useEffect(() => {
    if (!activeUnlock) return;
    if (prefersReducedMotion) {
      consumeOnce();
      return;
    }

    const t1 = window.setTimeout(() => {
      setAnimPhase('filling');
    }, 150);

    const t2 = window.setTimeout(() => {
      setAnimPhase('unlocked');
      sound.playSparkle(2);
    }, 640);

    const t3 = window.setTimeout(() => {
      setAnimPhase('idle');
      consumeOnce();
    }, 1320);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUnlock, prefersReducedMotion]);

  const handleLaunchLevel = (lvl: number) => {
    if (launchingLevel !== null) return;
    consumeOnce();
    sound.unlockAndSyncMusic();
    sound.playClick();
    if (prefersReducedMotion) {
      onStartLevel(lvl);
      return;
    }
    setLaunchingLevel(lvl);
    launchTimerRef.current = window.setTimeout(() => {
      launchTimerRef.current = null;
      onStartLevel(lvl);
    }, 250);
  };

  const pageStart = (page - 1) * LEVELS_PER_PAGE + 1;
  const pageEnd = Math.min(TOTAL_LEVELS, pageStart + LEVELS_PER_PAGE - 1);
  const pageLevels = Array.from(
    { length: pageEnd - pageStart + 1 },
    (_, i) => pageStart + i
  );

  const pageClearedActual = pageLevels.filter(
    (lvl) => (progress.starsByLevel[lvl] ?? 0) > 0
  ).length;
  const newlyClearedOnPage = activeUnlock
    ? pageLevels.filter(
        (lvl) => lvl >= activeUnlock.fromLevel && lvl < activeUnlock.toLevel
      ).length
    : 0;
  const isAnimatingThisPage = Boolean(
    activeUnlock && animPhase !== 'idle' && page === currentUnlockedPage
  );
  const displayedPageCleared =
    isAnimatingThisPage && animPhase === 'pre'
      ? Math.max(0, pageClearedActual - newlyClearedOnPage)
      : pageClearedActual;
  const pageProgressRatio =
    pageLevels.length > 0 ? displayedPageCleared / pageLevels.length : 0;
  const pageProgressPct = Math.round(pageProgressRatio * 100);

  return (
    <PhoneShell>
      <div
        className={`flex-1 flex flex-col min-h-0 ${
          launchingLevel !== null
            ? 'animate-levels-exit pointer-events-none'
            : entryAnim === 'from-play'
              ? 'animate-levels-return'
              : 'animate-screen-enter-right'
        }`}
      >
        <SubHeader
          title={t.levels}
          onBack={() => {
            consumeOnce();
            onBack();
          }}
          rightSlot={
            page !== currentUnlockedPage ? (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setPage(currentUnlockedPage);
                }}
                className="px-2.5 py-1 rounded-lg bg-violet-50 dark:bg-slate-800 hover:bg-violet-100 dark:hover:bg-slate-700 text-violet-700 dark:text-violet-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.current}
              </button>
            ) : null
          }
        />

        <div className="flex-1 px-4 pb-5 pt-0.5 flex flex-col justify-between min-h-0">
        {/* Page Progress Fill Header */}
        <div className="pb-2 shrink-0">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              {t.pageProgress(page)}
            </span>
            <span
              className={`font-mono-num transition-colors duration-200 ${
                isAnimatingThisPage && animPhase === 'unlocked'
                  ? 'text-emerald-600 dark:text-emerald-400 font-bold animate-progress-label-pop'
                  : 'text-slate-500 dark:text-slate-400 font-semibold'
              }`}
            >
              {displayedPageCleared}/{pageLevels.length} · {pageProgressPct}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={`Page ${page} level completion progress`}
            aria-valuemin={0}
            aria-valuemax={pageLevels.length}
            aria-valuenow={displayedPageCleared}
            className={`relative h-2 rounded-full bg-violet-100/80 dark:bg-slate-800 border overflow-hidden transition-colors duration-300 ${
              isAnimatingThisPage && animPhase === 'unlocked'
                ? 'border-emerald-400/80 dark:border-emerald-500/70 animate-progress-celebrate'
                : 'border-violet-200/70 dark:border-slate-700/80'
            }`}
          >
            <div
              className="h-full w-full origin-left bg-gradient-to-r from-violet-600 via-indigo-500 to-emerald-500 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{ transform: `scaleX(${pageProgressRatio})` }}
            />
            {isAnimatingThisPage &&
              (animPhase === 'filling' || animPhase === 'unlocked') && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/85 to-transparent animate-progress-shimmer"
                />
              )}
          </div>
        </div>

        {/* 5x10 Grid of 50 Levels across unified 1-2000 campaign */}
        <div className="flex-1 min-h-0 overflow-y-auto px-0.5 py-0.5">
          <div className="grid grid-cols-5 gap-1.5">
            {pageLevels.map((lvl) => {
              const unlocked = lvl <= unlockedLevel;
              const stars = progress.starsByLevel[lvl] ?? 0;
              const isCurrent = lvl === unlockedLevel;

              const isNewlyClearedTile = Boolean(
                activeUnlock &&
                  animPhase !== 'idle' &&
                  lvl >= activeUnlock.fromLevel &&
                  lvl < activeUnlock.toLevel
              );
              const isNewlyUnlockedTile = Boolean(
                activeUnlock &&
                  animPhase !== 'idle' &&
                  lvl === activeUnlock.toLevel
              );

              const showAsLockedPre =
                isNewlyUnlockedTile && animPhase === 'pre';
              const showAsFilling =
                isNewlyUnlockedTile && animPhase === 'filling';
              const showAsUnlockedPop =
                isNewlyUnlockedTile && animPhase === 'unlocked';

              return (
                <button
                  key={lvl}
                  type="button"
                  disabled={!unlocked || launchingLevel !== null}
                  onClick={() => handleLaunchLevel(lvl)}
                  className={`relative h-[46px] rounded-xl flex flex-col items-center justify-center transition-all ${
                    launchingLevel === lvl
                      ? 'bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-[0_10px_22px_rgba(109,40,217,0.45)] animate-level-tile-launch z-10'
                      : showAsLockedPre || showAsFilling
                        ? 'bg-slate-100/90 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800/60 text-white cursor-pointer'
                        : showAsUnlockedPop
                          ? 'bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-[0_6px_16px_rgba(109,40,217,0.36)] cursor-pointer animate-level-unlock-pop'
                          : isCurrent
                            ? 'bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-[0_6px_14px_rgba(109,40,217,0.28)] cursor-pointer'
                            : unlocked
                              ? 'bg-white dark:bg-slate-900 border border-violet-100/90 dark:border-slate-800 text-slate-900 dark:text-white shadow-[0_3px_10px_rgba(91,33,182,0.06)] hover:border-violet-300 cursor-pointer'
                              : 'bg-slate-100/90 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800/60 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                  }`}
                >
                  {/* Internal progress fill / sweep layers clipped to rounded tile */}
                  {(isNewlyClearedTile || showAsFilling) && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-xl overflow-hidden"
                    >
                      {isNewlyClearedTile &&
                        (animPhase === 'filling' || animPhase === 'unlocked') && (
                          <span className="absolute inset-0 origin-left bg-gradient-to-r from-emerald-400/35 via-violet-400/30 to-indigo-400/20 animate-level-tile-sweep" />
                        )}
                      {showAsFilling && (
                        <>
                          <span className="absolute inset-0 origin-left bg-gradient-to-br from-violet-500 to-indigo-600 animate-level-tile-fill" />
                          <span className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent animate-progress-shimmer" />
                        </>
                      )}
                    </span>
                  )}

                  {/* Expanding unlock halo ring outside overflow-hidden clip */}
                  {showAsUnlockedPop && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-xl border-2 border-violet-400 dark:border-violet-300 animate-level-unlock-ring"
                    />
                  )}

                  {showAsLockedPre ? (
                    <Lock className="relative z-10 w-4 h-4 text-slate-400/80 dark:text-slate-600" />
                  ) : showAsFilling ? (
                    <>
                      <Lock
                        aria-hidden="true"
                        className="pointer-events-none absolute z-10 w-4 h-4 text-slate-400 dark:text-slate-500 animate-lock-release"
                      />
                      <span
                        className={`relative z-10 font-mono-num font-bold leading-none text-white transition-opacity duration-300 ${
                          lvl >= 1000 ? 'text-xs' : 'text-sm'
                        }`}
                      >
                        {lvl}
                      </span>
                      <span className="relative z-10 flex items-center gap-0.5 mt-1">
                        {[1, 2, 3].map((sIdx) => (
                          <Star
                            key={sIdx}
                            className="w-2.5 h-2.5 text-violet-200/70 fill-violet-200/45"
                          />
                        ))}
                      </span>
                    </>
                  ) : unlocked ? (
                    <>
                      <span
                        className={`relative z-10 font-mono-num font-bold leading-none ${
                          lvl >= 1000 ? 'text-xs' : 'text-sm'
                        }`}
                      >
                        {lvl}
                      </span>
                      <span className="relative z-10 flex items-center gap-0.5 mt-1">
                        {[1, 2, 3].map((sIdx) => (
                          <Star
                            key={sIdx}
                            className={`w-2.5 h-2.5 ${
                              sIdx <= stars
                                ? `text-amber-400 fill-amber-400 ${
                                    isNewlyClearedTile &&
                                    (animPhase === 'filling' ||
                                      animPhase === 'unlocked')
                                      ? 'animate-progress-label-pop'
                                      : ''
                                  }`
                                : isCurrent
                                  ? 'text-violet-300/60 fill-violet-300/40'
                                  : 'text-slate-200 dark:text-slate-700 fill-slate-200 dark:fill-slate-700'
                            }`}
                          />
                        ))}
                      </span>
                    </>
                  ) : (
                    <Lock className="w-4 h-4 text-slate-400/80 dark:text-slate-600" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Prev/Next Pager across 40 Pages */}
        <div className="flex items-center justify-between gap-2 pt-2.5 shrink-0">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => {
              sound.playClick();
              setPage((p) => Math.max(1, p - 1));
            }}
            aria-label="Previous 50 levels"
            className={`h-10 px-3 rounded-xl border inline-flex items-center gap-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              page > 1
                ? 'bg-white dark:bg-slate-900 border-violet-100 dark:border-slate-800 text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-slate-800 cursor-pointer'
                : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800/50 text-slate-300 dark:text-slate-700 cursor-not-allowed'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{t.prev}</span>
          </button>

          <div className="flex flex-col items-center text-center min-w-0">
            <span className="font-display text-sm font-bold text-slate-900 dark:text-white font-mono-num">
              {pageStart}–{pageEnd}
            </span>
            <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
              {t.pageOf(page, TOTAL_PAGES)}
            </span>
          </div>

          <button
            type="button"
            disabled={page >= TOTAL_PAGES}
            onClick={() => {
              sound.playClick();
              setPage((p) => Math.min(TOTAL_PAGES, p + 1));
            }}
            aria-label={t.next}
            className={`h-10 px-3 rounded-xl border inline-flex items-center gap-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              page < TOTAL_PAGES
                ? 'bg-white dark:bg-slate-900 border-violet-100 dark:border-slate-800 text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-slate-800 cursor-pointer'
                : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800/50 text-slate-300 dark:text-slate-700 cursor-not-allowed'
            }`}
          >
            <span>{t.next}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
      </div>
    </PhoneShell>
  );
};

/* -------------------------------------------------------------------------- */
/*                           DAILY CHALLENGE SCREEN                           */
/* -------------------------------------------------------------------------- */

interface DailyChallengeScreenProps {
  progress: SavedProgress;
  onPlayDaily: (dateKey: string) => void;
  onBack: () => void;
}

export const DailyChallengeScreen: React.FC<DailyChallengeScreenProps> = ({
  progress,
  onPlayDaily,
  onBack,
}) => {
  const [showTip, setShowTip] = useState(false);
  const t = getTranslations(progress.language);
  const [todayKey, setTodayKey] = useState(() => getTodayDateKey());
  const todayParsed = useMemo(() => parseDateKey(todayKey), [todayKey]);

  const [viewYear, setViewYear] = useState<number>(todayParsed.year);
  const [viewMonth, setViewMonth] = useState<number>(todayParsed.month);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  // Automatically refresh if date changes at midnight while app is open
  useEffect(() => {
    const syncDate = () => {
      const latest = getTodayDateKey();
      setTodayKey((prev) => {
        if (prev !== latest) {
          const nextParsed = parseDateKey(latest);
          setViewYear(nextParsed.year);
          setViewMonth(nextParsed.month);
          setSelectedDateKey(latest);
        }
        return latest;
      });
    };
    const interval = window.setInterval(syncDate, 60_000);
    document.addEventListener('visibilitychange', syncDate);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', syncDate);
    };
  }, []);

  const completedSet = useMemo(
    () => new Set(progress.dailyCompletedDates),
    [progress.dailyCompletedDates]
  );

  const selectedDayNum = useMemo(
    () => getDailyDayNumber(selectedDateKey),
    [selectedDateKey]
  );
  const selectedDiff = useMemo(
    () => getDifficultyForNumber(selectedDayNum),
    [selectedDayNum]
  );
  const selectedDone = completedSet.has(selectedDateKey);
  const isSelectedToday = selectedDateKey === todayKey;

  const streak = useMemo(
    () => getDailyStreak(progress.dailyCompletedDates, todayKey),
    [progress.dailyCompletedDates, todayKey]
  );

  const daysInViewMonth = useMemo(
    () => getDaysInMonth(viewYear, viewMonth),
    [viewYear, viewMonth]
  );
  const firstWeekday = useMemo(
    () => getFirstWeekdayOfMonth(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const isViewingCurrentMonth =
    viewYear === todayParsed.year && viewMonth === todayParsed.month;
  const startParsed = useMemo(
    () => parseDateKey(DAILY_CHALLENGE_START_DATE),
    []
  );
  const canGoPrevMonth =
    viewYear > startParsed.year ||
    (viewYear === startParsed.year && viewMonth > startParsed.month);
  const canGoNextMonth =
    viewYear < todayParsed.year ||
    (viewYear === todayParsed.year && viewMonth < todayParsed.month);

  const monthTitle = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(t.localeCode, {
        month: 'long',
        year: 'numeric',
      }).format(new Date(viewYear, viewMonth - 1, 1));
    } catch {
      return `${viewYear}-${String(viewMonth).padStart(2, '0')}`;
    }
  }, [t.localeCode, viewMonth, viewYear]);

  const selectedDateLabel = useMemo(() => {
    const parsed = parseDateKey(selectedDateKey);
    try {
      return new Intl.DateTimeFormat(t.localeCode, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(parsed.year, parsed.month - 1, parsed.day));
    } catch {
      return selectedDateKey;
    }
  }, [selectedDateKey, t.localeCode]);

  const weekdayHeaders = useMemo(() => {
    try {
      const fmt = new Intl.DateTimeFormat(t.localeCode, { weekday: 'narrow' });
      // 2026-11-01 is Sunday
      return Array.from({ length: 7 }, (_, i) =>
        fmt.format(new Date(2026, 10, 1 + i))
      );
    } catch {
      return ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    }
  }, [t.localeCode]);

  const monthStats = useMemo(() => {
    let available = 0;
    let done = 0;
    for (let d = 1; d <= daysInViewMonth; d++) {
      const key = formatDateKey(viewYear, viewMonth, d);
      if (isDailyChallengeDateAvailable(key, todayKey)) {
        available += 1;
        if (completedSet.has(key)) done += 1;
      }
    }
    return { available, done };
  }, [completedSet, daysInViewMonth, todayKey, viewMonth, viewYear]);

  const shiftMonth = (delta: number) => {
    sound.playClick();
    let nextMonth = viewMonth + delta;
    let nextYear = viewYear;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    if (
      nextYear > todayParsed.year ||
      (nextYear === todayParsed.year && nextMonth > todayParsed.month) ||
      nextYear < startParsed.year ||
      (nextYear === startParsed.year && nextMonth < startParsed.month)
    ) {
      return;
    }
    setViewYear(nextYear);
    setViewMonth(nextMonth);
  };

  return (
    <PhoneShell>
      <SubHeader
        title={t.daily}
        onBack={onBack}
        rightSlot={
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setShowTip((v) => !v);
            }}
            aria-label={t.daily}
            className="w-9 h-9 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center shadow-xs transition-colors cursor-pointer"
          >
            <Lightbulb className="w-4 h-4" />
          </button>
        }
      />

      <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-6 flex flex-col gap-3.5">
        {showTip && (
          <div className="w-full px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200">
            {t.dailyTip}
          </div>
        )}

        {/* Selected Day Auto-Generated Challenge Card */}
        <div className="w-full p-4 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-[0_6px_18px_rgba(91,33,182,0.06)] flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
                <Calendar className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-display font-bold text-slate-950 dark:text-white">
                  <span className="truncate">{selectedDateLabel}</span>
                  {isSelectedToday && (
                    <>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <span className="text-xs font-semibold text-violet-600 dark:text-violet-400 whitespace-nowrap">
                        {t.todayTag}
                      </span>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {t.difficulty[selectedDiff.tier]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{t.dailyAutoNote}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 text-xs font-mono-num font-bold shrink-0">
              {selectedDone ? (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                  <Check className="w-4 h-4" />
                  <span>{t.claimed}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 whitespace-nowrap">
                  <Gift className="w-4 h-4" />
                  <span>+50</span>
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.unlockAndSyncMusic();
              sound.playClick();
              onPlayDaily(selectedDateKey);
            }}
            className="w-full h-12 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-105 text-white font-display font-bold text-base shadow-[0_10px_22px_rgba(109,40,217,0.28)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <span>{selectedDone ? t.replayChallenge : t.playChallenge}</span>
            <Play className="w-4 h-4 fill-white" />
          </button>
        </div>

        {/* Monthly Auto-Generated Daily Challenges Calendar */}
        <section
          aria-label={monthTitle}
          className="w-full p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-[0_6px_18px_rgba(91,33,182,0.05)] flex flex-col gap-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={!canGoPrevMonth}
              onClick={() => shiftMonth(-1)}
              aria-label={t.prevMonth}
              className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                canGoPrevMonth
                  ? 'border-violet-100 dark:border-slate-800 hover:bg-violet-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer'
                  : 'border-slate-100 dark:border-slate-800/60 text-slate-300 dark:text-slate-700 cursor-not-allowed'
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="text-center min-w-0">
              <div className="font-display text-sm font-bold text-slate-950 dark:text-white truncate">
                {monthTitle}
              </div>
              <div className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                {t.dailyMonthProgress(monthStats.done, monthStats.available)}
              </div>
            </div>

            <button
              type="button"
              disabled={!canGoNextMonth}
              onClick={() => shiftMonth(1)}
              aria-label={t.nextMonth}
              className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                canGoNextMonth
                  ? 'border-violet-100 dark:border-slate-800 hover:bg-violet-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer'
                  : 'border-slate-100 dark:border-slate-800/60 text-slate-300 dark:text-slate-700 cursor-not-allowed'
              }`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {weekdayHeaders.map((w, idx) => (
              <div
                key={idx}
                className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 py-1"
              >
                {w}
              </div>
            ))}

            {Array.from({ length: firstWeekday }).map((_, idx) => (
              <div key={`blank-${idx}`} className="h-10" />
            ))}

            {Array.from({ length: daysInViewMonth }, (_, i) => i + 1).map(
              (day) => {
                const dateKey = formatDateKey(viewYear, viewMonth, day);
                const isUnavailable = !isDailyChallengeDateAvailable(
                  dateKey,
                  todayKey
                );
                const isToday = dateKey === todayKey;
                const isDone = completedSet.has(dateKey);
                const isSelected = dateKey === selectedDateKey;

                return (
                  <button
                    key={dateKey}
                    type="button"
                    disabled={isUnavailable}
                    onClick={() => {
                      sound.playClick();
                      setSelectedDateKey(dateKey);
                    }}
                    aria-label={`${dateKey}${isDone ? ` ${t.claimed}` : ''}`}
                    className={`relative h-10 rounded-xl font-mono-num text-xs font-bold flex items-center justify-center transition-all ${
                      isUnavailable
                        ? 'text-slate-300 dark:text-slate-700 bg-slate-50/70 dark:bg-slate-900/40 cursor-not-allowed'
                        : isSelected
                          ? 'bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-[0_4px_12px_rgba(109,40,217,0.3)] cursor-pointer'
                          : isDone
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700/70 text-emerald-700 dark:text-emerald-300 hover:brightness-95 cursor-pointer'
                            : isToday
                              ? 'bg-violet-50 dark:bg-violet-950/50 border border-violet-400 dark:border-violet-500 text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/50 cursor-pointer'
                              : 'bg-white dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 text-slate-800 dark:text-slate-200 hover:border-violet-300 cursor-pointer'
                    }`}
                  >
                    <span>{day}</span>
                    {isDone && (
                      <span
                        aria-hidden="true"
                        className={`absolute top-1 right-1 w-2 h-2 rounded-full ${
                          isSelected ? 'bg-emerald-300' : 'bg-emerald-500'
                        }`}
                      />
                    )}
                  </button>
                );
              }
            )}
          </div>

          {!isViewingCurrentMonth && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setViewYear(todayParsed.year);
                setViewMonth(todayParsed.month);
                setSelectedDateKey(todayKey);
              }}
              className="self-center text-xs font-semibold text-violet-700 dark:text-violet-300 hover:underline cursor-pointer pt-0.5"
            >
              {t.todayTag}
            </button>
          )}
        </section>

        {/* 7-Day Streak Bar */}
        <div className="w-full flex flex-col items-center gap-2.5 pt-1">
          <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
            <Flame className="w-4 h-4 text-orange-500 fill-orange-500" />
            <span className="font-mono-num">{t.streakCount(streak)}</span>
          </div>
          <div className="grid grid-cols-7 gap-2 w-full">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const filled = day <= Math.min(7, streak);
              return (
                <div
                  key={day}
                  className={`h-9 rounded-xl border flex items-center justify-center text-xs font-mono-num font-bold ${
                    filled
                      ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400'
                  }`}
                >
                  {filled ? <Check className="w-4 h-4" /> : day}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </PhoneShell>
  );
};

/* -------------------------------------------------------------------------- */
/*                             STATISTICS SCREEN                              */
/* -------------------------------------------------------------------------- */

interface StatisticsScreenProps {
  progress: SavedProgress;
  onBack: () => void;
}

export const StatisticsScreen: React.FC<StatisticsScreenProps> = ({
  progress,
  onBack,
}) => {
  const t = getTranslations(progress.language);
  const completedLevels = getCompletedLevelCount(progress);
  const totalStars = getTotalStars(progress);
  const bestMoves = getBestMovesEver(progress);
  const streak = getDailyStreak(progress.dailyCompletedDates, getTodayDateKey());
  const rawPct = (completedLevels / TOTAL_LEVELS) * 100;
  const overallPctLabel =
    completedLevels > 0 && rawPct < 1 ? rawPct.toFixed(1) : String(Math.round(rawPct));

  return (
    <PhoneShell>
      <SubHeader title={t.statistics} onBack={onBack} />

      <div className="flex-1 px-6 pb-8 flex flex-col justify-center gap-6">
        <div className="flex justify-center">
          <svg
            viewBox="0 0 80 64"
            aria-hidden="true"
            className="w-20 h-16 drop-shadow-sm"
          >
            <defs>
              <linearGradient id="statBarGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8B5CF6" />
                <stop offset="100%" stopColor="#4F46E5" />
              </linearGradient>
            </defs>
            <rect x="6" y="38" width="12" height="22" rx="4" fill="url(#statBarGrad)" />
            <rect x="24" y="28" width="12" height="32" rx="4" fill="url(#statBarGrad)" />
            <rect x="42" y="18" width="12" height="42" rx="4" fill="url(#statBarGrad)" />
            <rect x="60" y="6" width="12" height="54" rx="4" fill="url(#statBarGrad)" />
          </svg>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.06)] text-center flex flex-col items-center gap-1">
            <Star className="w-6 h-6 text-amber-400 fill-amber-400" />
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t.levels}
            </span>
            <span className="font-mono-num text-xl font-bold text-slate-950 dark:text-white">
              {completedLevels} / {TOTAL_LEVELS}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.06)] text-center flex flex-col items-center gap-1">
            <Star className="w-6 h-6 text-violet-500 fill-violet-500" />
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t.totalStars}
            </span>
            <span className="font-mono-num text-xl font-bold text-slate-950 dark:text-white">
              {totalStars}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.06)] text-center flex flex-col items-center gap-1">
            <RotateCcw className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t.bestMoves}
            </span>
            <span className="font-mono-num text-xl font-bold text-slate-950 dark:text-white">
              {bestMoves ?? '—'}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.06)] text-center flex flex-col items-center gap-1">
            <Flame className="w-6 h-6 text-rose-500 fill-rose-500" />
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t.dailyStreak}
            </span>
            <span className="font-mono-num text-xl font-bold text-slate-950 dark:text-white">
              {t.dayShort(streak)}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <div className="flex items-center justify-between text-sm font-semibold text-slate-800 dark:text-slate-200">
            <span>{t.overallProgress}</span>
            <span className="font-mono-num">{overallPctLabel}%</span>
          </div>
          <div className="h-3 rounded-full bg-violet-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full origin-left bg-gradient-to-r from-violet-600 to-indigo-500 transition-transform duration-200"
              style={{ transform: `scaleX(${Math.min(1, completedLevels / TOTAL_LEVELS)})` }}
            />
          </div>
        </div>
      </div>
    </PhoneShell>
  );
};

/* -------------------------------------------------------------------------- */
/*                            ACHIEVEMENTS SCREEN                             */
/* -------------------------------------------------------------------------- */

interface GiveawaysScreenProps {
  language: AppLanguage;
  playerId: string | null;
  onSignIn: () => void;
  onClaim: (balance: number, revision: number) => void;
  onBack: () => void;
}

export const GiveawaysScreen: React.FC<GiveawaysScreenProps> = ({ language, playerId, onSignIn, onClaim, onBack }) => {
  const t = getTranslations(language);
  const [items, setItems] = useState<CloudGiveaway[]>([]);
  const [entries, setEntries] = useState<CloudGiveawayEntry[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const refresh = async () => {
    const [giveaways, playerEntries] = await Promise.all([getCloudGiveaways(), playerId ? getCloudGiveawayEntries() : Promise.resolve([])]);
    setItems(giveaways);
    setEntries(playerEntries);
  };
  useEffect(() => {
    let active = true;
    void Promise.all([getCloudGiveaways(), playerId ? getCloudGiveawayEntries() : Promise.resolve([])]).then(([giveaways, playerEntries]) => {
      if (active) { setItems(giveaways); setEntries(playerEntries); }
    });
    return () => { active = false; };
  }, [playerId]);

  const joinedIds = new Set(entries.map((entry) => entry.giveaway?.giveawayId).filter((id): id is string => Boolean(id)));
  const pastEntries = entries.filter((entry) => entry.giveaway && (entry.selected || entry.claimedAt || entry.giveaway.status === 'closed' || entry.giveaway.status === 'cancelled'));
  const visible = items.length + pastEntries.length;

  const handleJoin = async (giveawayId: string) => {
    if (!playerId) { onSignIn(); return; }
    setBusyId(giveawayId); setMessage('');
    if (await joinCloudGiveaway(giveawayId)) await refresh();
    else setMessage(t.giveawayError);
    setBusyId(null);
  };
  const handleClaim = async (giveawayId: string) => {
    setBusyId(giveawayId); setMessage('');
    const result = await claimCloudGiveaway(giveawayId);
    if (result) { onClaim(result.balance, result.revision); await refresh(); }
    else setMessage(t.giveawayError);
    setBusyId(null);
  };

  return (
    <PhoneShell>
      <SubHeader title={t.giveaways} onBack={onBack} />
      <p className="px-5 pb-3 text-center text-xs text-slate-500 dark:text-slate-400 shrink-0">{t.giveawaySubtitle}</p>
      <div className="flex-1 overflow-y-auto px-5 pb-6 flex flex-col gap-3">
        {!visible && <div className="rounded-2xl border border-violet-100 dark:border-slate-800 bg-white/80 dark:bg-slate-900 p-5 text-center text-sm text-slate-500 dark:text-slate-400">{t.giveawayEmpty}</div>}
        {items.map((item) => {
          const joined = joinedIds.has(item.giveawayId);
          return (
            <section key={item.giveawayId} className="rounded-2xl border border-violet-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-fuchsia-50 dark:bg-fuchsia-950/40 text-fuchsia-600 dark:text-fuchsia-300 flex items-center justify-center shrink-0"><Gift className="w-5 h-5" /></div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">{item.title}</h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t.reward}: {item.rewardType === 'coins' ? t.coinsAmount(item.rewardAmount) : item.cosmeticId}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{item.entryCount.toLocaleString(t.localeCode)} / {item.maxEntries.toLocaleString(t.localeCode)} {t.giveawayEntries} · {new Date(item.endsAt).toLocaleDateString(t.localeCode)}</p>
                </div>
              </div>
              <button type="button" disabled={busyId === item.giveawayId || joined} onClick={() => void handleJoin(item.giveawayId)} className="mt-3 w-full h-10 rounded-xl bg-violet-600 text-white text-sm font-semibold disabled:opacity-55">
                {busyId === item.giveawayId ? t.wait : joined ? t.giveawayJoined : playerId ? t.giveawayJoin : t.giveawaySignIn}
              </button>
            </section>
          );
        })}
        {pastEntries.map((entry) => entry.giveaway && (
          <section key={`${entry.giveaway.giveawayId}:history`} className="rounded-2xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/20 p-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/80 dark:bg-slate-900 text-emerald-600 flex items-center justify-center shrink-0"><Trophy className="w-5 h-5" /></div>
              <div className="min-w-0 flex-1"><h3 className="font-display font-bold text-sm">{entry.giveaway.title}</h3>
                <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">{entry.claimedAt ? t.giveawayClaimed : entry.selected ? t.giveawaySelected : entry.giveaway.status === 'cancelled' ? t.giveawayEnded : t.giveawayNotSelected}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{entry.giveaway.rewardType === 'coins' ? t.coinsAmount(entry.giveaway.rewardAmount) : entry.giveaway.cosmeticId}</p>
              </div>
            </div>
            {entry.canClaim && <button type="button" disabled={busyId === entry.giveaway.giveawayId} onClick={() => void handleClaim(entry.giveaway!.giveawayId)} className="mt-3 w-full h-10 rounded-xl bg-emerald-600 text-white text-sm font-semibold disabled:opacity-55">{busyId === entry.giveaway.giveawayId ? t.wait : t.giveawayClaim}</button>}
          </section>
        ))}
        {message && <p role="status" className="text-center text-xs text-rose-600">{message}</p>}
      </div>
    </PhoneShell>
  );
};

interface AchievementsScreenProps {
  progress: SavedProgress;
  playerId: string | null;
  onClaim: (achievementId: string) => Promise<boolean>;
  onBack: () => void;
}

export const AchievementsScreen: React.FC<AchievementsScreenProps> = ({
  progress,
  playerId,
  onClaim,
  onBack,
}) => {
  const [serverAchievements, setServerAchievements] = useState<CloudAchievement[]>([]);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [claimMessage, setClaimMessage] = useState('');
  useEffect(() => {
    let active = true;
    if (!playerId) { setServerAchievements([]); return () => { active = false; }; }
    void getCloudAchievements().then((items) => { if (active) setServerAchievements(items); });
    return () => { active = false; };
  }, [playerId]);
  const t = getTranslations(progress.language);
  const totalStars = getTotalStars(progress);
  const completedLevels = getCompletedLevelCount(progress);
  const dailyCount = progress.dailyCompletedDates.length;

  const achievements = [
    {
      id: 'first',
      title: t.achFirstTitle,
      desc: t.achFirstDesc,
      current: Math.min(1, progress.totalCleared),
      target: 1,
      icon: Star,
      color: 'text-amber-500 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/60',
    },
    {
      id: 'stars',
      title: t.achStarsTitle,
      desc: t.achStarsDesc,
      current: Math.min(50, totalStars),
      target: 50,
      icon: Award,
      color: 'text-rose-500 bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/60',
    },
    {
      id: 'perfect',
      title: t.achPerfectTitle,
      desc: t.achPerfectDesc,
      current: Math.min(1, progress.perfectClears),
      target: 1,
      icon: Target,
      color: 'text-sky-600 bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800/60',
    },
    {
      id: 'daily',
      title: t.achDailyTitle,
      desc: t.achDailyDesc,
      current: Math.min(7, dailyCount),
      target: 7,
      icon: Calendar,
      color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800/60',
    },
    {
      id: 'master',
      title: t.achMasterTitle,
      desc: t.achMasterDesc,
      current: Math.min(30, completedLevels),
      target: 30,
      icon: Trophy,
      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60',
    },
    {
      id: 'century',
      title: t.achCenturyTitle,
      desc: t.achCenturyDesc,
      current: Math.min(100, completedLevels),
      target: 100,
      icon: Flame,
      color: 'text-orange-600 bg-orange-50 dark:bg-orange-950/50 border-orange-200 dark:border-orange-800/60',
    },
    {
      id: 'grandmaster',
      title: t.achGrandTitle,
      desc: t.achGrandDesc,
      current: Math.min(500, completedLevels),
      target: 500,
      icon: Crown,
      color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/50 border-violet-200 dark:border-violet-800/60',
    },
    {
      id: 'legend',
      title: t.achLegendTitle,
      desc: t.achLegendDesc,
      current: Math.min(TOTAL_LEVELS, completedLevels),
      target: TOTAL_LEVELS,
      icon: Award,
      color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/60',
    },
  ];

  return (
    <PhoneShell>
      <SubHeader title={t.achievements} onBack={onBack} />

      <div className="flex flex-col items-center gap-1.5 pb-4 shrink-0">
        <div className="relative flex items-center justify-center">
          <Trophy className="w-12 h-12 text-amber-500 fill-amber-400" />
        </div>
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
          {t.unlockBadges}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-6 flex flex-col gap-2.5">
        {achievements.map((a) => {
          const serverRecord = serverAchievements.find((item) => item.achievementId === a.id);
          const current = serverRecord?.progress.current ?? a.current;
          const target = serverRecord?.progress.target || a.target;
          const done = serverRecord ? serverRecord.unlocked : current >= target;
          const Icon = a.icon;
          const ratio = target > 0 ? current / target : 0;
          return (
            <div
              key={a.id}
              className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-[0_4px_14px_rgba(91,33,182,0.05)] flex items-center gap-3.5"
            >
              <div
                className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 ${a.color}`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {a.title}
                  </span>
                  {done ? (
                    <span className="w-5 h-5 rounded-full bg-violet-600 text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  ) : (
                    <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
                      {current} / {target}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {a.desc}
                </p>
                {!done && (
                  <div className="h-1.5 rounded-full bg-violet-100 dark:bg-slate-800 mt-2 overflow-hidden">
                    <div
                      className="h-full origin-left bg-gradient-to-r from-violet-600 to-indigo-500"
                      style={{ transform: `scaleX(${ratio})` }}
                    />
                  </div>
                )}
                {serverRecord?.claimable && (
                  <button
                    type="button"
                    disabled={claiming === a.id}
                    onClick={async () => {
                      setClaiming(a.id);
                      setClaimMessage('');
                      try {
                        const claimed = await onClaim(a.id);
                        if (claimed) setServerAchievements((items) => items.map((item) => item.achievementId === a.id ? { ...item, claimable: false, claimStatus: 'claimed' } : item));
                        else setClaimMessage('Reward could not be claimed. Try again when online.');
                      } catch {
                        setClaimMessage('Reward could not be claimed. Try again when online.');
                      } finally { setClaiming(null); }
                    }}
                    className="mt-2 px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-semibold disabled:opacity-60"
                  >
                    {claiming === a.id ? t.wait : t.claimPlus(serverRecord.rewardCoins)}
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {claimMessage && <p role="status" className="text-xs text-center text-rose-600">{claimMessage}</p>}
      </div>
    </PhoneShell>
  );
};

/* -------------------------------------------------------------------------- */
/*                               PROFILE SCREEN                               */
/* -------------------------------------------------------------------------- */

interface ProfileScreenProps {
  progress: SavedProgress;
  onUpdateName: (name: string) => void;
  onLogoutCloudAccount: () => Promise<void>;
  onDeleteCloudAccount: () => Promise<void>;
  cloudIdentityLinked: boolean;
  loginRequired: boolean;
  onLoadAuthStatus: () => Promise<CloudAuthStatus>;
  onLoadLinkedAuth: () => Promise<CloudIdentityInfo>;
  onSendEmailCode: (email: string, action: 'link' | 'sign-in') => Promise<void>;
  onConfirmEmailCode: (email: string, code: string, action: 'link' | 'sign-in') => Promise<{ identity?: CloudIdentityInfo }>;
  onBack: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  progress,
  onUpdateName,
  onLogoutCloudAccount,
  onDeleteCloudAccount,
  cloudIdentityLinked,
  loginRequired,
  onLoadAuthStatus,
  onLoadLinkedAuth,
  onSendEmailCode,
  onConfirmEmailCode,
  onBack,
}) => {
  const t = getTranslations(progress.language);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(progress.playerName);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [syncingProgress, setSyncingProgress] = useState(false);
  const [syncElapsedSeconds, setSyncElapsedSeconds] = useState(0);
  const [cloudMessage, setCloudMessage] = useState('');
  const [linkedProviders, setLinkedProviders] = useState<string[]>([]);
  const [emailOtpEnabled, setEmailOtpEnabled] = useState(false);
  const [authMessage, setAuthMessage] = useState('');
  const [email, setEmail] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [emailCodeSent, setEmailCodeSent] = useState(false);
  const [emailAuthMode, setEmailAuthMode] = useState<'link' | 'sign-in' | null>(null);
  useEffect(() => {
    if (loginRequired) {
      setDraftName('');
      setEditing(false);
    }
  }, [loginRequired]);
  useEffect(() => {
    if (!syncingProgress) return;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setSyncElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 250);
    return () => window.clearInterval(timer);
  }, [syncingProgress]);
  const cloudText = progress.language === 'Hindi'
    ? { title: 'क्लाउड खाता', deleted: 'क्लाउड खाता हटा दिया गया। इस डिवाइस का स्थानीय गेम डेटा बना रहेगा।', failed: 'क्लाउड सेवा उपलब्ध नहीं है। कोशिश करें।', delete: 'क्लाउड खाता हटाएं', deleteTitle: 'क्लाउड खाता हटाएं?', deleteBody: 'यह सर्वर से खाता और सिंक किया गया डेटा हटा देगा। इस डिवाइस का स्थानीय गेम डेटा बना रहेगा।', confirmDelete: 'खाता हटाएं', cancel: 'रद्द करें' }
    : progress.language === 'Gujarati'
      ? { title: 'ક્લાઉડ એકાઉન્ટ', deleted: 'ક્લાઉડ એકાઉન્ટ કાઢી નાખ્યું. આ ડિવાઇસનો સ્થાનિક ગેમ ડેટા રહેશે.', failed: 'ક્લાઉડ સેવા ઉપલબ્ધ નથી. ફરી પ્રયાસ કરો.', delete: 'ક્લાઉડ એકાઉન્ટ કાઢી નાખો', deleteTitle: 'ક્લાઉડ એકાઉન્ટ કાઢી નાખો?', deleteBody: 'આ સર્વરમાંથી એકાઉન્ટ અને સિંક થયેલો ડેટા કાઢી નાખશે. આ ડિવાઇસનો સ્થાનિક ગેમ ડેટા રહેશે.', confirmDelete: 'એકાઉન્ટ કાઢી નાખો', cancel: 'રદ કરો' }
      : { title: 'Cloud account', deleted: 'Cloud account deleted and this device’s local player data was cleared.', failed: 'Cloud service is unavailable. Try again when online.', delete: 'Delete cloud account', deleteTitle: 'Delete cloud account?', deleteBody: 'This deletes the account and synchronized data from the server and clears this device’s local player data.', confirmDelete: 'Delete account', cancel: 'Cancel' };

  useEffect(() => {
    let current = true;
    void onLoadAuthStatus().then((status) => {
      if (!current) return;
      setEmailOtpEnabled(status.emailOtpConfigured);
    }).catch(() => {
      if (!current) return;
      setEmailOtpEnabled(false);
    });
    return () => { current = false; };
  }, [onLoadAuthStatus]);

  useEffect(() => {
    let current = true;
    if (!cloudIdentityLinked) {
      setLinkedProviders([]);
      setEmail('');
      return () => { current = false; };
    }
    void onLoadLinkedAuth().then((identity) => {
      if (!current) return;
      setLinkedProviders(identity.providers);
      setEmail(identity.email ?? '');
    }).catch(() => {});
    return () => { current = false; };
  }, [cloudIdentityLinked, onLoadLinkedAuth]);

  const requestEmailCode = async (action: 'link' | 'sign-in') => {
    if ((action === 'sign-in' && cloudIdentityLinked) || (action === 'link' && linkedProviders.includes('email'))) return;
    sound.playClick();
    setCloudBusy(true);
    setAuthMessage('');
    try {
      await onSendEmailCode(email, action);
      setEmailAuthMode(action);
      setEmailCode('');
      setEmailCodeSent(true);
      setAuthMessage(`A one-time code was sent to ${email.trim()}.`);
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : 'The email code could not be sent. Please try again.');
    } finally { setCloudBusy(false); }
  };

  const verifyEmailCode = async () => {
    if (!emailAuthMode) return;
    sound.playClick();
    const startedAt = Date.now();
    const isSigningIn = emailAuthMode === 'sign-in';
    setCloudBusy(true);
    if (isSigningIn) {
      setSyncElapsedSeconds(0);
      setSyncingProgress(true);
    }
    setAuthMessage('');
    try {
      const result = await onConfirmEmailCode(email, emailCode, emailAuthMode);
      if (result.identity) setLinkedProviders(result.identity.providers);
      setEmailCodeSent(false);
      setEmailCode('');
      setEmailAuthMode(null);
      const elapsed = Math.max(1, Math.ceil((Date.now() - startedAt) / 1000));
      setAuthMessage(emailAuthMode === 'link'
        ? 'Email linked. This device’s current save is now attached to that email.'
        : `Signed in. This email’s save is active (synced in ${elapsed}s).`);
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : 'The email code could not be verified. Please try again.');
    } finally {
      setCloudBusy(false);
      setSyncingProgress(false);
    }
  };

  const totalStars = getTotalStars(progress);
  const bestMoves = getBestMovesEver(progress);
  const streak = getDailyStreak(progress.dailyCompletedDates, getTodayDateKey());
  const currentHighestLevel = progress.unlockedLevel;

  const saveName = () => {
    const trimmed = draftName.trim();
    if (trimmed) onUpdateName(trimmed.slice(0, 24));
    setEditing(false);
  };

  return (
    <PhoneShell>
      <SubHeader title={loginRequired ? 'Sign in to play' : t.profile} onBack={onBack} hideBack={loginRequired} />

      <div className="flex-1 overflow-y-auto px-6 pb-8 pt-6 flex flex-col items-center justify-start gap-4">
        {!loginRequired && (
          <div className="relative">
            <div className="w-22 h-22 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-white flex items-center justify-center shadow-[0_12px_28px_rgba(109,40,217,0.3)] border-4 border-violet-100 dark:border-slate-800">
              <User className="w-11 h-11" />
            </div>
            <Crown className="w-7 h-7 text-amber-400 fill-amber-400 absolute -top-2 -right-1 rotate-12 drop-shadow-xs" />
          </div>
        )}

        {!loginRequired && (editing ? (
          <div className="w-full max-w-sm rounded-2xl border border-violet-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
              Profile name
              <input
                type="text"
                value={draftName}
                maxLength={24}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveName();
                }}
                className="w-full px-3 py-2 rounded-xl border border-violet-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
              />
            </label>
            <div className="rounded-xl bg-violet-50/70 dark:bg-slate-950/60 px-3 py-2.5">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Current email / Gmail</p>
              {email ? (
                <p className="mt-1 break-all text-sm font-medium text-slate-900 dark:text-white">{email}</p>
              ) : (
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400">No email linked</p>
                  <button
                    type="button"
                    onClick={() => document.getElementById('sign-in-methods')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                    className="text-xs font-semibold text-violet-700 dark:text-violet-300 cursor-pointer"
                  >
                    Add email
                  </button>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveName}
                className="px-3 py-2 rounded-xl bg-violet-600 text-white text-xs font-semibold cursor-pointer"
              >
                {t.save}
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center flex flex-col items-center gap-1.5">
            <h3 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
              {progress.playerName}
            </h3>
            <span className="px-4 py-1 rounded-full bg-violet-100/80 dark:bg-slate-800 text-xs font-mono-num font-semibold text-violet-800 dark:text-violet-300">
              {t.levelBadge(currentHighestLevel)}
            </span>
          </div>
        ))}

        {loginRequired && (
          <p className="w-full max-w-sm text-center text-xs font-semibold text-violet-700 dark:text-violet-300">
            Sign in with email before starting a game.
          </p>
        )}

        {!loginRequired && <div className="grid grid-cols-3 gap-2 w-full p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-[0_6px_16px_rgba(91,33,182,0.06)] text-center">
          <div className="flex flex-col items-center">
            <Star className="w-4 h-4 text-amber-400 fill-amber-400 mb-1" />
            <span className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
              {totalStars}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.starsLabel}
            </span>
          </div>
          <div className="flex flex-col items-center">
            <RotateCcw className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mb-1" />
            <span className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
              {bestMoves ?? '—'}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.bestMoves}
            </span>
          </div>
          <div className="flex flex-col items-center">
            <Flame className="w-4 h-4 text-rose-500 fill-rose-500 mb-1" />
            <span className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
              {streak}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.dayStreakLabel}
            </span>
          </div>
        </div>}

        <div className="w-full flex flex-col gap-2.5">
          {!loginRequired && <button
            type="button"
            onClick={() => {
              sound.playClick();
              setDraftName(progress.playerName);
              setEditing(true);
            }}
            className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 hover:bg-violet-50/50 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-100 shadow-xs cursor-pointer"
          >
            <span className="inline-flex items-center gap-3">
              <Pencil className="w-4 h-4 text-violet-600" />
              <span>{t.editProfile}</span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>}

          {(loginRequired || editing) && (
          <div className={`w-full rounded-2xl bg-white dark:bg-slate-900 border border-indigo-100 dark:border-slate-800 p-4 flex flex-col gap-2.5 ${loginRequired ? 'order-first' : ''}`}>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>{loginRequired ? 'Sign in to play' : cloudText.title}</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {progress.language === 'Hindi' && !loginRequired
                ? 'प्रगति इस डिवाइस पर सेव रहती है और साइन इन करने के बाद इंटरनेट उपलब्ध होने पर अपने आप सिंक होती है।'
                : progress.language === 'Gujarati' && !loginRequired
                  ? 'પ્રગતિ આ ઉપકરણમાં સેવ રહે છે અને સાઇન ઇન કર્યા પછી ઇન્ટરનેટ ઉપલબ્ધ થાય ત્યારે આપમેળે સિંક થાય છે.'
                  : loginRequired
                    ? 'Enter your email to sign in or create your account. You need an account before playing.'
                    : 'Progress stays saved on this device and syncs automatically when you are signed in and the internet is available.'}
            </p>
            <div id="sign-in-methods" className="rounded-xl border border-violet-100 dark:border-slate-700 bg-violet-50/60 dark:bg-slate-950/50 p-3 flex flex-col gap-2.5">
              <div>
                <strong className="text-xs text-slate-900 dark:text-white">Sign-in methods</strong>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Sign in loads the save for your email. If you are new, signing in creates your account.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <label className="flex flex-col gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Email address
                  <input id="email-sign-in-input" type="email" value={email} disabled={emailCodeSent} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" autoFocus={loginRequired && !emailCodeSent} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-60 dark:bg-slate-900 text-xs text-slate-900 dark:text-white" />
                </label>
                {!emailCodeSent ? (
                  cloudIdentityLinked ? (
                    <div className="flex flex-col gap-2">
                      <button type="button" disabled={cloudBusy || !emailOtpEnabled || !email.includes('@') || linkedProviders.includes('email')} onClick={() => void requestEmailCode('link')} className="w-full px-2 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-[11px] font-semibold cursor-pointer">{linkedProviders.includes('email') ? 'Email linked' : 'Link email'}</button>
                      <button type="button" disabled className="w-full px-2 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 opacity-60 text-slate-800 dark:text-slate-100 text-[11px] font-semibold cursor-not-allowed">Sign in by email (already signed in)</button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <button type="button" disabled={cloudBusy || !emailOtpEnabled || !email.includes('@')} onClick={() => void requestEmailCode('sign-in')} className="w-full px-2 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-[11px] font-semibold cursor-pointer">Sign in / create account with email</button>
                    </div>
                  )
                ) : (
                  <div className="flex flex-col gap-2">
                    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void verifyEmailCode(); }}>
                      <input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={emailCode} onChange={(event) => setEmailCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit email code" className="min-w-0 flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white" />
                      <button type="submit" disabled={cloudBusy || emailCode.length !== 6} className="px-3 py-2 rounded-xl bg-indigo-600 disabled:opacity-50 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer">Verify</button>
                    </form>
                    <div className="flex justify-between text-[10px]">
                      <button type="button" disabled={cloudBusy || !emailOtpEnabled || !emailAuthMode} onClick={() => emailAuthMode && void requestEmailCode(emailAuthMode)} className="font-semibold text-violet-700 dark:text-violet-300 disabled:opacity-50 cursor-pointer">Send a new code</button>
                      <button type="button" disabled={cloudBusy} onClick={() => { setEmailCodeSent(false); setEmailAuthMode(null); setEmailCode(''); setAuthMessage(''); }} className="font-semibold text-slate-500 dark:text-slate-400 disabled:opacity-50 cursor-pointer">Change email</button>
                    </div>
                  </div>
                )}
              </div>
              {linkedProviders.includes('email') && <p className="text-[10px] text-emerald-700 dark:text-emerald-300">Email linked</p>}
              {!emailOtpEnabled && <p className="text-[10px] leading-relaxed text-amber-700 dark:text-amber-300">Email codes are not configured on the Arrows server.</p>}
              {authMessage && <p role="status" className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">{authMessage}</p>}
              {syncingProgress && (
                <div className="flex flex-col gap-1.5" role="status" aria-live="polite">
                  <div className="flex justify-between text-[10px] text-slate-600 dark:text-slate-300">
                    <span>Restoring your saved progress…</span>
                    <span className="font-mono-num">{syncElapsedSeconds}s</span>
                  </div>
                  <div role="progressbar" aria-label="Syncing saved progress" aria-valuetext={`${syncElapsedSeconds} seconds elapsed`} className="relative h-2 overflow-hidden rounded-full bg-violet-100 dark:bg-slate-800">
                    <div className="absolute inset-y-0 w-1/3 rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 animate-cloud-sync-progress" />
                  </div>
                </div>
              )}
            </div>
            {cloudIdentityLinked ? (
              <>
                {cloudMessage && <p role="status" className="text-[11px] text-slate-500 dark:text-slate-400">{cloudMessage}</p>}
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={() => {
                    sound.playClick();
                    setCloudBusy(true);
                    setCloudMessage('');
                    void onLogoutCloudAccount().then(() => {
                      setLinkedProviders([]);
                      setEmail('');
                      setEmailCode('');
                      setEmailCodeSent(false);
                      setEmailAuthMode(null);
                      setAuthMessage('Signed out. Your progress and name were cleared; your coin balance is saved for this account on this device.');
                    }).catch(() => setCloudMessage(cloudText.failed)).finally(() => setCloudBusy(false));
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Log out
                </button>
                <button
                  type="button"
                  disabled={cloudBusy}
                  onClick={() => setDeleteConfirm(true)}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 hover:bg-rose-100 dark:hover:bg-rose-950/50 disabled:opacity-60 text-rose-700 dark:text-rose-300 text-xs font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {cloudText.delete}
                </button>
              </>
            ) : (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-3 flex flex-col gap-2">
                <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-200">
                  {progress.language === 'Hindi' && !loginRequired
                    ? 'क्लाउड सिंक के लिए ईमेल कोड से साइन इन करें। तब तक सेव इसी डिवाइस पर रहेगा।'
                    : progress.language === 'Gujarati' && !loginRequired
                      ? 'ક્લાઉડ સિંક માટે ઇમેઇલ કોડથી સાઇન ઇન કરો. ત્યાં સુધી સેવ આ ઉપકરણમાં રહેશે.'
                      : 'Sign in with an email code to restore your account and play. Guest play is unavailable.'}
                </p>
              </div>
            )}
          </div>
          )}

        </div>
      </div>
      {deleteConfirm && (
        <div role="dialog" aria-modal="true" aria-labelledby="delete-cloud-title" className="absolute inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] flex items-center justify-center p-5">
          <div className="w-full max-w-[340px] rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 p-5 shadow-2xl">
            <h3 id="delete-cloud-title" className="font-display text-base font-bold text-slate-900 dark:text-white">{cloudText.deleteTitle}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{cloudText.deleteBody}</p>
            {cloudMessage && <p role="status" className="mt-2 text-xs text-rose-600">{cloudMessage}</p>}
            <div className="mt-5 flex gap-2">
              <button type="button" disabled={cloudBusy} onClick={() => setDeleteConfirm(false)} className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-sm font-semibold disabled:opacity-60">{cloudText.cancel}</button>
              <button type="button" disabled={cloudBusy} onClick={() => {
                setCloudBusy(true); setCloudMessage('');
                void onDeleteCloudAccount().then(() => {
                  setDeleteConfirm(false); setLinkedProviders([]); setEmail(''); setEmailCode(''); setEmailCodeSent(false); setEmailAuthMode(null);
                  setAuthMessage(cloudText.deleted);
                }).catch(() => setCloudMessage(cloudText.failed)).finally(() => setCloudBusy(false));
              }} className="flex-1 rounded-xl bg-rose-600 px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{cloudBusy ? t.wait : cloudText.confirmDelete}</button>
            </div>
          </div>
        </div>
      )}
    </PhoneShell>
  );
};

/* -------------------------------------------------------------------------- */
/*                              SETTINGS SCREEN                               */
/* -------------------------------------------------------------------------- */

interface SettingsScreenProps {
  musicEnabled: boolean;
  muted: boolean;
  hapticIntensity: HapticIntensity;
  fpsLimit: FpsLimit;
  theme: AppTheme;
  language: AppLanguage;
  adsRemoved: boolean;
  analyticsConsent: boolean;
  analyticsAvailable: boolean;
  notificationPreferences: NotificationPreferences;
  notificationDeviceStatus: NotificationDeviceStatus;
  iapBusy: boolean;
  entryAnim?: 'from-parent' | 'from-sub';
  privacyOpen?: boolean;
  statusNotice?: string | null;
  onSetPrivacyOpen?: (open: boolean) => void;
  onToggleMusic: () => void;
  onToggleMute: () => void;
  onChangeHapticIntensity: (intensity: HapticIntensity) => void;
  onChangeFpsLimit: (fps: FpsLimit) => void;
  onOpenTheme: () => void;
  onOpenLanguage: () => void;
  onOpenAbout: () => void;
  onRestorePurchases: () => void;
  onToggleAnalyticsConsent: () => void;
  onEnableNotifications: () => void;
  onDisableNotifications: () => void;
  onChangeNotificationPreference: (key: NotificationPreferenceKey, value: boolean) => void;
  onOpenAdPrivacyOptions: () => void;
  onShareApp: () => void;
  onBack: () => void;
}

const SwitchToggle: React.FC<{
  checked: boolean;
  label: string;
  onToggle: () => void;
  disabled?: boolean;
}> = ({ checked, label, onToggle, disabled = false }) => (
  <button
    type="button"
    role="switch"
    aria-label={label}
    aria-checked={checked}
    disabled={disabled}
    onClick={onToggle}
    className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 disabled:cursor-not-allowed disabled:opacity-50 ${
      checked ? 'bg-violet-600' : 'bg-slate-300 dark:bg-slate-700'
    }`}
  >
    <div
      className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
        checked ? 'translate-x-5' : 'translate-x-0'
      }`}
    />
  </button>
);

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  musicEnabled,
  muted,
  hapticIntensity,
  fpsLimit,
  theme,
  language,
  adsRemoved,
  analyticsConsent,
  analyticsAvailable,
  notificationPreferences,
  notificationDeviceStatus,
  iapBusy,
  entryAnim = 'from-parent',
  privacyOpen,
  statusNotice = null,
  onSetPrivacyOpen,
  onToggleMusic,
  onToggleMute,
  onChangeHapticIntensity,
  onChangeFpsLimit,
  onOpenTheme,
  onOpenLanguage,
  onOpenAbout,
  onRestorePurchases,
  onToggleAnalyticsConsent,
  onEnableNotifications,
  onDisableNotifications,
  onChangeNotificationPreference,
  onOpenAdPrivacyOptions,
  onShareApp,
  onBack,
}) => {
  const [localPrivacy, setLocalPrivacy] = useState(false);
  const [showNotificationRationale, setShowNotificationRationale] = useState(false);
  const showPrivacy = privacyOpen ?? localPrivacy;
  const setShowPrivacy = (open: boolean) => {
    setLocalPrivacy(open);
    onSetPrivacyOpen?.(open);
  };
  const t = getTranslations(language);
  const themeLabel =
    theme === 'light'
      ? t.themeLight
      : theme === 'dark'
        ? t.themeDark
        : t.themeSystem;

  return (
    <PhoneShell>
      <div
        className={`flex-1 flex flex-col min-h-0 ${
          entryAnim === 'from-sub'
            ? 'animate-screen-enter-left'
            : 'animate-screen-enter-right'
        }`}
      >
        <SubHeader title={t.settings} onBack={onBack} />

        <div className="flex-1 overflow-y-auto px-5 pb-8 flex flex-col gap-2.5">
        <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-3">
            <Music className="w-5 h-5 text-slate-800 dark:text-violet-400" />
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.music}
            </span>
          </div>
          <SwitchToggle
            checked={musicEnabled}
            label={t.music}
            onToggle={onToggleMusic}
          />
        </div>

        <section className="flex flex-col gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Bell className="w-5 h-5 text-slate-800 dark:text-violet-400 shrink-0" />
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t.notificationsTitle}</h3>
                <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400 mt-0.5">{t.notificationsHint}</p>
              </div>
            </div>
            <SwitchToggle
              checked={notificationPreferences.enabled}
              label={t.notificationEnable}
              onToggle={() => notificationPreferences.enabled ? onDisableNotifications() : setShowNotificationRationale(true)}
            />
          </div>
          {!notificationDeviceStatus.available ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.notificationUnavailable}</p>
          ) : !notificationPreferences.enabled && notificationDeviceStatus.permission === 'denied' ? (
            <p className="text-[11px] text-amber-700 dark:text-amber-300">{t.notificationPermissionDenied}</p>
          ) : notificationPreferences.enabled && (notificationDeviceStatus.permission !== 'granted' || !notificationDeviceStatus.systemEnabled) ? (
            <p className="text-[11px] text-amber-700 dark:text-amber-300">{t.notificationPermissionDenied}</p>
          ) : notificationPreferences.enabled ? (
            <>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300">{t.notificationEnabledHint}</p>
              <div className="border-t border-slate-100 dark:border-slate-800 pt-2 flex flex-col gap-2.5">
                {([
                  ['challengeReminders', t.notificationChallengeReminders],
                  ['dailyRewardReminders', t.notificationDailyRewardReminders],
                  ['gameplayReminders', t.notificationGameplayReminders],
                  ['sound', t.notificationSound],
                  ['vibration', t.notificationVibration],
                ] as [NotificationPreferenceKey, string][]).map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{label}</span>
                    <SwitchToggle
                      checked={notificationPreferences[key]}
                      label={label}
                      disabled={!notificationPreferences.enabled}
                      onToggle={() => onChangeNotificationPreference(key, !notificationPreferences[key])}
                    />
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </section>

        <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-3">
            <Volume2 className="w-5 h-5 text-slate-800 dark:text-violet-400" />
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.soundEffects}
            </span>
          </div>
          <SwitchToggle
            checked={!muted}
            label={t.soundEffects}
            onToggle={onToggleMute}
          />
        </div>

        <div className="flex flex-col gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <Smartphone className="w-5 h-5 text-slate-800 dark:text-violet-400 shrink-0" />
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                {t.vibration}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                {t.arrowClears}
              </span>
            </div>
          </div>
          <div
            role="radiogroup"
            aria-label={t.vibration}
            className="grid grid-cols-3 gap-0.5 w-full p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70"
          >
            {(['light', 'strong', 'off'] as HapticIntensity[]).map((mode) => {
              const active = hapticIntensity === mode;
              const label =
                mode === 'light'
                  ? t.vibeLight
                  : mode === 'strong'
                    ? t.vibeStrong
                    : t.vibeOff;
              return (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChangeHapticIntensity(mode)}
                  className={`h-10 min-w-0 w-full px-1 rounded-[10px] text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? mode === 'off'
                        ? 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 shadow-xs'
                        : 'bg-violet-600 text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-3">
            <Gauge className="w-5 h-5 text-slate-800 dark:text-violet-400 shrink-0" />
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                {t.fpsLimitTitle}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                {t.fpsLimitHint}
              </span>
            </div>
          </div>
          <div
            role="radiogroup"
            aria-label={t.fpsLimitTitle}
            className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70"
          >
            {([30, 60, 90, 120] as FpsLimit[]).map((fps) => {
              const active = fpsLimit === fps;
              return (
                <button
                  key={fps}
                  type="button"
                  role="radio"
                  aria-label={`${fps} FPS`}
                  aria-checked={active}
                  onClick={() => onChangeFpsLimit(fps)}
                  className={`h-10 rounded-[10px] text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-violet-600 text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {fps}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onOpenTheme();
          }}
          className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 hover:bg-violet-50/50 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 shadow-xs transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <Palette className="w-5 h-5 text-slate-800 dark:text-violet-400" />
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.theme}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
            <span>{themeLabel}</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onOpenLanguage();
          }}
          className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 hover:bg-violet-50/50 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 shadow-xs transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <Globe className="w-5 h-5 text-slate-800 dark:text-violet-400" />
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.language}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
            <span>{t.languageNativeName}</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </button>

        {!adsRemoved && (
          <button
            type="button"
            disabled={iapBusy}
            onClick={() => {
              sound.playClick();
              onRestorePurchases();
            }}
            className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 hover:bg-violet-50/50 dark:hover:bg-slate-800 disabled:opacity-60 border border-violet-100 dark:border-slate-800 shadow-xs transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <RotateCcw className="w-5 h-5 text-slate-800 dark:text-violet-400" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                {t.restorePurchase}
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setShowPrivacy(true);
          }}
          className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 hover:bg-violet-50/50 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 shadow-xs transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <FileText className="w-5 h-5 text-slate-800 dark:text-violet-400" />
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.privacyPolicy}
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        {analyticsAvailable && <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-xs">
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">{t.analyticsConsentTitle}</span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">{t.analyticsConsentHint}</span>
          </div>
          <SwitchToggle checked={analyticsConsent} label={t.analyticsConsentTitle} onToggle={onToggleAnalyticsConsent} />
        </div>}

        {!adsRemoved && (
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenAdPrivacyOptions();
            }}
            className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 hover:bg-violet-50/50 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 shadow-xs transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Shield className="w-5 h-5 text-slate-800 dark:text-violet-400 shrink-0" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {t.adPrivacyOptions}
              </span>
            </div>
            <span className="text-xs font-semibold text-violet-700 dark:text-violet-300 whitespace-nowrap shrink-0">
              {t.adPrivacyManage}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onShareApp();
          }}
          className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 hover:bg-violet-50/50 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 shadow-xs transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <Share2 className="w-5 h-5 text-slate-800 dark:text-violet-400" />
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.shareApp}
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onOpenAbout();
          }}
          className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 hover:bg-violet-50/50 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 shadow-xs transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <Info className="w-5 h-5 text-slate-800 dark:text-violet-400" />
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.aboutLabel}
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>
        </div>
      </div>

      {showPrivacy && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-policy-title"
          className="absolute inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center p-5"
        >
          <div className="w-full max-h-[82%] rounded-3xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 p-5 shadow-2xl flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h3
                  id="privacy-policy-title"
                  className="font-display text-lg font-bold text-slate-950 dark:text-white"
                >
                  {t.privacyPolicy}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {t.privacyUpdated}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPrivacy(false)}
                aria-label={t.close}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>{t.privacySummary}</p>
              <div>
                <h4 className="font-semibold text-slate-900 dark:text-white mb-0.5">
                  {t.privacySectionDataTitle}
                </h4>
                <p>{t.privacySectionDataBody}</p>
              </div>
              <div>
                <h4 className="font-semibold text-slate-900 dark:text-white mb-0.5">
                  {t.privacySectionAccountTitle}
                </h4>
                <p>{t.privacySectionAccountBody}</p>
              </div>
              <div>
                <h4 className="font-semibold text-slate-900 dark:text-white mb-0.5">
                  {t.privacySectionAdsTitle}
                </h4>
                <p>{t.privacySectionAdsBody}</p>
              </div>
              <div>
                <h4 className="font-semibold text-slate-900 dark:text-white mb-0.5">
                  {t.privacySectionBillingTitle}
                </h4>
                <p>{t.privacySectionBillingBody}</p>
              </div>

              {PRIVACY_POLICY_URL && (
                <a
                  href={PRIVACY_POLICY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-violet-700 dark:text-violet-300 font-semibold hover:underline"
                >
                  <span>{t.privacyExternalLink}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowPrivacy(false)}
              className="w-full h-11 rounded-full bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold shrink-0 cursor-pointer"
            >
              {t.gotIt}
            </button>
          </div>
        </div>
      )}

      {showNotificationRationale && (
        <div role="dialog" aria-modal="true" aria-labelledby="notification-rationale-title" className="absolute inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] flex items-center justify-center p-5">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-700 p-5 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <Bell className="w-5 h-5 text-violet-600 dark:text-violet-400" />
              <h3 id="notification-rationale-title" className="font-display text-lg font-bold text-slate-950 dark:text-white">{t.notificationsTitle}</h3>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{t.notificationPermissionRationale}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowNotificationRationale(false)} className="flex-1 h-11 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold">{t.cancel}</button>
              <button type="button" onClick={() => { setShowNotificationRationale(false); onEnableNotifications(); }} className="flex-1 h-11 rounded-full bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold">{t.notificationEnableButton}</button>
            </div>
          </div>
        </div>
      )}

      {statusNotice && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-xl bg-slate-900/95 text-white text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {statusNotice}
        </div>
      )}
    </PhoneShell>
  );
};

/* -------------------------------------------------------------------------- */
/*                            THEME SETTINGS SCREEN                           */
/* -------------------------------------------------------------------------- */

interface ThemeSettingsScreenProps {
  theme: AppTheme;
  language: AppLanguage;
  onSelectTheme: (theme: AppTheme) => void;
  onBack: () => void;
}

export const ThemeSettingsScreen: React.FC<ThemeSettingsScreenProps> = ({
  theme,
  language,
  onSelectTheme,
  onBack,
}) => {
  const t = getTranslations(language);

  const options: Array<{
    id: AppTheme;
    label: string;
    desc: string;
    icon: React.ReactNode;
    previewBg: string;
  }> = [
    {
      id: 'light',
      label: t.themeLight,
      desc: t.themeLightDesc,
      icon: <Sun className="w-5 h-5 text-amber-500" />,
      previewBg: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60',
    },
    {
      id: 'dark',
      label: t.themeDark,
      desc: t.themeDarkDesc,
      icon: <Moon className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />,
      previewBg: 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800/60',
    },
    {
      id: 'system',
      label: t.themeSystem,
      desc: t.themeSystemDesc,
      icon: <Monitor className="w-5 h-5 text-violet-600 dark:text-violet-400" />,
      previewBg: 'bg-violet-50 dark:bg-violet-950/40 border-violet-200 dark:border-violet-800/60',
    },
  ];

  return (
    <PhoneShell>
      <div className="flex-1 flex flex-col min-h-0 animate-screen-enter-right">
        <SubHeader title={t.theme} onBack={onBack} />

        <div className="flex-1 px-5 pb-7 pt-2 flex flex-col justify-between gap-4 min-h-0">
          <div className="flex flex-col gap-3">
            {options.map((opt) => {
              const selected = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    sound.playClick();
                    onSelectTheme(opt.id);
                  }}
                  className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                    selected
                      ? 'bg-violet-50/90 dark:bg-slate-800/90 border-violet-500 dark:border-violet-400 shadow-[0_8px_20px_rgba(109,40,217,0.12)]'
                      : 'bg-white dark:bg-slate-900 hover:bg-violet-50/40 dark:hover:bg-slate-800/70 border-violet-100 dark:border-slate-800 shadow-xs'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${opt.previewBg}`}
                    >
                      {opt.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-base text-slate-950 dark:text-white leading-tight">
                        {opt.label}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {opt.desc}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      selected
                        ? 'bg-violet-600 text-white'
                        : 'border-2 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onBack();
            }}
            className="w-full h-11 rounded-full bg-white dark:bg-slate-900 hover:bg-violet-50 dark:hover:bg-slate-800 border border-violet-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.back}</span>
          </button>
        </div>
      </div>
    </PhoneShell>
  );
};

/* -------------------------------------------------------------------------- */
/*                          LANGUAGE SETTINGS SCREEN                          */
/* -------------------------------------------------------------------------- */

interface LanguageSettingsScreenProps {
  language: AppLanguage;
  onSelectLanguage: (language: AppLanguage) => void;
  onBack: () => void;
}

export const LanguageSettingsScreen: React.FC<LanguageSettingsScreenProps> = ({
  language,
  onSelectLanguage,
  onBack,
}) => {
  const t = getTranslations(language);

  const options: Array<{
    id: AppLanguage;
    nativeName: string;
    englishName: string;
    badge: string;
  }> = [
    {
      id: 'English',
      nativeName: 'English',
      englishName: 'English',
      badge: 'EN',
    },
    {
      id: 'Hindi',
      nativeName: 'हिन्दी',
      englishName: 'Hindi',
      badge: 'हि',
    },
    {
      id: 'Gujarati',
      nativeName: 'ગુજરાતી',
      englishName: 'Gujarati',
      badge: 'ગુ',
    },
  ];

  return (
    <PhoneShell>
      <div className="flex-1 flex flex-col min-h-0 animate-screen-enter-right">
        <SubHeader title={t.language} onBack={onBack} />

        <div className="flex-1 px-5 pb-7 pt-2 flex flex-col justify-between gap-4 min-h-0">
          <div className="flex flex-col gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400 px-1">
              {t.languageHint}
            </p>
            {options.map((opt) => {
              const selected = language === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    sound.playClick();
                    onSelectLanguage(opt.id);
                  }}
                  className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                    selected
                      ? 'bg-violet-50/90 dark:bg-slate-800/90 border-violet-500 dark:border-violet-400 shadow-[0_8px_20px_rgba(109,40,217,0.12)]'
                      : 'bg-white dark:bg-slate-900 hover:bg-violet-50/40 dark:hover:bg-slate-800/70 border-violet-100 dark:border-slate-800 shadow-xs'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-violet-50 dark:bg-violet-950/50 border border-violet-200 dark:border-violet-800/60 flex items-center justify-center font-display font-bold text-sm text-violet-700 dark:text-violet-300 shrink-0">
                      {opt.badge}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-base text-slate-950 dark:text-white leading-tight">
                        {opt.nativeName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {opt.englishName}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      selected
                        ? 'bg-violet-600 text-white'
                        : 'border-2 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onBack();
            }}
            className="w-full h-11 rounded-full bg-white dark:bg-slate-900 hover:bg-violet-50 dark:hover:bg-slate-800 border border-violet-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.back}</span>
          </button>
        </div>
      </div>
    </PhoneShell>
  );
};

/* -------------------------------------------------------------------------- */
/*                            ABOUT SETTINGS SCREEN                           */
/* -------------------------------------------------------------------------- */

interface AboutSettingsScreenProps {
  language: AppLanguage;
  portfolioOpen?: boolean;
  onSetPortfolioOpen?: (open: boolean) => void;
  onOpenPrivacy: () => void;
  onShareApp: () => void;
  onBack: () => void;
}

export const AboutSettingsScreen: React.FC<AboutSettingsScreenProps> = ({
  language,
  portfolioOpen,
  onSetPortfolioOpen,
  onOpenPrivacy,
  onShareApp,
  onBack,
}) => {
  const [localPortfolio, setLocalPortfolio] = useState(false);
  const [showLicenses, setShowLicenses] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const showPortfolio = portfolioOpen ?? localPortfolio;
  const setShowPortfolio = (open: boolean) => {
    setLocalPortfolio(open);
    onSetPortfolioOpen?.(open);
  };
  const t = getTranslations(language);
  const labels = {
    English: {
      description: 'Challenge your mind, find the correct sequence and escape every puzzle. Every arrow matters. Every move counts.',
      website: 'Official Website',
      contact: 'Contact & Support',
      terms: 'Terms & Conditions',
      rate: 'Rate Our Game',
      share: 'Share Game',
      licenses: 'Open Source Licenses',
      termsInfo: 'For the current Terms & Conditions, please contact KenoraTech Support.',
      contactTerms: 'Contact Support',
      licenseIntro: 'This app includes these direct open-source dependencies:',
      footer: 'Made with passion in India',
      allRights: 'All rights reserved.',
    },
    Hindi: {
      description: 'अपने दिमाग को चुनौती दें, सही क्रम खोजें और हर पहेली से बाहर निकलें। हर तीर मायने रखता है। हर चाल महत्वपूर्ण है।',
      website: 'आधिकारिक वेबसाइट',
      contact: 'संपर्क और सहायता',
      terms: 'नियम और शर्तें',
      rate: 'हमारे गेम को रेट करें',
      share: 'गेम शेयर करें',
      licenses: 'ओपन सोर्स लाइसेंस',
      termsInfo: 'वर्तमान नियमों और शर्तों के लिए KenoraTech सहायता से संपर्क करें।',
      contactTerms: 'सहायता से संपर्क करें',
      licenseIntro: 'इस ऐप में ये सीधे ओपन-सोर्स डिपेंडेंसी शामिल हैं:',
      footer: 'भारत में लगन से बनाया गया',
      allRights: 'सर्वाधिकार सुरक्षित।',
    },
    Gujarati: {
      description: 'તમારા મગજને પડકારો, યોગ્ય ક્રમ શોધો અને દરેક પઝલમાંથી બહાર નીકળો. દરેક તીર મહત્વનું છે. દરેક ચાલ ગણાય છે.',
      website: 'સત્તાવાર વેબસાઇટ',
      contact: 'સંપર્ક અને સહાય',
      terms: 'નિયમો અને શરતો',
      rate: 'અમારી ગેમને રેટ કરો',
      share: 'ગેમ શેર કરો',
      licenses: 'ઓપન સોર્સ લાઇસન્સ',
      termsInfo: 'વર્તમાન નિયમો અને શરતો માટે KenoraTech સપોર્ટનો સંપર્ક કરો.',
      contactTerms: 'સપોર્ટનો સંપર્ક કરો',
      licenseIntro: 'આ એપમાં આ સીધી ઓપન-સોર્સ ડિપેન્ડન્સી સામેલ છે:',
      footer: 'ભારતમાં ઉત્સાહથી બનાવ્યું',
      allRights: 'બધા અધિકારો સુરક્ષિત.',
    },
  }[language];
  const rowClassName =
    'w-full min-h-9 px-0.5 flex items-center gap-2.5 text-left text-[13px] text-slate-800 dark:text-slate-100 hover:text-violet-700 dark:hover:text-violet-300 transition-colors cursor-pointer';
  const supportMail = 'mailto:support@kenoratech.com';
  const playStoreUrl = 'https://play.google.com/store/apps/details?id=com.arrows.puzzle';

  const actionRow = (
    icon: React.ReactNode,
    label: string,
    onClick: () => void,
  ) => (
    <button
      type="button"
      onClick={() => {
        sound.playClick();
        onClick();
      }}
      className={rowClassName}
    >
      <span className="w-4 h-4 shrink-0 text-slate-700 dark:text-slate-300">
        {icon}
      </span>
      <span className="flex-1">{label}</span>
      <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
    </button>
  );

  const externalRow = (
    icon: React.ReactNode,
    label: string,
    href: string,
  ) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => sound.playClick()}
      className={rowClassName}
    >
      <span className="w-4 h-4 shrink-0 text-slate-700 dark:text-slate-300">
        {icon}
      </span>
      <span className="flex-1">{label}</span>
      <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
    </a>
  );

  return (
    <PhoneShell showWaves={false}>
      <div className="flex-1 flex flex-col min-h-0 animate-screen-enter-right">
        <header className="h-12 px-4 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              sound.unlockAndSyncMusic();
              sound.playClick();
              onBack();
            }}
            aria-label={t.back}
            className="w-8 h-8 -ml-1 rounded-full text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
            {t.aboutLabel}
          </h2>
        </header>

        <main className="flex-1 min-h-0 overflow-y-auto px-4 pb-4">
          <section className="flex flex-col items-center text-center pt-3 pb-4">
            <div className="w-20 h-20 rounded-2xl bg-slate-950 flex items-center justify-center overflow-hidden">
              <img
                src="/assets/arrows/app-icon.png"
                alt="Arrows Logic Escape app icon"
                className="w-full h-full p-1.5 object-contain"
              />
            </div>
            <h1 className="mt-2 font-display text-lg font-semibold leading-tight text-slate-950 dark:text-white">
              Arrows Logic Escape
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t.subtitle}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Version 1.0.0
            </p>
            <p className="mt-5 max-w-[520px] text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {labels.description}
            </p>
          </section>

          <div className="border-t border-slate-200 dark:border-slate-800" />
          <nav aria-label="About links" className="py-2">
            {actionRow(<Code className="w-4 h-4" />, 'Developed by KenoraTech', () => setShowPortfolio(true))}
            {externalRow(<Globe className="w-4 h-4" />, labels.website, PORTFOLIO_HREF)}
            {externalRow(<Mail className="w-4 h-4" />, labels.contact, supportMail)}
            {actionRow(<ShieldCheck className="w-4 h-4" />, t.privacyPolicy, onOpenPrivacy)}
            {actionRow(<FileText className="w-4 h-4" />, labels.terms, () => setShowTerms(true))}
            {externalRow(<Star className="w-4 h-4" />, labels.rate, playStoreUrl)}
            {actionRow(<Share2 className="w-4 h-4" />, labels.share, onShareApp)}
            {actionRow(<BookOpen className="w-4 h-4" />, labels.licenses, () => setShowLicenses(true))}
          </nav>

          <footer className="border-t border-slate-200 dark:border-slate-800 pt-4 pb-1 text-center">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">KenoraTech</p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{labels.footer}</p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              © 2026 KenoraTech. {labels.allRights}
            </p>
          </footer>
        </main>
      </div>

      {showPortfolio && (
        <PortfolioPreviewBox
          language={language}
          onClose={() => setShowPortfolio(false)}
        />
      )}
      {(showLicenses || showTerms) && (
        <div
          role="dialog"
          aria-modal="true"
          className="absolute inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] flex items-center justify-center p-5"
        >
          <div className="w-full max-w-[340px] max-h-[82%] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                {showLicenses ? labels.licenses : labels.terms}
              </h2>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setShowLicenses(false);
                  setShowTerms(false);
                }}
                aria-label={t.close}
                className="w-7 h-7 rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {showLicenses ? (
              <div className="p-4 overflow-y-auto">
                <p className="text-xs text-slate-600 dark:text-slate-300 mb-3">{labels.licenseIntro}</p>
                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-200">
                  <li>@capacitor-community/admob — MIT</li>
                  <li>@capacitor/android — MIT</li>
                  <li>@capacitor/app — MIT</li>
                  <li>@capacitor/core — MIT</li>
                  <li>@capacitor/local-notifications — MIT</li>
                  <li>@capgo/native-purchases — MPL-2.0</li>
                  <li>lucide-react — ISC</li>
                  <li>react — MIT</li>
                  <li>react-dom — MIT</li>
                </ul>
              </div>
            ) : (
              <div className="p-4 flex flex-col gap-3">
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{labels.termsInfo}</p>
                <a
                  href={`${supportMail}?subject=Terms%20%26%20Conditions`}
                  className="h-10 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Mail className="w-4 h-4" />
                  {labels.contactTerms}
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </PhoneShell>
  );
};
