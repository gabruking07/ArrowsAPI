import { ArrowColorId, BoardStyleId, BoardThemeId } from './types';

export interface ArrowColorCosmetic {
  id: ArrowColorId;
  price: number;
  stroke: string;
  hoverStroke: string;
  darkBoardStroke: string;
  darkBoardHoverStroke: string;
  trailColors: string[];
  particleColor: string;
  swatchGradient: string;
}

export interface BoardStyleCosmetic {
  id: BoardStyleId;
  price: number;
}

export interface BoardThemeCosmetic {
  id: BoardThemeId;
  price: number;
  boardFill: string;
  frameBgClass: string;
  playSurfaceClass: string;
  separatorStroke: string;
  patternStroke: string;
  isDarkBoard: boolean;
  swatchClass: string;
}

export const DEFAULT_UNLOCKED_COSMETICS: string[] = [
  'classic_ink',
  'classic_dots',
  'pure_white',
];

export const ARROW_COLOR_COSMETICS: ArrowColorCosmetic[] = [
  {
    id: 'classic_ink',
    price: 0,
    stroke: '#0B101E',
    hoverStroke: '#020617',
    darkBoardStroke: '#F8FAFC',
    darkBoardHoverStroke: '#FFFFFF',
    trailColors: ['#4F46E5', '#7C3AED', '#0EA5E9', '#F59E0B'],
    particleColor: '#0F172A',
    swatchGradient: 'from-slate-900 to-slate-700',
  },
  {
    id: 'indigo_neon',
    price: 10000,
    stroke: '#4338CA',
    hoverStroke: '#312E81',
    darkBoardStroke: '#818CF8',
    darkBoardHoverStroke: '#A5B4FC',
    trailColors: ['#4F46E5', '#6366F1', '#38BDF8', '#A855F7'],
    particleColor: '#4338CA',
    swatchGradient: 'from-indigo-600 to-violet-600',
  },
  {
    id: 'emerald_jade',
    price: 18000,
    stroke: '#047857',
    hoverStroke: '#065F46',
    darkBoardStroke: '#34D399',
    darkBoardHoverStroke: '#6EE7B7',
    trailColors: ['#10B981', '#059669', '#14B8A6', '#84CC16'],
    particleColor: '#059669',
    swatchGradient: 'from-emerald-600 to-teal-500',
  },
  {
    id: 'crimson_ember',
    price: 30000,
    stroke: '#9F1239',
    hoverStroke: '#881337',
    darkBoardStroke: '#FB7185',
    darkBoardHoverStroke: '#FDA4AF',
    trailColors: ['#F43F5E', '#FB7185', '#F97316', '#FBBF24'],
    particleColor: '#BE123C',
    swatchGradient: 'from-rose-700 to-pink-500',
  },
  {
    id: 'sunset_coral',
    price: 50000,
    stroke: '#C2410C',
    hoverStroke: '#9A3412',
    darkBoardStroke: '#FB923C',
    darkBoardHoverStroke: '#FDBA74',
    trailColors: ['#EA580C', '#F97316', '#F59E0B', '#EC4899'],
    particleColor: '#EA580C',
    swatchGradient: 'from-orange-600 to-amber-500',
  },
  {
    id: 'royal_gold',
    price: 100000,
    stroke: '#B45309',
    hoverStroke: '#92400E',
    darkBoardStroke: '#FBBF24',
    darkBoardHoverStroke: '#FDE68A',
    trailColors: ['#F59E0B', '#FBBF24', '#D97706', '#FEF08A'],
    particleColor: '#D97706',
    swatchGradient: 'from-amber-600 to-yellow-400',
  },
];

export const BOARD_STYLE_COSMETICS: BoardStyleCosmetic[] = [
  { id: 'classic_dots', price: 0 },
  { id: 'studio_cross', price: 15000 },
  { id: 'clean_minimal', price: 30000 },
  { id: 'blueprint_grid', price: 45000 },
];

export const BOARD_THEME_COSMETICS: BoardThemeCosmetic[] = [
  {
    id: 'pure_white',
    price: 0,
    boardFill: '#FFFFFF',
    frameBgClass: 'bg-white',
    playSurfaceClass: 'bg-white text-slate-900',
    separatorStroke: '#FFFFFF',
    patternStroke: 'rgba(15, 23, 42, 0.17)',
    isDarkBoard: false,
    swatchClass: 'bg-white border-slate-200',
  },
  {
    id: 'warm_paper',
    price: 10000,
    boardFill: '#FFFBF2',
    frameBgClass: 'bg-[#FFFBF2]',
    playSurfaceClass: 'bg-[#FFF9EC] text-stone-900',
    separatorStroke: '#FFFBF2',
    patternStroke: 'rgba(120, 90, 50, 0.18)',
    isDarkBoard: false,
    swatchClass: 'bg-[#FFF8E6] border-amber-200',
  },
  {
    id: 'mint_mist',
    price: 20000,
    boardFill: '#F2FBF7',
    frameBgClass: 'bg-[#F2FBF7]',
    playSurfaceClass: 'bg-[#EFFAF5] text-emerald-950',
    separatorStroke: '#F2FBF7',
    patternStroke: 'rgba(6, 95, 70, 0.16)',
    isDarkBoard: false,
    swatchClass: 'bg-emerald-50 border-emerald-200',
  },
  {
    id: 'lavender_dusk',
    price: 40000,
    boardFill: '#F6F3FF',
    frameBgClass: 'bg-[#F6F3FF]',
    playSurfaceClass: 'bg-[#F3EFFF] text-slate-950',
    separatorStroke: '#F6F3FF',
    patternStroke: 'rgba(91, 33, 182, 0.16)',
    isDarkBoard: false,
    swatchClass: 'bg-violet-50 border-violet-200',
  },
  {
    id: 'midnight_slate',
    price: 80000,
    boardFill: '#0F172A',
    frameBgClass: 'bg-[#0F172A]',
    playSurfaceClass: 'bg-slate-950 text-slate-100',
    separatorStroke: '#0F172A',
    patternStroke: 'rgba(148, 163, 184, 0.22)',
    isDarkBoard: true,
    swatchClass: 'bg-slate-900 border-slate-700',
  },
];

export function getArrowColorCosmetic(id: ArrowColorId): ArrowColorCosmetic {
  return (
    ARROW_COLOR_COSMETICS.find((c) => c.id === id) ?? ARROW_COLOR_COSMETICS[0]
  );
}

export function getBoardStyleCosmetic(id: BoardStyleId): BoardStyleCosmetic {
  return (
    BOARD_STYLE_COSMETICS.find((s) => s.id === id) ?? BOARD_STYLE_COSMETICS[0]
  );
}

export function getBoardThemeCosmetic(id: BoardThemeId): BoardThemeCosmetic {
  return (
    BOARD_THEME_COSMETICS.find((t) => t.id === id) ?? BOARD_THEME_COSMETICS[0]
  );
}
