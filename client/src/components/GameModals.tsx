import React, { useEffect, useRef, useState } from 'react';
import {
  Clapperboard,
  Coins,
  Crown,
  Grid,
  HeartCrack,
  HelpCircle,
  Home,
  Lightbulb,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings,
  Star,
  X,
} from 'lucide-react';
import { getTranslations } from '../game/i18n';
import {
  AppLanguage,
  CAMPAIGN_WIN_COINS,
  ChallengeModeId,
  DifficultyTier,
  GameOverReason,
  HINT_COST_SINGLE,
  HINT_PACK_COST,
  HINT_PACK_SIZE,
  Particle,
  PlayOverlay,
  TOTAL_LEVELS,
} from '../game/types';
import { LavenderWaves } from './PhoneShell';

interface GameModalsProps {
  overlay: PlayOverlay;
  language: AppLanguage;
  levelNumber: number;
  difficulty: DifficultyTier;
  isDaily?: boolean;
  isCustom?: boolean;
  challengeMode?: ChallengeModeId;
  gameOverReason?: GameOverReason;
  challengeBonusCoins?: number;
  moves: number;
  bestMoves?: number;
  isNewBestMoves?: boolean;
  earnedStars: number;
  coins: number;
  canReplayTutorial?: boolean;
  adLoading?: boolean;
  bonusCoinsClaimed?: boolean;
  onResume: () => void;
  onRestart: () => void;
  onNextLevel: () => void;
  onWatchAdRevive?: () => void;
  onWatchAdBonusCoins?: () => void;
  onOpenLevels: () => void;
  onOpenSettings: () => void;
  onReplayTutorial?: () => void;
  onMainMenu: () => void;
}

const CONFETTI_COLORS = [
  '#7C3AED',
  '#4F46E5',
  '#F59E0B',
  '#10B981',
  '#F43F5E',
  '#0EA5E9',
];

export const GameModals: React.FC<GameModalsProps> = ({
  overlay,
  language,
  levelNumber,
  difficulty,
  isDaily,
  isCustom = false,
  challengeMode = 'NONE',
  gameOverReason = 'hearts',
  challengeBonusCoins = 0,
  moves,
  bestMoves,
  isNewBestMoves = false,
  earnedStars,
  coins,
  canReplayTutorial,
  adLoading = false,
  bonusCoinsClaimed = false,
  onResume,
  onRestart,
  onNextLevel,
  onWatchAdRevive,
  onWatchAdBonusCoins,
  onOpenLevels,
  onOpenSettings,
  onReplayTutorial,
  onMainMenu,
}) => {
  const t = getTranslations(language);
  const difficultyLabel = t.difficulty[difficulty];
  const [confetti, setConfetti] = useState<Particle[]>([]);
  const confettiSvgRef = useRef<SVGSVGElement | null>(null);
  const [reduceMotion, setReduceMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setReduceMotion(preference.matches);
    updatePreference();
    if (preference.addEventListener) {
      preference.addEventListener('change', updatePreference);
      return () => preference.removeEventListener('change', updatePreference);
    }
    preference.addListener?.(updatePreference);
    return () => preference.removeListener?.(updatePreference);
  }, []);

  useEffect(() => {
    if (overlay !== 'LEVEL_COMPLETE') {
      setConfetti([]);
      return;
    }

    if (reduceMotion) {
      setConfetti([]);
      return;
    }

    const start = performance.now();
    const burst: Particle[] = Array.from({ length: 36 }).map((_, idx) => {
      const spreadAngle = -Math.PI / 2 + (Math.random() - 0.5) * 2.1;
      const speed = 130 + Math.random() * 220;
      return {
        x: 200 + (Math.random() - 0.5) * 90,
        y: 165 + (Math.random() - 0.5) * 24,
        vx: Math.cos(spreadAngle) * speed,
        vy: Math.sin(spreadAngle) * speed - 40,
        color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
        size: 5 + Math.random() * 4.5,
        bornAt: start + (idx % 6) * 25,
        life: 1.45 + Math.random() * 0.65,
      };
    });
    setConfetti(burst);
  }, [overlay, reduceMotion]);

  useEffect(() => {
    if (confetti.length === 0) return;
    const svg = confettiSvgRef.current;
    if (!svg) return;
    let running = true;
    let raf = 0;
    const nodes = Array.from(svg.querySelectorAll<SVGElement>('[data-confetti-index]'));
    const maxLifeEnd = Math.max(...confetti.map((particle) => particle.bornAt + particle.life * 1000));
    const setAttribute = (element: Element, name: string, value: number | string) => {
      const next = String(value);
      if (element.getAttribute(name) !== next) element.setAttribute(name, next);
    };
    const frame = (timestamp: number) => {
      raf = 0;
      if (!running) return;
      if (document.visibilityState !== 'visible') return;
      confetti.forEach((particle, index) => {
        const node = nodes[index];
        if (!node) return;
        const ageMs = timestamp - particle.bornAt;
        const progress = ageMs / (particle.life * 1000);
        if (ageMs < 0 || progress >= 1) {
          setAttribute(node, 'opacity', 0);
          if (progress >= 1) node.setAttribute('display', 'none');
          return;
        }
        node.removeAttribute('display');
        const age = ageMs / 1000;
        const x = particle.x + particle.vx * age;
        const y = particle.y + particle.vy * age + 240 * age * age;
        const opacity = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1;
        setAttribute(node, 'opacity', opacity);
        if (index % 3 === 0) {
          setAttribute(node, 'cx', x);
          setAttribute(node, 'cy', y);
        } else {
          setAttribute(node, 'x', x - particle.size * 0.55);
          setAttribute(node, 'y', y - particle.size * 0.32);
          setAttribute(node, 'transform', `rotate(${(index * 37 + age * (index % 2 === 0 ? 220 : -220)) % 360} ${x} ${y})`);
        }
      });
      if (timestamp < maxLifeEnd) {
        raf = requestAnimationFrame(frame);
      } else {
        setConfetti([]);
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        cancelAnimationFrame(raf);
        raf = 0;
        return;
      }
      if (raf === 0) raf = requestAnimationFrame(frame);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    if (document.visibilityState === 'visible') raf = requestAnimationFrame(frame);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [confetti]);

  if (overlay === 'NONE') {
    return null;
  }

  const hasNextLevel =
    !isDaily && !isCustom && challengeMode === 'NONE' && levelNumber < TOTAL_LEVELS;

  const headerSubtitle = isCustom
    ? `${t.customLevelLabel} · ${difficultyLabel}`
    : isDaily
      ? `${t.daily} · ${difficultyLabel}`
      : `${t.levelLabel(levelNumber)} · ${difficultyLabel}`;

  if (overlay === 'PAUSED') {
    return (
      <div className="absolute inset-0 z-40 flex items-center justify-center p-5 bg-slate-950/35 backdrop-blur-[3px]">
        <div className="relative w-full rounded-3xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-[0_24px_60px_rgba(15,23,42,0.28)] px-6 pt-9 pb-6 flex flex-col gap-4">
          {/* Overlapping top purple pause badge */}
          <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-12 h-12 rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-[0_8px_20px_rgba(109,40,217,0.35)] border-4 border-white dark:border-slate-900">
            <Pause className="w-5 h-5 fill-white" />
          </div>

          <button
            type="button"
            onClick={onResume}
            aria-label="Close pause menu"
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="text-center">
            <h2 className="font-display text-3xl font-bold text-slate-950 dark:text-white">
              {t.paused}
            </h2>
            <p className="text-xs font-mono-num text-slate-400 dark:text-slate-500 mt-0.5">
              {headerSubtitle}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={onResume}
              className="w-full h-12 rounded-full bg-gradient-to-r from-emerald-500 to-green-500 hover:brightness-105 text-white font-display font-bold text-base shadow-[0_8px_20px_rgba(16,185,129,0.28)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>{t.resume}</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="w-full h-11 rounded-full bg-white dark:bg-slate-800 hover:bg-violet-50/70 dark:hover:bg-slate-700 border border-violet-100 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm shadow-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-violet-600 dark:text-violet-400" />
              <span>{t.restart}</span>
            </button>

            {canReplayTutorial && onReplayTutorial && (
              <button
                type="button"
                onClick={onReplayTutorial}
                className="w-full h-11 rounded-full bg-white dark:bg-slate-800 hover:bg-violet-50/70 dark:hover:bg-slate-700 border border-violet-100 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm shadow-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>{t.howToPlay}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenLevels}
              className="w-full h-11 rounded-full bg-white dark:bg-slate-800 hover:bg-violet-50/70 dark:hover:bg-slate-700 border border-violet-100 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm shadow-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Grid className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>{t.levels}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full h-11 rounded-full bg-white dark:bg-slate-800 hover:bg-violet-50/70 dark:hover:bg-slate-700 border border-violet-100 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm shadow-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              <span>{t.settings}</span>
            </button>

            <button
              type="button"
              onClick={onMainMenu}
              className="w-full h-11 rounded-full bg-white dark:bg-slate-800 hover:bg-violet-50/70 dark:hover:bg-slate-700 border border-violet-100 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm shadow-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>{t.home}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (overlay === 'LEVEL_COMPLETE') {
    return (
      <div className="absolute inset-0 z-40 bg-white dark:bg-slate-950 flex flex-col overflow-hidden">
        <LavenderWaves />

        {/* Lightweight Particle Confetti Burst */}
        {confetti.length > 0 && (
          <svg
            ref={confettiSvgRef}
            viewBox="0 0 400 820"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full z-20"
          >
            {confetti.map((pt, idx) => {
              return idx % 3 === 0 ? (
                <circle
                  key={`vc-${pt.bornAt}-${idx}`}
                  data-confetti-index={idx}
                  cx={pt.x}
                  cy={pt.y}
                  r={pt.size * 0.48}
                  fill={pt.color}
                  opacity={0}
                />
              ) : (
                <rect
                  key={`vc-${pt.bornAt}-${idx}`}
                  data-confetti-index={idx}
                  x={pt.x - pt.size * 0.55}
                  y={pt.y - pt.size * 0.32}
                  width={pt.size * 1.1}
                  height={pt.size * 0.64}
                  rx={1.5}
                  fill={pt.color}
                  opacity={0}
                  transform={`rotate(${idx * 37} ${pt.x} ${pt.y})`}
                />
              );
            })}
          </svg>
        )}

        <div className="relative z-10 flex-1 px-6 py-8 flex flex-col items-center justify-center gap-5 text-center animate-screen-enter-up">
          {/* Golden Crown with Burst Rays */}
          <div className="relative w-24 h-20 flex items-center justify-center">
            <svg
              viewBox="0 0 120 96"
              aria-hidden="true"
              className="absolute inset-0 w-full h-full pointer-events-none"
            >
              <line x1="20" y1="36" x2="8" y2="28" stroke="#F43F5E" strokeWidth="3" strokeLinecap="round" />
              <line x1="18" y1="54" x2="4" y2="56" stroke="#8B5CF6" strokeWidth="3" strokeLinecap="round" />
              <line x1="100" y1="36" x2="112" y2="28" stroke="#F43F5E" strokeWidth="3" strokeLinecap="round" />
              <line x1="102" y1="54" x2="116" y2="56" stroke="#8B5CF6" strokeWidth="3" strokeLinecap="round" />
              <circle cx="42" cy="14" r="3" fill="#FBBF24" />
              <circle cx="60" cy="8" r="3.5" fill="#F59E0B" />
              <circle cx="78" cy="14" r="3" fill="#FBBF24" />
            </svg>
            <Crown className="w-14 h-14 text-amber-400 fill-amber-400 drop-shadow-sm" />
          </div>

          {!isDaily && !isCustom && challengeMode === 'NONE' && (
            <div className="flex flex-col items-center gap-1 -mb-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-violet-600 dark:text-violet-300">
                {t.levelSummary}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {t.levelLabel(levelNumber)} · {difficultyLabel}
              </span>
            </div>
          )}

          <h2 className="font-display text-3xl font-bold text-slate-950 dark:text-white leading-tight whitespace-pre-line">
            {isDaily || challengeMode !== 'NONE'
              ? t.challengeCompletedTitle
              : t.levelCompletedTitle}
          </h2>

          {/* Stars Earned Showcase */}
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-3">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`w-11 h-11 transition-transform ${
                    idx <= earnedStars
                      ? 'text-amber-400 fill-amber-400 scale-105 drop-shadow-xs'
                      : 'text-slate-200 dark:text-slate-800 fill-slate-200 dark:fill-slate-800'
                  }`}
                />
              ))}
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t.starsEarnedLabel} ·{' '}
              <span className="font-mono-num font-bold text-slate-800 dark:text-slate-200">
                {earnedStars}/3
              </span>
            </span>
          </div>

          {/* Moves Taken vs. Best Moves Comparison Card */}
          {(() => {
            const effectiveBest = bestMoves ?? moves;
            const delta = Math.max(0, moves - effectiveBest);
            const isCampaign =
              !isDaily && !isCustom && challengeMode === 'NONE';
            const comparisonText = isNewBestMoves
              ? t.newBestTag
              : delta === 0
                ? t.matchedBestTag
                : t.deltaFromBest(delta);

            return (
              <div className="w-full rounded-2xl bg-violet-50/70 dark:bg-slate-900 border border-violet-100 dark:border-slate-800 p-3.5 flex flex-col gap-2.5">
                <div className="grid grid-cols-2 divide-x divide-violet-200/80 dark:divide-slate-800">
                  <div className="flex flex-col items-center pr-2">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {t.movesTakenLabel}
                    </span>
                    <span className="font-mono-num text-2xl font-bold text-slate-950 dark:text-white mt-0.5">
                      {moves}
                    </span>
                  </div>
                  <div className="flex flex-col items-center pl-2">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {t.bestMovesLabel}
                    </span>
                    <span className="font-mono-num text-2xl font-bold text-violet-700 dark:text-violet-300 mt-0.5">
                      {effectiveBest}
                    </span>
                  </div>
                </div>

                {isCampaign && (
                  <div className="pt-2 border-t border-violet-100 dark:border-slate-800 flex items-center justify-center">
                    <span
                      className={`text-xs font-bold font-mono-num ${
                        isNewBestMoves
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : delta === 0
                            ? 'text-violet-700 dark:text-violet-300'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {comparisonText}
                    </span>
                  </div>
                )}
              </div>
            );
          })()}

          {!isDaily && (
            <div className="flex flex-col items-center gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono-num font-semibold text-amber-700 dark:text-amber-300">
                <Coins className="w-4 h-4 text-amber-500" />
                <span>
                  {t.plusCampaignCoins(
                    (isCustom ? 10 : CAMPAIGN_WIN_COINS) + challengeBonusCoins
                  )}
                </span>
                <span aria-hidden="true" className="text-slate-400">
                  ·
                </span>
                <span className="text-slate-600 dark:text-slate-400">
                  {t.totalCoins(coins)}
                </span>
              </div>

              {onWatchAdBonusCoins &&
                (bonusCoinsClaimed ? (
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {t.bonusCoinsClaimed}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={adLoading}
                    onClick={onWatchAdBonusCoins}
                    className="h-9 px-4 rounded-full bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-300 dark:border-amber-700/70 disabled:opacity-60 text-amber-800 dark:text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Clapperboard className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
                    <span>{adLoading ? t.loadingAd : t.bonusCoinsBtn}</span>
                  </button>
                ))}
            </div>
          )}

          <div className="w-full flex flex-col items-center gap-3 pt-1">
            {hasNextLevel ? (
              <button
                type="button"
                onClick={onNextLevel}
                className="w-full h-13 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-105 text-white font-display font-bold text-lg shadow-[0_12px_26px_rgba(109,40,217,0.3)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <span>{t.nextLevel}</span>
                <Play className="w-4 h-4 fill-white" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onMainMenu}
                className="w-full h-13 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-105 text-white font-display font-bold text-lg shadow-[0_12px_26px_rgba(109,40,217,0.3)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>{t.backToHome}</span>
              </button>
            )}

            <div className="w-full flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="flex-1 h-11 px-4 rounded-full bg-violet-50 dark:bg-slate-900 hover:bg-violet-100 dark:hover:bg-slate-800 border border-violet-200/80 dark:border-slate-700 text-indigo-700 dark:text-violet-300 font-display font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t.replayLevel}</span>
              </button>
              {!isDaily && (
                <button
                  type="button"
                  onClick={onOpenLevels}
                  aria-label={t.levels}
                  title={t.levels}
                  className="w-11 h-11 rounded-full bg-violet-50 dark:bg-slate-900 hover:bg-violet-100 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 text-indigo-700 dark:text-violet-300 flex items-center justify-center shadow-xs transition-colors cursor-pointer shrink-0"
                >
                  <Grid className="w-5 h-5" />
                </button>
              )}
              <button
                type="button"
                onClick={onMainMenu}
                aria-label={t.home}
                title={t.home}
                className="w-11 h-11 rounded-full bg-violet-50 dark:bg-slate-900 hover:bg-violet-100 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 text-indigo-700 dark:text-violet-300 flex items-center justify-center shadow-xs transition-colors cursor-pointer shrink-0"
              >
                <Home className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-40 bg-white dark:bg-slate-950 flex flex-col overflow-hidden">
      <LavenderWaves />

      <div className="relative z-10 flex-1 px-6 py-8 flex flex-col items-center justify-center gap-5 text-center">
        {/* Cracked Heart with Burst Rays */}
        <div className="relative w-24 h-20 flex items-center justify-center">
          <svg
            viewBox="0 0 120 96"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <line x1="20" y1="30" x2="6" y2="20" stroke="#FB7185" strokeWidth="3" strokeLinecap="round" />
            <line x1="16" y1="50" x2="2" y2="50" stroke="#FB7185" strokeWidth="3" strokeLinecap="round" />
            <line x1="22" y1="68" x2="10" y2="76" stroke="#FB7185" strokeWidth="3" strokeLinecap="round" />
            <line x1="100" y1="30" x2="114" y2="20" stroke="#FB7185" strokeWidth="3" strokeLinecap="round" />
            <line x1="104" y1="50" x2="118" y2="50" stroke="#FB7185" strokeWidth="3" strokeLinecap="round" />
            <line x1="98" y1="68" x2="110" y2="76" stroke="#FB7185" strokeWidth="3" strokeLinecap="round" />
          </svg>
          <HeartCrack className="w-14 h-14 text-rose-500 fill-rose-500/15" />
        </div>

        <div className="flex flex-col gap-1">
          <h2 className="font-display text-3xl font-bold text-slate-950 dark:text-white">
            {t.gameOver}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {gameOverReason === 'moves'
              ? t.outOfMoves
              : gameOverReason === 'time'
                ? t.outOfTime
                : t.outOfHearts}
          </p>
        </div>

        {/* 3-Column Card: Level | Moves | Best */}
        <div className="w-full grid grid-cols-3 divide-x divide-violet-100 dark:divide-slate-800 py-3.5 px-2 rounded-2xl bg-violet-50/70 dark:bg-slate-900 border border-violet-100 dark:border-slate-800">
          <div className="flex flex-col items-center">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t.levelShort}
            </span>
            <span className="font-mono-num text-xl font-bold text-slate-950 dark:text-white mt-0.5">
              {isCustom ? t.customLevelLabel : isDaily ? t.dailyShort : levelNumber}
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t.moves}
            </span>
            <span className="font-mono-num text-xl font-bold text-slate-950 dark:text-white mt-0.5">
              {moves}
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t.best}
            </span>
            <span className="font-mono-num text-xl font-bold text-slate-950 dark:text-white mt-0.5">
              {bestMoves ?? '—'}
            </span>
          </div>
        </div>

        <div className="w-full flex flex-col gap-2.5 pt-1">
          {onWatchAdRevive && (
            <button
              type="button"
              disabled={adLoading}
              onClick={onWatchAdRevive}
              className="w-full h-12 rounded-full bg-gradient-to-r from-emerald-500 to-green-500 hover:brightness-105 disabled:opacity-60 text-white font-display font-bold text-base shadow-[0_10px_24px_rgba(16,185,129,0.28)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Clapperboard className="w-4 h-4" />
              <span>{adLoading ? t.loadingAd : t.watchAdRevive}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRestart}
            className="w-full h-13 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 hover:brightness-105 text-white font-display font-bold text-lg shadow-[0_10px_24px_rgba(244,63,94,0.3)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <span>{t.retry}</span>
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenLevels}
            className="w-full h-11 rounded-full bg-white dark:bg-slate-900 hover:bg-violet-50/70 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm shadow-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Grid className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>{t.levels}</span>
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="w-full h-11 rounded-full bg-white dark:bg-slate-900 hover:bg-violet-50/70 dark:hover:bg-slate-800 border border-violet-100 dark:border-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm shadow-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>{t.home}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface HintShopModalProps {
  open: boolean;
  language: AppLanguage;
  coins: number;
  hints: number;
  canUseHintNow?: boolean;
  adLoading?: boolean;
  onBuyHints: (amount: number, cost: number) => void;
  onWatchAdHint?: () => void;
  onUseHintNow?: () => void;
  onOpenCoinStore?: () => void;
  onClose: () => void;
}

export const HintShopModal: React.FC<HintShopModalProps> = ({
  open,
  language,
  coins,
  hints,
  canUseHintNow,
  adLoading = false,
  onBuyHints,
  onWatchAdHint,
  onUseHintNow,
  onOpenCoinStore,
  onClose,
}) => {
  if (!open) return null;

  const t = getTranslations(language);
  const canBuySingle = coins >= HINT_COST_SINGLE;
  const canBuyPack = coins >= HINT_PACK_COST;

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center p-5 bg-slate-950/40 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hint-shop-title"
    >
      <div className="relative w-full rounded-3xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shadow-[0_24px_60px_rgba(15,23,42,0.28)] px-6 pt-8 pb-6 flex flex-col gap-4">
        <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-12 h-12 rounded-full bg-[#FFE600] text-slate-950 flex items-center justify-center shadow-[0_6px_18px_rgba(234,179,8,0.35)] border-4 border-white dark:border-slate-900">
          <Lightbulb className="w-5 h-5 stroke-[2.3]" />
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center">
          <h2
            id="hint-shop-title"
            className="font-display text-2xl font-bold text-slate-950 dark:text-white"
          >
            {t.hintShop}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t.hintShopSubtitle}
          </p>
        </div>

        {/* Current Wallet & Hint Inventory */}
        <div className="grid grid-cols-2 divide-x divide-violet-100 dark:divide-slate-800 py-3 rounded-2xl bg-violet-50/70 dark:bg-slate-800/60 border border-violet-100 dark:border-slate-800">
          <div className="flex flex-col items-center">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t.coins}
            </span>
            <div className="inline-flex items-center gap-1.5 font-mono-num text-lg font-bold text-slate-950 dark:text-white mt-0.5">
              <Coins className="w-4 h-4 text-amber-500" />
              <span>{coins.toLocaleString(t.localeCode)}</span>
              {onOpenCoinStore && (
                <button
                  type="button"
                  onClick={onOpenCoinStore}
                  aria-label={t.coinStoreTitle}
                  title={t.coinStoreTitle}
                  className="ml-0.5 w-5 h-5 rounded-full bg-amber-500 hover:bg-amber-600 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3 stroke-[3]" />
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t.hints}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono-num text-lg font-bold text-slate-950 dark:text-white mt-0.5">
              <Lightbulb className="w-4 h-4 text-amber-500" />
              <span>{hints}</span>
            </span>
          </div>
        </div>

        {/* Purchase Options */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Lightbulb className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-slate-950 dark:text-white">
                  {t.oneHint}
                </div>
                <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                  {t.coinsAmount(HINT_COST_SINGLE)}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={!canBuySingle}
              onClick={() => onBuyHints(1, HINT_COST_SINGLE)}
              className={`h-10 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                canBuySingle
                  ? 'bg-violet-600 hover:bg-violet-700 text-white shadow-xs cursor-pointer'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
              }`}
            >
              <Coins className="w-3.5 h-3.5" />
              <span>{HINT_COST_SINGLE}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Lightbulb className="w-5 h-5 fill-amber-400/40" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-slate-950 dark:text-white">
                  {t.hintsPack(HINT_PACK_SIZE)}
                </div>
                <div className="text-xs font-mono-num text-amber-700 dark:text-amber-300">
                  {t.coinsAmount(HINT_PACK_COST)} · {t.saveTen}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={!canBuyPack}
              onClick={() => onBuyHints(HINT_PACK_SIZE, HINT_PACK_COST)}
              className={`h-10 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                canBuyPack
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white shadow-xs cursor-pointer'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
              }`}
            >
              <Coins className="w-3.5 h-3.5" />
              <span>{HINT_PACK_COST}</span>
            </button>
          </div>

          {onWatchAdHint && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <Clapperboard className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-slate-950 dark:text-white">
                    {t.freeHint}
                  </div>
                  <div className="text-xs text-emerald-700 dark:text-emerald-300">
                    {t.watchShortAd}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={adLoading}
                onClick={onWatchAdHint}
                className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Clapperboard className="w-3.5 h-3.5" />
                <span>{adLoading ? t.loadingShort : t.watch}</span>
              </button>
            </div>
          )}
        </div>

        {!canBuySingle && (
          <p className="text-center text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {t.earnCoinsTip}
          </p>
        )}

        <div className="flex items-center gap-2.5 pt-1">
          {canUseHintNow && hints > 0 && onUseHintNow ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 h-11 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm transition-colors cursor-pointer"
              >
                {t.close}
              </button>
              <button
                type="button"
                onClick={onUseHintNow}
                className="flex-1 h-11 rounded-full bg-[#FFE600] hover:brightness-95 text-slate-950 font-display font-bold text-sm shadow-[0_3px_0_#D1B600] inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Lightbulb className="w-4 h-4 stroke-[2.3]" />
                <span>{t.useHint}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full h-11 rounded-full bg-violet-600 hover:bg-violet-700 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              {t.done}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
