import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Coins,
  Copy,
  Download,
  Flame,
  Footprints,
  LightbulbOff,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Save,
  Share2,
  ShieldCheck,
  Sparkles,
  Timer,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  ARROW_COLOR_COSMETICS,
  BOARD_STYLE_COSMETICS,
  BOARD_THEME_COSMETICS,
  getArrowColorCosmetic,
  getBoardThemeCosmetic,
} from '../game/cosmetics';
import { getTranslations } from '../game/i18n';
import { COIN_PACKS } from '../game/purchases';
import {
  encodeCustomLevelCode,
  generateCampaignLevel,
  validateCustomLevel,
} from '../game/puzzleGenerator';
import { sound } from '../game/sound';
import {
  Arrow,
  ArrowColorId,
  BoardStyleId,
  BoardThemeId,
  CHALLENGE_WIN_BONUS_COINS,
  Cell,
  ChallengeModeId,
  CustomLevelEntry,
  DifficultyTier,
  Direction,
  PuzzleLevel,
  SavedProgress,
} from '../game/types';
import { ArrowBoard } from './ArrowBoard';
import { PhoneShell } from './PhoneShell';

interface SubHeaderProps {
  title: string;
  onBack: () => void;
  rightSlot?: React.ReactNode;
}

const FeatureHeader: React.FC<SubHeaderProps> = ({
  title,
  onBack,
  rightSlot,
}) => (
  <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3 shrink-0">
    <button
      type="button"
      onClick={() => {
        sound.unlockAndSyncMusic();
        sound.playClick();
        onBack();
      }}
      aria-label="Back"
      className="w-10 h-10 -ml-1.5 rounded-full text-slate-700 dark:text-slate-200 hover:bg-violet-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
    >
      <ArrowLeft className="w-5 h-5" />
    </button>
    <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white tracking-tight truncate">
      {title}
    </h2>
    <div className="min-w-[40px] flex justify-end">{rightSlot}</div>
  </div>
);

/* -------------------------------------------------------------------------- */
/*                           CHALLENGE MODES SCREEN                           */
/* -------------------------------------------------------------------------- */

interface ChallengeModesScreenProps {
  progress: SavedProgress;
  onStartChallenge: (level: PuzzleLevel, mode: ChallengeModeId) => void;
  onBack: () => void;
}

const CHALLENGE_SAMPLE_LEVELS: Record<DifficultyTier, number[]> = {
  easy: [4, 6, 8, 12, 14, 16],
  medium: [3, 7, 9, 11, 13, 17],
  hard: [5, 15, 25, 35, 45, 55],
  expert: [10, 20, 30, 40, 50, 60],
};

export const ChallengeModesScreen: React.FC<ChallengeModesScreenProps> = ({
  progress,
  onStartChallenge,
  onBack,
}) => {
  const t = getTranslations(progress.language);
  const [selectedMode, setSelectedMode] =
    useState<ChallengeModeId>('LIMITED_MOVES');
  const [selectedDiff, setSelectedDiff] = useState<DifficultyTier>('easy');
  const [seedIndex, setSeedIndex] = useState<number>(0);

  const modes: {
    id: Exclude<ChallengeModeId, 'NONE'>;
    title: string;
    desc: string;
    icon: React.ReactNode;
    accent: string;
  }[] = [
    {
      id: 'LIMITED_MOVES',
      title: t.challengeLimitedMoves,
      desc: t.challengeLimitedMovesDesc,
      icon: <Footprints className="w-5 h-5" />,
      accent: 'from-violet-600 to-indigo-600',
    },
    {
      id: 'NO_HINTS',
      title: t.challengeNoHints,
      desc: t.challengeNoHintsDesc,
      icon: <LightbulbOff className="w-5 h-5" />,
      accent: 'from-rose-500 to-pink-600',
    },
    {
      id: 'TIMER',
      title: t.challengeTimer,
      desc: t.challengeTimerDesc,
      icon: <Timer className="w-5 h-5" />,
      accent: 'from-amber-500 to-orange-600',
    },
  ];

  const handleLaunch = () => {
    sound.unlockAndSyncMusic();
    sound.playClick();
    const pool = CHALLENGE_SAMPLE_LEVELS[selectedDiff];
    const pickedLevelNum = pool[seedIndex % pool.length];
    const generated = generateCampaignLevel(pickedLevelNum);
    onStartChallenge(
      {
        ...generated,
        challengeMode: selectedMode,
      },
      selectedMode
    );
  };

  return (
    <PhoneShell>
      <div className="flex-1 flex flex-col min-h-0 animate-screen-enter-right">
        <FeatureHeader
          title={t.challengesTitle}
          onBack={onBack}
          rightSlot={
            <div className="inline-flex items-center gap-1 text-xs font-mono-num font-bold text-amber-700 dark:text-amber-300">
              <Coins className="w-3.5 h-3.5 text-amber-500" />
              <span>{progress.coins}</span>
            </div>
          }
        />

        <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.challengesSubtitle}
            </p>
            <span className="inline-flex items-center gap-1 text-xs font-mono-num font-bold text-amber-600 dark:text-amber-300 whitespace-nowrap">
              <Flame className="w-3.5 h-3.5 text-orange-500" />
              {t.challengeBonusLabel(CHALLENGE_WIN_BONUS_COINS)}
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {modes.map((m) => {
              const active = selectedMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setSelectedMode(m.id);
                  }}
                  className={`w-full rounded-2xl p-3.5 border text-left flex items-center gap-3.5 transition-all cursor-pointer ${
                    active
                      ? 'bg-violet-50/90 dark:bg-violet-950/35 border-violet-400 dark:border-violet-500 shadow-[0_8px_20px_rgba(109,40,217,0.12)]'
                      : 'bg-white dark:bg-slate-900 border-violet-100 dark:border-slate-800 hover:border-violet-300'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl bg-gradient-to-br ${m.accent} text-white flex items-center justify-center shrink-0 shadow-xs`}
                  >
                    {m.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-display font-bold text-base text-slate-900 dark:text-white">
                      {m.title}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {m.desc}
                    </p>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      active
                        ? 'border-violet-600 bg-violet-600 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {active && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Difficulty Selection */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t.challengePickLevel}
              </span>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setSeedIndex((s) => s + 1);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 dark:bg-slate-800 hover:bg-violet-100 dark:hover:bg-slate-700 text-violet-700 dark:text-violet-300 text-[11px] font-semibold transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{t.challengeRandomBoard}</span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {(['easy', 'medium', 'hard', 'expert'] as DifficultyTier[]).map(
                (tier) => {
                  const active = selectedDiff === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setSelectedDiff(tier);
                      }}
                      className={`h-10 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-violet-50 dark:hover:bg-slate-700'
                      }`}
                    >
                      {t.difficulty[tier]}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleLaunch}
            className="mt-auto w-full h-12 rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 hover:brightness-105 active:scale-[0.99] text-white font-display font-bold text-base shadow-[0_12px_26px_rgba(109,40,217,0.3)] inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>{t.challengeStartBtn}</span>
          </button>
        </div>
      </div>
    </PhoneShell>
  );
};

/* -------------------------------------------------------------------------- */
/*                            COSMETICS SHOP SCREEN                           */
/* -------------------------------------------------------------------------- */

interface CosmeticsShopScreenProps {
  progress: SavedProgress;
  onBuyOrEquipCosmetic: (
    category: 'arrowColor' | 'boardStyle' | 'boardTheme',
    id: string,
    price: number
  ) => void;
  onOpenCoinStore: () => void;
  onBack: () => void;
}

const PREVIEW_ARROWS: Arrow[] = [
  {
    id: 'p1',
    cells: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ],
    dir: 'E',
    colorIndex: 0,
  },
  {
    id: 'p2',
    cells: [
      { x: 0, y: 2 },
      { x: 0, y: 1 },
    ],
    dir: 'N',
    colorIndex: 1,
  },
  {
    id: 'p3',
    cells: [
      { x: 1, y: 2 },
      { x: 2, y: 2 },
      { x: 2, y: 1 },
    ],
    dir: 'N',
    colorIndex: 2,
  },
  {
    id: 'p4',
    cells: [
      { x: 3, y: 2 },
      { x: 3, y: 3 },
    ],
    dir: 'S',
    colorIndex: 3,
  },
];

export const CosmeticsShopScreen: React.FC<CosmeticsShopScreenProps> = ({
  progress,
  onBuyOrEquipCosmetic,
  onOpenCoinStore,
  onBack,
}) => {
  const t = getTranslations(progress.language);
  const [tab, setTab] = useState<'arrowColor' | 'boardStyle' | 'boardTheme'>(
    'arrowColor'
  );
  const [previewArrowColor, setPreviewArrowColor] = useState<ArrowColorId>(
    progress.equippedArrowColor
  );
  const [previewBoardStyle, setPreviewBoardStyle] = useState<BoardStyleId>(
    progress.equippedBoardStyle
  );
  const [previewBoardTheme, setPreviewBoardTheme] = useState<BoardThemeId>(
    progress.equippedBoardTheme
  );
  const [notice, setNotice] = useState<string | null>(null);

  const unlockedSet = useMemo(
    () => new Set(progress.unlockedCosmetics),
    [progress.unlockedCosmetics]
  );

  const triggerNotEnough = () => {
    sound.playBlocked();
    setNotice(t.notEnoughCoins);
    window.setTimeout(() => setNotice(null), 1800);
  };

  const activeSelection = useMemo(() => {
    if (tab === 'arrowColor') {
      const item =
        ARROW_COLOR_COSMETICS.find((c) => c.id === previewArrowColor) ??
        ARROW_COLOR_COSMETICS[0];
      return {
        category: 'arrowColor' as const,
        id: item.id,
        price: item.price,
        unlocked: item.price === 0 || unlockedSet.has(item.id),
        equipped: progress.equippedArrowColor === item.id,
      };
    }
    if (tab === 'boardStyle') {
      const item =
        BOARD_STYLE_COSMETICS.find((s) => s.id === previewBoardStyle) ??
        BOARD_STYLE_COSMETICS[0];
      return {
        category: 'boardStyle' as const,
        id: item.id,
        price: item.price,
        unlocked: item.price === 0 || unlockedSet.has(item.id),
        equipped: progress.equippedBoardStyle === item.id,
      };
    }
    const item =
      BOARD_THEME_COSMETICS.find((th) => th.id === previewBoardTheme) ??
      BOARD_THEME_COSMETICS[0];
    return {
      category: 'boardTheme' as const,
      id: item.id,
      price: item.price,
      unlocked: item.price === 0 || unlockedSet.has(item.id),
      equipped: progress.equippedBoardTheme === item.id,
    };
  }, [
    previewArrowColor,
    previewBoardStyle,
    previewBoardTheme,
    progress.equippedArrowColor,
    progress.equippedBoardStyle,
    progress.equippedBoardTheme,
    tab,
    unlockedSet,
  ]);

  const activeCanAfford = progress.coins >= activeSelection.price;

  const handleActionSelected = () => {
    if (activeSelection.equipped) return;
    if (!activeSelection.unlocked && !activeCanAfford) {
      triggerNotEnough();
      return;
    }
    onBuyOrEquipCosmetic(
      activeSelection.category,
      activeSelection.id,
      activeSelection.price
    );
  };

  return (
    <PhoneShell>
      <div className="flex-1 flex flex-col min-h-0 animate-screen-enter-right">
        <FeatureHeader
          title={t.cosmeticsTitle}
          onBack={onBack}
          rightSlot={
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onOpenCoinStore();
              }}
              aria-label={`${t.coinStoreTitle} — ${progress.coins.toLocaleString(t.localeCode)} ${t.coinsLabel}`}
              className="h-8 pl-2.5 pr-1.5 rounded-full bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-200 dark:border-amber-800/70 inline-flex items-center gap-1.5 text-xs font-mono-num font-bold text-amber-800 dark:text-amber-300 transition-colors cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>{progress.coins.toLocaleString(t.localeCode)}</span>
              <span className="w-4 h-4 rounded-full bg-amber-500 text-white inline-flex items-center justify-center shrink-0">
                <Plus className="w-2.5 h-2.5 stroke-[3]" />
              </span>
            </button>
          }
        />

        <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-6 flex flex-col gap-3.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.cosmeticsSubtitle}
          </p>

          {/* Live Board Preview + Selected Item Action */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 p-3 flex flex-col items-center gap-2.5 shadow-xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {t.cosmeticPreview}
            </span>
            <div className="w-36 h-36 flex items-center justify-center">
              <ArrowBoard
                width={4}
                height={4}
                arrows={PREVIEW_ARROWS}
                pillars={[]}
                flyingArrows={[]}
                blockedAnims={[]}
                particles={[]}
                hintArrowId={null}
                boardShakeAt={0}
                onArrowClick={() => {}}
                interactive={false}
                maxBoardPx={144}
                arrowColorId={previewArrowColor}
                boardStyleId={previewBoardStyle}
                boardThemeId={previewBoardTheme}
              />
            </div>

            <div className="w-full pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                  {t.cosmeticNames[activeSelection.id]}
                </div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {activeSelection.equipped
                      ? t.equipped
                      : activeSelection.unlocked
                        ? activeSelection.price === 0
                          ? t.freeLabel
                          : t.equip
                        : `${activeSelection.price.toLocaleString(t.localeCode)} ${t.coinsLabel}`}
                  </div>
                </div>

              {activeSelection.equipped ? (
                <span className="h-9 px-3.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1 shrink-0">
                  <Check className="w-3.5 h-3.5" />
                  <span>{t.equipped}</span>
                </span>
              ) : activeSelection.unlocked ? (
                <button
                  type="button"
                  onClick={handleActionSelected}
                  className="h-9 px-4 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-105 text-white text-xs font-display font-bold shadow-xs inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{t.equip}</span>
                </button>
              ) : activeCanAfford ? (
                <button
                  type="button"
                  onClick={handleActionSelected}
                  className="h-9 px-4 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white shadow-xs text-xs font-display font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
                >
                  <Coins className="w-3.5 h-3.5 text-white" />
                  <span className="font-mono-num">
                    {t.unlockFor(activeSelection.price)}
                  </span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleActionSelected}
                    className="h-9 px-3 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-xs font-display font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Lock className="w-3 h-3" />
                    <Coins className="w-3.5 h-3.5 text-amber-500" />
                    <span className="font-mono-num">
                      {t.unlockFor(activeSelection.price)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onOpenCoinStore();
                    }}
                    className="h-9 px-3 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white text-xs font-display font-bold shadow-xs inline-flex items-center gap-1 transition-all cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>{t.getCoins}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 3 Segmented Tabs */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-violet-50/90 dark:bg-slate-900 border border-violet-100 dark:border-slate-800">
            {(
              [
                { id: 'arrowColor', label: t.cosmeticTabColors },
                { id: 'boardStyle', label: t.cosmeticTabStyles },
                { id: 'boardTheme', label: t.cosmeticTabThemes },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setTab(item.id);
                  }}
                  className={`h-10 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-violet-700 dark:text-violet-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Catalog Cards — tap any card to preview immediately */}
          <div className="grid grid-cols-2 gap-2.5">
            {tab === 'arrowColor' &&
              ARROW_COLOR_COSMETICS.map((item) => {
                const unlocked = item.price === 0 || unlockedSet.has(item.id);
                const equipped = progress.equippedArrowColor === item.id;
                const isSelected = previewArrowColor === item.id;
                const canAfford = progress.coins >= item.price;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setPreviewArrowColor(item.id);
                    }}
                    className={`rounded-2xl p-3 border text-left flex flex-col gap-2.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-violet-50 dark:bg-violet-950/35 border-violet-500 ring-2 ring-violet-400/40 shadow-xs'
                        : equipped
                          ? 'bg-violet-50/50 dark:bg-violet-950/20 border-violet-300 dark:border-violet-700'
                          : 'bg-white dark:bg-slate-900 border-violet-100 dark:border-slate-800 hover:border-violet-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`w-8 h-8 rounded-xl bg-gradient-to-br ${item.swatchGradient} shadow-xs shrink-0`}
                      />
                      {equipped ? (
                        <span className="text-[11px] font-bold text-violet-700 dark:text-violet-300 inline-flex items-center gap-0.5">
                          <Check className="w-3.5 h-3.5" />
                          {t.equipped}
                        </span>
                      ) : unlocked ? (
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          {item.price === 0 ? t.freeLabel : t.equip}
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-mono-num font-bold whitespace-nowrap ${
                            canAfford
                              ? 'text-amber-600 dark:text-amber-300'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {!canAfford && <Lock className="w-3 h-3 shrink-0" />}
                          <Coins className="w-3 h-3 text-amber-500 shrink-0" />
                          {t.unlockFor(item.price)}
                        </span>
                      )}
                    </div>
                    <span className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                      {t.cosmeticNames[item.id]}
                    </span>
                  </button>
                );
              })}

            {tab === 'boardStyle' &&
              BOARD_STYLE_COSMETICS.map((item) => {
                const unlocked = item.price === 0 || unlockedSet.has(item.id);
                const equipped = progress.equippedBoardStyle === item.id;
                const isSelected = previewBoardStyle === item.id;
                const canAfford = progress.coins >= item.price;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setPreviewBoardStyle(item.id);
                    }}
                    className={`rounded-2xl p-3 border text-left flex flex-col gap-2.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-violet-50 dark:bg-violet-950/35 border-violet-500 ring-2 ring-violet-400/40 shadow-xs'
                        : equipped
                          ? 'bg-violet-50/50 dark:bg-violet-950/20 border-violet-300 dark:border-violet-700'
                          : 'bg-white dark:bg-slate-900 border-violet-100 dark:border-slate-800 hover:border-violet-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="w-8 h-8 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                        {item.id === 'classic_dots' && (
                          <span className="grid grid-cols-2 gap-1">
                            <span className="w-1 h-1 rounded-full bg-slate-500" />
                            <span className="w-1 h-1 rounded-full bg-slate-500" />
                            <span className="w-1 h-1 rounded-full bg-slate-500" />
                            <span className="w-1 h-1 rounded-full bg-slate-500" />
                          </span>
                        )}
                        {item.id === 'blueprint_grid' && (
                          <svg viewBox="0 0 20 20" className="w-4 h-4 stroke-slate-500" fill="none">
                            <path d="M0 10 H20 M10 0 V20" strokeWidth="1.5" />
                          </svg>
                        )}
                        {item.id === 'studio_cross' && (
                          <svg viewBox="0 0 20 20" className="w-4 h-4 stroke-slate-500" fill="none">
                            <path d="M7 10 H13 M10 7 V13" strokeWidth="1.8" strokeLinecap="round" />
                          </svg>
                        )}
                        {item.id === 'clean_minimal' && (
                          <Sparkles className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </span>
                      {equipped ? (
                        <span className="text-[11px] font-bold text-violet-700 dark:text-violet-300 inline-flex items-center gap-0.5">
                          <Check className="w-3.5 h-3.5" />
                          {t.equipped}
                        </span>
                      ) : unlocked ? (
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          {item.price === 0 ? t.freeLabel : t.equip}
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-mono-num font-bold whitespace-nowrap ${
                            canAfford
                              ? 'text-amber-600 dark:text-amber-300'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {!canAfford && <Lock className="w-3 h-3 shrink-0" />}
                          <Coins className="w-3 h-3 text-amber-500 shrink-0" />
                          {t.unlockFor(item.price)}
                        </span>
                      )}
                    </div>
                    <span className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                      {t.cosmeticNames[item.id]}
                    </span>
                  </button>
                );
              })}

            {tab === 'boardTheme' &&
              BOARD_THEME_COSMETICS.map((item) => {
                const unlocked = item.price === 0 || unlockedSet.has(item.id);
                const equipped = progress.equippedBoardTheme === item.id;
                const isSelected = previewBoardTheme === item.id;
                const canAfford = progress.coins >= item.price;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setPreviewBoardTheme(item.id);
                    }}
                    className={`rounded-2xl p-3 border text-left flex flex-col gap-2.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-violet-50 dark:bg-violet-950/35 border-violet-500 ring-2 ring-violet-400/40 shadow-xs'
                        : equipped
                          ? 'bg-violet-50/50 dark:bg-violet-950/20 border-violet-300 dark:border-violet-700'
                          : 'bg-white dark:bg-slate-900 border-violet-100 dark:border-slate-800 hover:border-violet-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`w-8 h-8 rounded-xl border ${item.swatchClass} shrink-0 shadow-xs`}
                      />
                      {equipped ? (
                        <span className="text-[11px] font-bold text-violet-700 dark:text-violet-300 inline-flex items-center gap-0.5">
                          <Check className="w-3.5 h-3.5" />
                          {t.equipped}
                        </span>
                      ) : unlocked ? (
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          {item.price === 0 ? t.freeLabel : t.equip}
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-mono-num font-bold whitespace-nowrap ${
                            canAfford
                              ? 'text-amber-600 dark:text-amber-300'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {!canAfford && <Lock className="w-3 h-3 shrink-0" />}
                          <Coins className="w-3 h-3 text-amber-500 shrink-0" />
                          {t.unlockFor(item.price)}
                        </span>
                      )}
                    </div>
                    <span className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                      {t.cosmeticNames[item.id]}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>

        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-xl bg-slate-900/95 text-white text-xs font-medium shadow-lg whitespace-nowrap"
          >
            {notice}
          </div>
        )}
      </div>
    </PhoneShell>
  );
};

/* -------------------------------------------------------------------------- */
/*                              COIN STORE SCREEN                             */
/* -------------------------------------------------------------------------- */

interface CoinStoreScreenProps {
  progress: SavedProgress;
  packPrices: Record<string, string>;
  paidPurchasesAvailable: boolean;
  busyProductId: string | null;
  statusNotice?: string | null;
  onPurchasePack: (productId: string) => void;
  onBack: () => void;
}

export const CoinStoreScreen: React.FC<CoinStoreScreenProps> = ({
  progress,
  packPrices,
  paidPurchasesAvailable,
  busyProductId,
  statusNotice = null,
  onPurchasePack,
  onBack,
}) => {
  const t = getTranslations(progress.language);

  return (
    <PhoneShell>
      <div className="relative flex-1 flex flex-col min-h-0 animate-screen-enter-right">
        <FeatureHeader
          title={t.coinStoreTitle}
          onBack={onBack}
          rightSlot={
            <div
              aria-label={`${progress.coins.toLocaleString(t.localeCode)} ${t.coinsLabel}`}
              className="h-8 px-2.5 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 inline-flex items-center gap-1.5 text-xs font-mono-num font-bold text-amber-800 dark:text-amber-300"
            >
              <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>{progress.coins.toLocaleString(t.localeCode)}</span>
            </div>
          }
        />

        <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-6 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-sm text-slate-800 dark:text-slate-100">
              {t.coinStoreSubtitle}
            </h3>
          </div>
          {!paidPurchasesAvailable && (
            <p role="status" className="text-sm text-slate-600 dark:text-slate-300">
              {t.notices.purchasesPaused}
            </p>
          )}

          <div className="flex flex-col gap-2.5">
            {COIN_PACKS.map((pack, index) => {
              const priceLabel = packPrices[pack.productId] ?? pack.defaultPrice;
              const isBusy = busyProductId === pack.productId;
              const anyBusy = busyProductId !== null;
              const purchaseDisabled = anyBusy || !paidPurchasesAvailable;
              const isHighTier = index >= 4;
              const isBestValue = pack.badge === 'best_value';
              const isPopular = pack.badge === 'popular';

              return (
                <div
                  key={pack.productId}
                  className={`w-full rounded-2xl p-3.5 border flex items-center justify-between gap-3 transition-all ${
                    isBestValue
                      ? 'bg-gradient-to-r from-amber-50/90 via-yellow-50/70 to-orange-50/80 dark:from-amber-950/35 dark:via-slate-900 dark:to-orange-950/30 border-amber-300 dark:border-amber-700/70 shadow-[0_6px_18px_rgba(245,158,11,0.12)]'
                      : isPopular
                        ? 'bg-violet-50/70 dark:bg-violet-950/25 border-violet-300 dark:border-violet-700/70 shadow-xs'
                        : 'bg-white dark:bg-slate-900 border-violet-100 dark:border-slate-800 shadow-xs'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${
                        isHighTier
                          ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white'
                          : 'bg-amber-100 dark:bg-amber-900/45 text-amber-600 dark:text-amber-300'
                      }`}
                    >
                      <Coins
                        className={`${index >= 5 ? 'w-6 h-6' : 'w-5 h-5'} ${
                          isHighTier ? 'text-white' : ''
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-display font-bold text-base text-slate-950 dark:text-white font-mono-num">
                          {t.coinPackCoinsLabel(pack.coins)}
                        </span>
                        {isPopular && (
                          <span className="px-1.5 py-0.5 rounded-md bg-violet-600 text-white text-[10px] font-bold leading-none">
                            {t.popularBadge}
                          </span>
                        )}
                        {isBestValue && (
                          <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold leading-none">
                            {t.bestValueBadge}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                        {t.arrowCoinsSubtitle}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={purchaseDisabled}
                    onClick={() => {
                      sound.unlockAndSyncMusic();
                      sound.playClick();
                      onPurchasePack(pack.productId);
                    }}
                    className={`h-10 min-w-[78px] px-3.5 rounded-xl font-mono-num font-bold text-sm inline-flex items-center justify-center transition-all whitespace-nowrap shrink-0 ${
                      isBestValue
                        ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-105 text-white shadow-xs'
                        : 'bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-105 text-white shadow-xs'
                    } ${purchaseDisabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer active:scale-[0.98]'}`}
                  >
                    {paidPurchasesAvailable ? (isBusy ? t.wait : priceLabel) : t.notices.purchasesPausedShort}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-1 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <span>{t.coinStoreFooterNote}</span>
          </div>
        </div>

        {statusNotice && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[90%] text-center px-3.5 py-2 rounded-xl bg-slate-900/95 text-white text-xs font-medium shadow-lg"
          >
            {statusNotice}
          </div>
        )}
      </div>
    </PhoneShell>
  );
};

/* -------------------------------------------------------------------------- */
/*                            PUZZLE EDITOR SCREEN                            */
/* -------------------------------------------------------------------------- */

interface PuzzleEditorScreenProps {
  progress: SavedProgress;
  onPlayCustomLevel: (level: PuzzleLevel) => void;
  onSaveCustomLevel: (entry: CustomLevelEntry) => void;
  onDeleteCustomLevel: (id: string) => void;
  onImportCustomCode: (raw: string) => PuzzleLevel | null;
  onBack: () => void;
}

const GRID_SIZES = [6, 8, 10, 12] as const;

function inferDirectionFromCells(
  cells: Cell[],
  fallback: Direction
): Direction {
  if (cells.length < 2) return fallback;
  const prev = cells[cells.length - 2];
  const last = cells[cells.length - 1];
  const dx = last.x - prev.x;
  const dy = last.y - prev.y;
  if (dx === 1) return 'E';
  if (dx === -1) return 'W';
  if (dy === 1) return 'S';
  if (dy === -1) return 'N';
  return fallback;
}

export const PuzzleEditorScreen: React.FC<PuzzleEditorScreenProps> = ({
  progress,
  onPlayCustomLevel,
  onSaveCustomLevel,
  onDeleteCustomLevel,
  onImportCustomCode,
  onBack,
}) => {
  const t = getTranslations(progress.language);
  const [gridSize, setGridSize] = useState<number>(6);
  const [levelName, setLevelName] = useState<string>('');
  const [selectedDir, setSelectedDir] = useState<Direction>('E');
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [draftCells, setDraftCells] = useState<Cell[]>([]);
  const [importText, setImportText] = useState<string>('');
  const [importError, setImportError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [sharePreviewCode, setSharePreviewCode] = useState<string | null>(null);

  const dragStateRef = useRef<{
    active: boolean;
    cells: Cell[];
  }>({ active: false, cells: [] });
  const svgRef = useRef<SVGSVGElement | null>(null);

  const arrowColor = getArrowColorCosmetic(progress.equippedArrowColor);
  const boardTheme = getBoardThemeCosmetic(progress.equippedBoardTheme);

  const validation = useMemo(
    () => validateCustomLevel(arrows, [], gridSize, gridSize),
    [arrows, gridSize]
  );
  const blockedSet = useMemo(
    () => new Set(validation.blockedIds),
    [validation.blockedIds]
  );

  const occupiedMap = useMemo(() => {
    const m = new Map<string, Arrow>();
    for (const a of arrows) {
      for (const c of a.cells) {
        m.set(`${c.x},${c.y}`, a);
      }
    }
    return m;
  }, [arrows]);

  const getCellFromPointer = (
    clientX: number,
    clientY: number
  ): Cell | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    const x = Math.floor(relX * gridSize);
    const y = Math.floor(relY * gridSize);
    if (x < 0 || x >= gridSize || y < 0 || y >= gridSize) return null;
    return { x, y };
  };

  const handleGridSizeChange = (nextSize: number) => {
    if (nextSize === gridSize) return;
    sound.playClick();
    setGridSize(nextSize);
    setArrows([]);
    setDraftCells([]);
    dragStateRef.current = { active: false, cells: [] };
  };

  const commitDraft = (cells: Cell[]) => {
    if (cells.length === 0) return;
    const dir = inferDirectionFromCells(cells, selectedDir);
    const id = `ed_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    sound.playEscape(arrows.length % 5);
    setArrows((prev) => [
      ...prev,
      {
        id,
        cells,
        dir,
        colorIndex: prev.length % 5,
      },
    ]);
    setSelectedDir(dir);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const cell = getCellFromPointer(e.clientX, e.clientY);
    if (!cell) return;
    const existing = occupiedMap.get(`${cell.x},${cell.y}`);
    if (existing) {
      sound.playClick();
      setArrows((prev) => prev.filter((a) => a.id !== existing.id));
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = { active: true, cells: [cell] };
    setDraftCells([cell]);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragStateRef.current.active) return;
    const cell = getCellFromPointer(e.clientX, e.clientY);
    if (!cell) return;
    const current = dragStateRef.current.cells;
    const last = current[current.length - 1];
    if (cell.x === last.x && cell.y === last.y) return;

    // Backtrack if moving onto the previous cell
    if (current.length >= 2) {
      const prev = current[current.length - 2];
      if (cell.x === prev.x && cell.y === prev.y) {
        const next = current.slice(0, -1);
        dragStateRef.current.cells = next;
        setDraftCells(next);
        return;
      }
    }

    const manhattan = Math.abs(cell.x - last.x) + Math.abs(cell.y - last.y);
    if (manhattan !== 1) return;
    if (occupiedMap.has(`${cell.x},${cell.y}`)) return;
    if (current.some((c) => c.x === cell.x && c.y === cell.y)) return;

    const next = [...current, cell];
    dragStateRef.current.cells = next;
    setDraftCells(next);
  };

  const finishDrag = () => {
    if (!dragStateRef.current.active) return;
    const cells = dragStateRef.current.cells;
    dragStateRef.current = { active: false, cells: [] };
    setDraftCells([]);
    commitDraft(cells);
  };

  const buildPuzzleObject = (): PuzzleLevel => {
    const title = levelName.trim() || t.editorLevelNamePlaceholder;
    return {
      levelNumber: 1,
      difficulty: gridSize >= 12 ? 'hard' : gridSize >= 8 ? 'medium' : 'easy',
      difficultyLabel:
        gridSize >= 12 ? 'Hard' : gridSize >= 8 ? 'Medium' : 'Easy',
      title,
      width: gridSize,
      height: gridSize,
      arrows: arrows.map((a, idx) => ({
        ...a,
        id: `c_${idx + 1}`,
      })),
      pillars: [],
      parMoves: arrows.length,
      solutionOrder: validation.solutionOrder,
      isCustom: true,
    };
  };

  const copyTextSafe = async (text: string, key: string) => {
    sound.playClick();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      setSharePreviewCode(text);
    }
  };

  const buildShareUrl = (code: string) => {
    if (typeof window === 'undefined') return code;
    return `${window.location.origin}${window.location.pathname}?level=${encodeURIComponent(code)}`;
  };

  const handleSave = () => {
    if (!validation.solvable || arrows.length < 2) return;
    sound.playVictory();
    const title = levelName.trim() || t.editorLevelNamePlaceholder;
    const normalizedArrows = arrows.map((a, idx) => ({
      ...a,
      id: `c_${idx + 1}`,
    }));
    const code = encodeCustomLevelCode(
      title,
      gridSize,
      gridSize,
      normalizedArrows
    );
    const entry: CustomLevelEntry = {
      id: `custom_${Date.now()}`,
      title,
      width: gridSize,
      height: gridSize,
      arrows: normalizedArrows,
      createdAt: Date.now(),
      code,
    };
    onSaveCustomLevel(entry);
    setSharePreviewCode(code);
  };

  const handleImportSubmit = () => {
    setImportError(null);
    const decoded = onImportCustomCode(importText);
    if (!decoded) {
      sound.playBlocked();
      setImportError(t.editorImportInvalid);
      return;
    }
    sound.playSparkle(2);
    setImportText('');
    onPlayCustomLevel(decoded);
  };

  const isReady = arrows.length >= 2 && validation.solvable;

  return (
    <PhoneShell>
      <div className="flex-1 flex flex-col min-h-0 animate-screen-enter-right">
        <FeatureHeader title={t.editorTitle} onBack={onBack} />

        <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-6 flex flex-col gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.editorSubtitle}
          </p>

          {/* Name + Grid Size */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={levelName}
              maxLength={32}
              onChange={(e) => setLevelName(e.target.value)}
              placeholder={t.editorLevelNamePlaceholder}
              aria-label={t.editorLevelName}
              className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-violet-400"
            />
            <div className="flex items-center gap-1 p-1 rounded-xl bg-violet-50 dark:bg-slate-900 border border-violet-100 dark:border-slate-800 shrink-0">
              {GRID_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => handleGridSizeChange(sz)}
                  className={`h-8 px-2 rounded-lg text-[11px] font-mono-num font-bold transition-colors cursor-pointer ${
                    gridSize === sz
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  {sz}×{sz}
                </button>
              ))}
            </div>
          </div>

          {/* Direction Picker + Undo/Clear */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                {t.editorDirection}
              </span>
              {(
                [
                  { dir: 'N', icon: <ArrowUp className="w-3.5 h-3.5" /> },
                  { dir: 'S', icon: <ArrowDown className="w-3.5 h-3.5" /> },
                  { dir: 'W', icon: <ArrowLeft className="w-3.5 h-3.5" /> },
                  { dir: 'E', icon: <ArrowRight className="w-3.5 h-3.5" /> },
                ] as const
              ).map((item) => (
                <button
                  key={item.dir}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setSelectedDir(item.dir);
                  }}
                  aria-label={`Direction ${item.dir}`}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    selectedDir === item.dir
                      ? 'bg-violet-600 text-white shadow-xs'
                      : 'bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {item.icon}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={arrows.length === 0}
                onClick={() => {
                  sound.playClick();
                  setArrows((prev) => prev.slice(0, -1));
                }}
                className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 disabled:opacity-40 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>{t.editorUndo}</span>
              </button>
              <button
                type="button"
                disabled={arrows.length === 0}
                onClick={() => {
                  sound.playClick();
                  setArrows([]);
                }}
                className="h-8 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 disabled:opacity-40 text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.editorClearBoard}</span>
              </button>
            </div>
          </div>

          {/* Interactive SVG Grid Canvas */}
          <div className="flex flex-col items-center gap-1.5">
            <div
              className={`w-full max-w-[292px] aspect-square rounded-2xl border border-violet-200 dark:border-slate-700 p-1.5 shadow-xs ${boardTheme.frameBgClass}`}
            >
              <svg
                ref={svgRef}
                viewBox={`0 0 ${gridSize * 100} ${gridSize * 100}`}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishDrag}
                onPointerCancel={finishDrag}
                className="w-full h-full touch-none select-none cursor-crosshair"
              >
                <rect
                  x={0}
                  y={0}
                  width={gridSize * 100}
                  height={gridSize * 100}
                  fill={boardTheme.boardFill}
                />

                {/* Grid Lines */}
                {Array.from({ length: gridSize + 1 }, (_, i) => (
                  <React.Fragment key={`grid-${i}`}>
                    <line
                      x1={i * 100}
                      y1={0}
                      x2={i * 100}
                      y2={gridSize * 100}
                      stroke={boardTheme.patternStroke}
                      strokeWidth={2}
                    />
                    <line
                      x1={0}
                      y1={i * 100}
                      x2={gridSize * 100}
                      y2={i * 100}
                      stroke={boardTheme.patternStroke}
                      strokeWidth={2}
                    />
                  </React.Fragment>
                ))}

                {/* Placed Arrows */}
                {arrows.map((arrow) => {
                  const isDeadlocked =
                    arrows.length >= 2 &&
                    !validation.solvable &&
                    blockedSet.has(arrow.id);
                  const stroke = isDeadlocked
                    ? '#E11D48'
                    : boardTheme.isDarkBoard
                      ? arrowColor.darkBoardStroke
                      : arrowColor.stroke;
                  const pts =
                    arrow.cells.length === 1
                      ? [
                          {
                            x:
                              (arrow.cells[0].x + 0.5) * 100 -
                              (arrow.dir === 'E'
                                ? 18
                                : arrow.dir === 'W'
                                  ? -18
                                  : 0),
                            y:
                              (arrow.cells[0].y + 0.5) * 100 -
                              (arrow.dir === 'S'
                                ? 18
                                : arrow.dir === 'N'
                                  ? -18
                                  : 0),
                          },
                          {
                            x: (arrow.cells[0].x + 0.5) * 100,
                            y: (arrow.cells[0].y + 0.5) * 100,
                          },
                        ]
                      : arrow.cells.map((c) => ({
                          x: (c.x + 0.5) * 100,
                          y: (c.y + 0.5) * 100,
                        }));
                  const d = pts
                    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                    .join(' ');
                  const tip = pts[pts.length - 1];
                  const deg =
                    arrow.dir === 'E'
                      ? 0
                      : arrow.dir === 'S'
                        ? 90
                        : arrow.dir === 'W'
                          ? 180
                          : -90;
                  return (
                    <g key={arrow.id}>
                      <path
                        d={d}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={22}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <g transform={`translate(${tip.x}, ${tip.y}) rotate(${deg})`}>
                        <path
                          d="M 27 0 L -19 -26 L -19 26 Z"
                          fill={stroke}
                          stroke={stroke}
                          strokeWidth={5}
                          strokeLinejoin="round"
                        />
                      </g>
                    </g>
                  );
                })}

                {/* Active Drag Draft Path */}
                {draftCells.length > 0 && (
                  <g opacity={0.7}>
                    {draftCells.map((c, idx) => (
                      <circle
                        key={`dr-${idx}`}
                        cx={(c.x + 0.5) * 100}
                        cy={(c.y + 0.5) * 100}
                        r={18}
                        fill="#7C3AED"
                      />
                    ))}
                    {draftCells.length >= 2 && (
                      <path
                        d={draftCells
                          .map(
                            (c, idx) =>
                              `${idx === 0 ? 'M' : 'L'} ${(c.x + 0.5) * 100} ${(c.y + 0.5) * 100}`
                          )
                          .join(' ')}
                        fill="none"
                        stroke="#7C3AED"
                        strokeWidth={20}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                  </g>
                )}
              </svg>
            </div>
            <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 leading-snug">
              {t.editorDrawHint}
            </p>
          </div>

          {/* Solvability Status Banner */}
          <div
            className={`px-3 py-2 rounded-xl border text-xs font-semibold text-center ${
              arrows.length < 2
                ? 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                : validation.solvable
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
            }`}
          >
            {arrows.length < 2
              ? t.editorNeedArrows
              : validation.solvable
                ? t.editorSolvable
                : t.editorUnsolvable(validation.blockedIds.length)}
          </div>

          {/* Test Play & Save Row */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!isReady}
              onClick={() => {
                sound.unlockAndSyncMusic();
                sound.playClick();
                onPlayCustomLevel(buildPuzzleObject());
              }}
              className="h-11 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-105 disabled:opacity-45 text-white font-display font-bold text-sm shadow-xs inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>{t.editorTestPlay}</span>
            </button>
            <button
              type="button"
              disabled={!isReady}
              onClick={handleSave}
              className="h-11 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white font-display font-bold text-sm shadow-xs inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{t.editorSaveLevel}</span>
            </button>
          </div>

          {/* Inline Share Code Box when just saved */}
          {sharePreviewCode && (
            <div className="rounded-xl bg-violet-50/90 dark:bg-slate-900 border border-violet-200 dark:border-slate-700 p-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-violet-800 dark:text-violet-300 inline-flex items-center gap-1">
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{t.editorShareCode}</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      void copyTextSafe(sharePreviewCode, 'preview-code')
                    }
                    className="px-2 py-1 rounded-lg bg-violet-600 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    {copiedKey === 'preview-code'
                      ? t.editorCopied
                      : t.editorShareCode}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void copyTextSafe(
                        buildShareUrl(sharePreviewCode),
                        'preview-url'
                      )
                    }
                    className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-violet-200 dark:border-slate-700 text-violet-700 dark:text-violet-300 text-[11px] font-semibold cursor-pointer"
                  >
                    {copiedKey === 'preview-url'
                      ? t.editorCopied
                      : t.editorShareUrl}
                  </button>
                </div>
              </div>
              <input
                type="text"
                readOnly
                value={sharePreviewCode}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-950 border border-violet-100 dark:border-slate-800 text-[10px] font-mono-num text-slate-600 dark:text-slate-300"
              />
            </div>
          )}

          {/* Import Shared Level */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 p-3 flex flex-col gap-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
              {t.editorImportTitle}
            </span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setImportError(null);
                }}
                placeholder={t.editorImportPlaceholder}
                className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-violet-400"
              />
              <button
                type="button"
                disabled={!importText.trim()}
                onClick={handleImportSubmit}
                className="h-10 px-3 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.editorImportBtn}</span>
              </button>
            </div>
            {importError && (
              <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                {importError}
              </p>
            )}
          </div>

          {/* Saved Custom Levels List */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {t.editorSavedLevels} ({progress.customLevels.length})
            </span>

            {progress.customLevels.length === 0 ? (
              <div className="rounded-2xl bg-white/70 dark:bg-slate-900/60 border border-violet-100 dark:border-slate-800 px-4 py-4 text-center text-xs text-slate-400 dark:text-slate-500">
                {t.editorNoSavedLevels}
              </div>
            ) : (
              progress.customLevels.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-800 p-3 flex items-center justify-between gap-2 shadow-xs"
                >
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                      {item.width}×{item.height} · {item.arrows.length}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        sound.unlockAndSyncMusic();
                        sound.playClick();
                        onPlayCustomLevel({
                          levelNumber: 1,
                          difficulty:
                            item.width >= 12
                              ? 'hard'
                              : item.width >= 8
                                ? 'medium'
                                : 'easy',
                          difficultyLabel:
                            item.width >= 12
                              ? 'Hard'
                              : item.width >= 8
                                ? 'Medium'
                                : 'Easy',
                          title: item.title,
                          width: item.width,
                          height: item.height,
                          arrows: item.arrows,
                          pillars: [],
                          parMoves: item.arrows.length,
                          solutionOrder: item.arrows.map((a) => a.id),
                          isCustom: true,
                          customId: item.id,
                        });
                      }}
                      aria-label={`${t.play} ${item.title}`}
                      className="w-9 h-9 rounded-xl bg-violet-600 hover:bg-violet-700 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-white" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyTextSafe(item.code, item.id)}
                      aria-label={t.editorShareCode}
                      title={t.editorShareCode}
                      className="h-9 px-2.5 rounded-xl bg-violet-50 dark:bg-slate-800 hover:bg-violet-100 dark:hover:bg-slate-700 text-violet-700 dark:text-violet-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>
                        {copiedKey === item.id ? t.editorCopied : t.editorShareCode}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        onDeleteCustomLevel(item.id);
                      }}
                      aria-label={t.editorDelete}
                      title={t.editorDelete}
                      className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-400 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </PhoneShell>
  );
};
