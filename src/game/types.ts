export type Direction = 'N' | 'S' | 'E' | 'W';

export interface Cell {
  x: number;
  y: number;
}

export interface Arrow {
  id: string;
  cells: Cell[]; // [tail, ..., head]
  dir: Direction;
  colorIndex: number;
}

export type DifficultyTier = 'easy' | 'medium' | 'hard' | 'expert';

export const TOTAL_LEVELS = 2000;
export const INITIAL_HINTS = 3;
export const HINT_COST_SINGLE = 20;
export const HINT_PACK_SIZE = 3;
export const HINT_PACK_COST = 50;
export const CAMPAIGN_WIN_COINS = 15;
export const CHALLENGE_WIN_BONUS_COINS = 25;
export const DAILY_STREAK_REWARDS = [10, 15, 25, 35, 50, 75, 120] as const;

export type ChallengeModeId = 'NONE' | 'LIMITED_MOVES' | 'NO_HINTS' | 'TIMER';

export type ArrowColorId =
  | 'classic_ink'
  | 'indigo_neon'
  | 'crimson_ember'
  | 'emerald_jade'
  | 'royal_gold'
  | 'sunset_coral';

export type BoardStyleId =
  | 'classic_dots'
  | 'blueprint_grid'
  | 'studio_cross'
  | 'clean_minimal';

export type BoardThemeId =
  | 'pure_white'
  | 'warm_paper'
  | 'mint_mist'
  | 'lavender_dusk'
  | 'midnight_slate';

export interface CustomLevelEntry {
  id: string;
  title: string;
  width: number;
  height: number;
  arrows: Arrow[];
  createdAt: number;
  code: string;
}

export interface PuzzleLevel {
  levelNumber: number; // 1..2000 for campaign, or day-of-month 1..31 for daily
  difficulty: DifficultyTier;
  difficultyLabel: string;
  title: string;
  width: number;
  height: number;
  arrows: Arrow[];
  pillars: Cell[];
  parMoves: number;
  solutionOrder: string[];
  isDaily?: boolean;
  dailyDateKey?: string;
  challengeMode?: ChallengeModeId;
  isCustom?: boolean;
  customId?: string;
}

export type ScreenView =
  | 'SPLASH'
  | 'HOME'
  | 'LEVELS'
  | 'DAILY'
  | 'CHALLENGES'
  | 'COSMETICS'
  | 'COIN_STORE'
  | 'EDITOR'
  | 'STATS'
  | 'ACHIEVEMENTS'
  | 'GIVEAWAYS'
  | 'PROFILE'
  | 'SETTINGS'
  | 'SETTINGS_THEME'
  | 'SETTINGS_LANGUAGE'
  | 'SETTINGS_ABOUT'
  | 'PLAYING';

export type PlayOverlay = 'NONE' | 'PAUSED' | 'LEVEL_COMPLETE' | 'GAME_OVER';
export type GameOverReason = 'hearts' | 'moves' | 'time';

export type AppTheme = 'light' | 'dark' | 'system';

export type FpsLimit = 30 | 60 | 90 | 120;
export type AppLanguage = 'English' | 'Hindi' | 'Gujarati';
export type HapticIntensity = 'light' | 'strong' | 'off';

export interface FlyingArrowAnim {
  arrow: Arrow;
  startTime: number;
  duration: number;
}

export interface BlockedArrowAnim {
  arrowId: string;
  blockerCell: Cell;
  startTime: number;
  duration: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  bornAt: number;
  life: number;
}

export type TutorialStep = 'NONE' | 'STEP_CLEAR' | 'STEP_STUCK';

export interface LevelUnlockAnimation {
  fromLevel: number;
  toLevel: number;
}

export interface SavedProgress {
  updatedAt?: string;
  unlockedLevel: number;
  starsByLevel: Record<number, number>;
  bestMovesByLevel: Record<number, number>;
  dailyCompletedDates: string[];
  coins: number;
  hints: number;
  loginStreakCount: number;
  lastLoginClaimDate: string | null;
  totalCleared: number;
  perfectClears: number;
  bestStreakAllTime: number;
  challengesCompleted: number;
  unlockedCosmetics: string[];
  equippedArrowColor: ArrowColorId;
  equippedBoardStyle: BoardStyleId;
  equippedBoardTheme: BoardThemeId;
  customLevels: CustomLevelEntry[];
  playerName: string;
  muted: boolean;
  musicEnabled: boolean;
  hapticIntensity: HapticIntensity;
  theme: AppTheme;
  language: AppLanguage;
  cloudSync: boolean;
  tutorialSeen: boolean;
  adsRemoved: boolean;
}
