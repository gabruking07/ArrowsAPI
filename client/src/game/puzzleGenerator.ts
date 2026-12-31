// @ts-nocheck -- legacy shared generator relies on bounded indexed access patterns.
import {
  Arrow,
  Cell,
  DAILY_STREAK_REWARDS,
  DifficultyTier,
  Direction,
  PuzzleLevel,
  TOTAL_LEVELS,
} from './types.js';

const ALL_DIRS: Direction[] = ['N', 'S', 'E', 'W'];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DAILY_CHALLENGE_START_DATE = '2026-12-01';

export function isDailyChallengeDateAvailable(
  dateKey: string,
  todayKey: string = getTodayDateKey()
): boolean {
  return dateKey >= DAILY_CHALLENGE_START_DATE && dateKey <= todayKey;
}

export function getPreviousDateKey(dateKey: string = getTodayDateKey()): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() - 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export interface LoginStreakStatus {
  claimedToday: boolean;
  currentStreak: number;
  nextStreak: number;
  activeCycleDay: number; // 1..7
  todayReward: number;
  todayKey: string;
}

export function getLoginStreakStatus(
  loginStreakCount: number,
  lastLoginClaimDate: string | null,
  todayKey: string = getTodayDateKey()
): LoginStreakStatus {
  const safeCount = Math.max(0, Math.floor(loginStreakCount));
  if (lastLoginClaimDate === todayKey) {
    const currentStreak = Math.max(1, safeCount);
    const activeCycleDay = ((currentStreak - 1) % 7) + 1;
    return {
      claimedToday: true,
      currentStreak,
      nextStreak: currentStreak,
      activeCycleDay,
      todayReward: DAILY_STREAK_REWARDS[activeCycleDay - 1],
      todayKey,
    };
  }

  const yesterdayKey = getPreviousDateKey(todayKey);
  const isConsecutive =
    lastLoginClaimDate === yesterdayKey && safeCount > 0;
  const currentStreak = isConsecutive ? safeCount : 0;
  const nextStreak = currentStreak + 1;
  const activeCycleDay = ((nextStreak - 1) % 7) + 1;

  return {
    claimedToday: false,
    currentStreak,
    nextStreak,
    activeCycleDay,
    todayReward: DAILY_STREAK_REWARDS[activeCycleDay - 1],
    todayKey,
  };
}

export function getDailyDayNumber(dateKey: string = getTodayDateKey()): number {
  const parts = dateKey.split('-');
  const day = Number(parts[2]);
  return Number.isFinite(day) && day > 0 ? day : new Date().getDate();
}

export function parseDateKey(dateKey: string): {
  year: number;
  month: number;
  day: number;
} {
  const [y, m, d] = dateKey.split('-').map(Number);
  return {
    year: Number.isFinite(y) && y > 0 ? y : new Date().getFullYear(),
    month: Number.isFinite(m) && m >= 1 && m <= 12 ? m : new Date().getMonth() + 1,
    day: Number.isFinite(d) && d >= 1 && d <= 31 ? d : new Date().getDate(),
  };
}

export function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getFirstWeekdayOfMonth(year: number, month: number): number {
  return new Date(year, month - 1, 1).getDay();
}

export function getDailyStreak(completedDates: string[], todayKey: string): number {
  const set = new Set(completedDates);
  let streak = 0;
  const [y, m, d] = todayKey.split('-').map(Number);
  const cursor = new Date(y, (m || 1) - 1, d || 1);

  const fmt = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

  if (!set.has(fmt(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  while (set.has(fmt(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/**
 * Number-based difficulty rule:
 * - Multiples of 10 -> Expert (60x60)
 * - Multiples of 5  -> Hard (45x45)
 * - Even numbers    -> Medium (30x30)
 * - Odd numbers     -> Easy (15x15)
 */
export function getDifficultyForNumber(n: number): {
  tier: DifficultyTier;
  label: string;
  size: number;
} {
  if (n % 10 === 0) {
    return { tier: 'expert', label: 'Expert', size: 60 };
  }
  if (n % 5 === 0) {
    return { tier: 'hard', label: 'Hard', size: 45 };
  }
  if (n % 2 === 0) {
    return { tier: 'medium', label: 'Medium', size: 30 };
  }
  return { tier: 'easy', label: 'Easy', size: 15 };
}

export function deltaForDir(dir: Direction): Cell {
  switch (dir) {
    case 'N':
      return { x: 0, y: -1 };
    case 'S':
      return { x: 0, y: 1 };
    case 'E':
      return { x: 1, y: 0 };
    case 'W':
      return { x: -1, y: 0 };
  }
}

export function getExitRayCells(
  head: Cell,
  dir: Direction,
  width: number,
  height: number
): Cell[] {
  const d = deltaForDir(dir);
  const ray: Cell[] = [];
  let cx = head.x + d.x;
  let cy = head.y + d.y;
  while (cx >= 0 && cx < width && cy >= 0 && cy < height) {
    ray.push({ x: cx, y: cy });
    cx += d.x;
    cy += d.y;
  }
  return ray;
}

export interface ArrowCheckResult {
  free: boolean;
  blockerCell: Cell | null;
  blockedByArrowId: string | null;
}

export function buildArrowOccupancyGrid(
  allArrows: Arrow[],
  pillars: Cell[],
  width: number,
  height: number
): Int32Array {
  const grid = new Int32Array(width * height).fill(-1);
  for (const pillar of pillars) grid[pillar.y * width + pillar.x] = -2;
  for (let i = 0; i < allArrows.length; i++) {
    for (const cell of allArrows[i].cells) grid[cell.y * width + cell.x] = i;
  }
  return grid;
}

export function checkArrowStatus(
  arrow: Arrow,
  allArrows: Arrow[],
  pillars: Cell[],
  width: number,
  height: number,
  prebuiltGrid?: Int32Array
): ArrowCheckResult {
  const grid = prebuiltGrid ?? buildArrowOccupancyGrid(allArrows, pillars, width, height);
  if (!prebuiltGrid && !allArrows.some((a) => a.id === arrow.id)) {
    for (let k = 0; k < arrow.cells.length - 1; k++) {
      const c = arrow.cells[k];
      grid[c.y * width + c.x] = -3;
    }
  }

  const head = arrow.cells[arrow.cells.length - 1];
  const d = deltaForDir(arrow.dir);
  let cx = head.x + d.x;
  let cy = head.y + d.y;

  while (cx >= 0 && cx < width && cy >= 0 && cy < height) {
    const occupant = grid[cy * width + cx];
    if (occupant === -2) {
      return {
        free: false,
        blockerCell: { x: cx, y: cy },
        blockedByArrowId: null,
      };
    }
    if (occupant === -3) {
      return {
        free: false,
        blockerCell: { x: cx, y: cy },
        blockedByArrowId: arrow.id,
      };
    }
    if (occupant >= 0) {
      return {
        free: false,
        blockerCell: { x: cx, y: cy },
        blockedByArrowId: allArrows[occupant].id,
      };
    }
    cx += d.x;
    cy += d.y;
  }

  return { free: true, blockerCell: null, blockedByArrowId: null };
}

export function filterStillBlockedArrowIds(
  candidateIds: string[],
  arrows: Arrow[],
  pillars: Cell[],
  width: number,
  height: number
): string[] {
  if (candidateIds.length === 0) return [];
  const grid = new Int32Array(width * height).fill(-1);
  for (const p of pillars) {
    grid[p.y * width + p.x] = -2;
  }
  const byId = new Map<string, Arrow>();
  for (let i = 0; i < arrows.length; i++) {
    const a = arrows[i];
    byId.set(a.id, a);
    for (const c of a.cells) {
      grid[c.y * width + c.x] = i;
    }
  }
  const stillBlocked: string[] = [];
  for (const id of candidateIds) {
    const arrow = byId.get(id);
    if (!arrow) continue;
    if (!isArrowFreeOnGrid(arrow, grid, width, height)) {
      stillBlocked.push(id);
    }
  }
  return stillBlocked;
}

function isArrowFreeOnGrid(
  arrow: Arrow,
  grid: Int32Array,
  width: number,
  height: number
): boolean {
  const head = arrow.cells[arrow.cells.length - 1];
  const d = deltaForDir(arrow.dir);
  let cx = head.x + d.x;
  let cy = head.y + d.y;
  while (cx >= 0 && cx < width && cy >= 0 && cy < height) {
    if (grid[cy * width + cx] !== -1) {
      return false;
    }
    cx += d.x;
    cy += d.y;
  }
  return true;
}

export function findSmartHintArrow(
  arrows: Arrow[],
  pillars: Cell[],
  width: number,
  height: number
): Arrow | null {
  if (arrows.length === 0) return null;

  const grid = new Int32Array(width * height).fill(-1);
  for (const p of pillars) {
    grid[p.y * width + p.x] = -2;
  }
  for (let i = 0; i < arrows.length; i++) {
    for (const c of arrows[i].cells) {
      grid[c.y * width + c.x] = i;
    }
  }

  const freeIndices: number[] = [];
  for (let i = 0; i < arrows.length; i++) {
    if (isArrowFreeOnGrid(arrows[i], grid, width, height)) {
      freeIndices.push(i);
    }
  }
  if (freeIndices.length === 0) return null;

  let bestIdx = freeIndices[0];
  let bestScore = -1;

  const step = Math.max(1, Math.floor(freeIndices.length / 14));
  for (let k = 0; k < freeIndices.length; k += step) {
    const idx = freeIndices[k];
    const cand = arrows[idx];

    for (const c of cand.cells) {
      grid[c.y * width + c.x] = -1;
    }

    let unlockedCount = 0;
    const sampleStep = arrows.length > 100 ? 2 : 1;
    for (let j = 0; j < arrows.length; j += sampleStep) {
      if (j === idx) continue;
      if (isArrowFreeOnGrid(arrows[j], grid, width, height)) {
        unlockedCount++;
      }
    }

    for (const c of cand.cells) {
      grid[c.y * width + c.x] = idx;
    }

    const score = unlockedCount * 10 + cand.cells.length;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }

  return arrows[bestIdx];
}

interface LevelSpec {
  width: number;
  height: number;
  minLength: number;
  maxLength: number;
  title: string;
  difficulty: DifficultyTier;
  difficultyLabel: string;
}

function getSpecForNumber(n: number, title: string): LevelSpec {
  const diff = getDifficultyForNumber(n);
  switch (diff.tier) {
    case 'easy':
      return {
        width: 15,
        height: 15,
        minLength: 6,
        maxLength: 16,
        title,
        difficulty: diff.tier,
        difficultyLabel: diff.label,
      };
    case 'medium':
      return {
        width: 30,
        height: 30,
        minLength: 9,
        maxLength: 24,
        title,
        difficulty: diff.tier,
        difficultyLabel: diff.label,
      };
    case 'hard':
      return {
        width: 45,
        height: 45,
        minLength: 11,
        maxLength: 32,
        title,
        difficulty: diff.tier,
        difficultyLabel: diff.label,
      };
    case 'expert':
      return {
        width: 60,
        height: 60,
        minLength: 13,
        maxLength: 40,
        title,
        difficulty: diff.tier,
        difficultyLabel: diff.label,
      };
  }
}

function isCellOnArrowExitRay(cx: number, cy: number, arrow: Arrow): boolean {
  const head = arrow.cells[arrow.cells.length - 1];
  switch (arrow.dir) {
    case 'N':
      return cx === head.x && cy < head.y;
    case 'S':
      return cx === head.x && cy > head.y;
    case 'E':
      return cy === head.y && cx > head.x;
    case 'W':
      return cy === head.y && cx < head.x;
  }
}

function verifySolvableFast(
  arrows: Arrow[],
  solutionOrder: string[],
  pillars: Cell[],
  width: number,
  height: number
): boolean {
  const idToIdx = new Map<string, number>();
  const grid = new Int32Array(width * height).fill(-1);

  for (const p of pillars) {
    grid[p.y * width + p.x] = -2;
  }
  for (let i = 0; i < arrows.length; i++) {
    idToIdx.set(arrows[i].id, i);
    for (const c of arrows[i].cells) {
      grid[c.y * width + c.x] = i;
    }
  }

  let cleared = 0;
  for (const id of solutionOrder) {
    const idx = idToIdx.get(id);
    if (idx === undefined) return false;
    const arrow = arrows[idx];
    if (!isArrowFreeOnGrid(arrow, grid, width, height)) {
      return false;
    }
    for (const c of arrow.cells) {
      grid[c.y * width + c.x] = -1;
    }
    cleared++;
  }
  return cleared === arrows.length;
}

const DX = [0, 0, 1, -1];
const DY = [-1, 1, 0, 0];

/**
 * Generates a 100%-filled, zero-gap, zero-pillar puzzle by forward peeling
 * winding arrows from clear-ray frontier heads inward, followed by tail
 * absorption so every single grid cell belongs to an arrow of length >= 2.
 */
function buildFullGridAttempt(
  spec: LevelSpec,
  rng: () => number
): { arrows: Arrow[]; solutionOrder: string[]; coverage: number; minLen: number } {
  const W = spec.width;
  const H = spec.height;
  const N = W * H;

  const remaining = new Uint8Array(N).fill(1);
  const deg = new Uint8Array(N);
  const ownerArrow = new Int32Array(N).fill(-1);
  const tailAtCell = new Int32Array(N).fill(-1);
  const pathStamp = new Uint32Array(N);
  let stampCounter = 1;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let d = 0;
      if (x > 0) d++;
      if (x + 1 < W) d++;
      if (y > 0) d++;
      if (y + 1 < H) d++;
      deg[y * W + x] = d;
    }
  }

  const rowLeft = new Int32Array(H).fill(0);
  const rowRight = new Int32Array(H).fill(W - 1);
  const colTop = new Int32Array(W).fill(0);
  const colBottom = new Int32Array(W).fill(H - 1);

  let remainingCount = N;
  const carvedArrows: Arrow[] = [];

  const carveCell = (idx: number, arrowIdx: number) => {
    remaining[idx] = 0;
    ownerArrow[idx] = arrowIdx;
    remainingCount--;

    const x = idx % W;
    const y = (idx / W) | 0;

    if (x > 0 && remaining[idx - 1]) deg[idx - 1]--;
    if (x + 1 < W && remaining[idx + 1]) deg[idx + 1]--;
    if (y > 0 && remaining[idx - W]) deg[idx - W]--;
    if (y + 1 < H && remaining[idx + W]) deg[idx + W]--;

    if (x === rowLeft[y]) {
      let lx = x;
      while (lx < W && remaining[y * W + lx] === 0) lx++;
      rowLeft[y] = lx;
    }
    if (x === rowRight[y]) {
      let rx = x;
      while (rx >= 0 && remaining[y * W + rx] === 0) rx--;
      rowRight[y] = rx;
    }
    if (y === colTop[x]) {
      let ty = y;
      while (ty < H && remaining[ty * W + x] === 0) ty++;
      colTop[x] = ty;
    }
    if (y === colBottom[x]) {
      let by = y;
      while (by >= 0 && remaining[by * W + x] === 0) by--;
      colBottom[x] = by;
    }
  };

  // Absorb any uncarved cells touching an arrow's tail without blocking its ray
  const absorbNeighborsIntoTails = (seedIndices?: number[]) => {
    const queue: number[] = [];
    if (seedIndices) {
      for (const idx of seedIndices) {
        const x = idx % W;
        const y = (idx / W) | 0;
        for (let k = 0; k < 4; k++) {
          const nx = x + DX[k];
          const ny = y + DY[k];
          if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
          const nIdx = ny * W + nx;
          if (remaining[nIdx] === 1 && deg[nIdx] === 0) {
            queue.push(nIdx);
          }
        }
      }
    } else {
      for (let i = 0; i < N; i++) {
        if (remaining[i] === 1) queue.push(i);
      }
    }

    let changed = true;
    while (changed && queue.length > 0) {
      changed = false;
      for (let qi = 0; qi < queue.length; qi++) {
        const sIdx = queue[qi];
        if (remaining[sIdx] === 0) continue;
        const sx = sIdx % W;
        const sy = (sIdx / W) | 0;

        let absorbed = false;
        for (let k = 0; k < 4; k++) {
          const nx = sx + DX[k];
          const ny = sy + DY[k];
          if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
          const nIdx = ny * W + nx;
          const aIdx = tailAtCell[nIdx];
          if (aIdx < 0) continue;
          const arrow = carvedArrows[aIdx];
          if (isCellOnArrowExitRay(sx, sy, arrow)) continue;

          arrow.cells.unshift({ x: sx, y: sy });
          tailAtCell[nIdx] = -1;
          tailAtCell[sIdx] = aIdx;
          carveCell(sIdx, aIdx);
          absorbed = true;
          changed = true;
          break;
        }

        if (absorbed) {
          for (let k = 0; k < 4; k++) {
            const nx = sx + DX[k];
            const ny = sy + DY[k];
            if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
            const nIdx = ny * W + nx;
            if (remaining[nIdx] === 1) queue.push(nIdx);
          }
        }
      }
    }
  };

  const earlyExitTarget = Math.max(3, Math.floor(W / 6));
  const preferOuterOpening = carvedArrows.length < earlyExitTarget;

  while (remainingCount > 0) {
    let bestHeadX = -1;
    let bestHeadY = -1;
    let bestHeadDir: Direction = 'W';
    let bestHeadScore = -1e9;
    const isOpeningPhase = carvedArrows.length < earlyExitTarget;

    for (let y = 0; y < H; y++) {
      const lx = rowLeft[y];
      if (lx < W) {
        const idx = y * W + lx;
        const hasNeck = lx + 1 < W && remaining[idx + 1] === 1;
        if (hasNeck) {
          const score =
            160 +
            (isOpeningPhase ? (lx === 0 ? 50 : -20) : lx > 0 ? 12 : 0) +
            rng() * 14;
          if (score > bestHeadScore) {
            bestHeadScore = score;
            bestHeadX = lx;
            bestHeadY = y;
            bestHeadDir = 'W';
          }
        }
      }
      const rx = rowRight[y];
      if (rx >= 0 && rx !== lx) {
        const idx = y * W + rx;
        const hasNeck = rx - 1 >= 0 && remaining[idx - 1] === 1;
        if (hasNeck) {
          const score =
            160 +
            (isOpeningPhase ? (rx === W - 1 ? 50 : -20) : rx < W - 1 ? 12 : 0) +
            rng() * 14;
          if (score > bestHeadScore) {
            bestHeadScore = score;
            bestHeadX = rx;
            bestHeadY = y;
            bestHeadDir = 'E';
          }
        }
      }
    }

    for (let x = 0; x < W; x++) {
      const ty = colTop[x];
      if (ty < H) {
        const idx = ty * W + x;
        const hasNeck = ty + 1 < H && remaining[idx + W] === 1;
        if (hasNeck) {
          const score =
            160 +
            (isOpeningPhase ? (ty === 0 ? 50 : -20) : ty > 0 ? 12 : 0) +
            rng() * 14;
          if (score > bestHeadScore) {
            bestHeadScore = score;
            bestHeadX = x;
            bestHeadY = ty;
            bestHeadDir = 'N';
          }
        }
      }
      const by = colBottom[x];
      if (by >= 0 && by !== ty) {
        const idx = by * W + x;
        const hasNeck = by - 1 >= 0 && remaining[idx - W] === 1;
        if (hasNeck) {
          const score =
            160 +
            (isOpeningPhase ? (by === H - 1 ? 50 : -20) : by < H - 1 ? 12 : 0) +
            rng() * 14;
          if (score > bestHeadScore) {
            bestHeadScore = score;
            bestHeadX = x;
            bestHeadY = by;
            bestHeadDir = 'S';
          }
        }
      }
    }

    if (bestHeadX < 0) {
      absorbNeighborsIntoTails();
      break;
    }

    const headIdx = bestHeadY * W + bestHeadX;

    const d = deltaForDir(bestHeadDir);
    stampCounter++;
    const stamp = stampCounter;

    const path: number[] = [headIdx];
    pathStamp[headIdx] = stamp;

    // Step 1: straight neck behind head (head - dir)
    const neckX = bestHeadX - d.x;
    const neckY = bestHeadY - d.y;
    const straightNeckIdx =
      neckX >= 0 && neckX < W && neckY >= 0 && neckY < H
        ? neckY * W + neckX
        : -1;

    if (straightNeckIdx < 0 || remaining[straightNeckIdx] !== 1) {
      absorbNeighborsIntoTails();
      break;
    }
    const secondIdx = straightNeckIdx;

    path.push(secondIdx);
    pathStamp[secondIdx] = stamp;

    const targetLen =
      spec.minLength +
      Math.floor(rng() * (spec.maxLength - spec.minLength + 1));

    // Step 2: grow longer winding path inward using Warnsdorff + turn cadence
    let runStraight = 1;
    const preferredStraightRun = 1 + Math.floor(rng() * 3);

    while (path.length < targetLen) {
      const curIdx = path[path.length - 1];
      const prevIdx = path[path.length - 2];
      const cx = curIdx % W;
      const cy = (curIdx / W) | 0;
      const px = prevIdx % W;
      const py = (prevIdx / W) | 0;
      const pdx = cx - px;
      const pdy = cy - py;

      let bestNext = -1;
      let bestScore = -1e9;
      let chosenTurned = false;

      // Count effective remaining neighbors of any cell excluding stamped path
      const effDeg = (cellIdx: number): number => {
        const ux = cellIdx % W;
        const uy = (cellIdx / W) | 0;
        let cnt = 0;
        if (ux > 0 && remaining[cellIdx - 1] && pathStamp[cellIdx - 1] !== stamp) cnt++;
        if (ux + 1 < W && remaining[cellIdx + 1] && pathStamp[cellIdx + 1] !== stamp) cnt++;
        if (uy > 0 && remaining[cellIdx - W] && pathStamp[cellIdx - W] !== stamp) cnt++;
        if (uy + 1 < H && remaining[cellIdx + W] && pathStamp[cellIdx + W] !== stamp) cnt++;
        return cnt;
      };

      for (let k = 0; k < 4; k++) {
        const nx = cx + DX[k];
        const ny = cy + DY[k];
        if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
        const nIdx = ny * W + nx;
        if (remaining[nIdx] === 0 || pathStamp[nIdx] === stamp) continue;

        const nEff = effDeg(nIdx);

        // Check if choosing nIdx strands another neighbor of curIdx as a 0-deg singleton
        let stranded = 0;
        for (let m = 0; m < 4; m++) {
          const ox = cx + DX[m];
          const oy = cy + DY[m];
          if (ox < 0 || ox >= W || oy < 0 || oy >= H) continue;
          const oIdx = oy * W + ox;
          if (oIdx === nIdx || remaining[oIdx] === 0 || pathStamp[oIdx] === stamp) continue;
          if (effDeg(oIdx) === 0) stranded++;
        }

        const isStraight = DX[k] === pdx && DY[k] === pdy;
        let score = 0;

        if (nEff === 0) {
          // Stepping into a dead-end leaf is great if we aren't stranding another sibling
          score += stranded === 0 ? 180 : -40;
        } else {
          // Warnsdorff heuristic: hug boundaries and narrow corridors
          score += (4 - nEff) * 18;
        }

        score -= stranded * 160;

        // Encourage crisp right-angle winding bends & U-turns like the reference
        if (runStraight >= preferredStraightRun) {
          score += isStraight ? -8 : 16;
        } else {
          score += isStraight ? 12 : 4;
        }

        // For the first few arrows, steer inward from the outer perimeter so
        // multiple distinct entry exits remain open around the edges at start
        if (preferOuterOpening && carvedArrows.length < earlyExitTarget) {
          const onOuterEdge = nx === 0 || nx === W - 1 || ny === 0 || ny === H - 1;
          if (onOuterEdge && nEff > 0) score -= 45;
        }

        score += rng() * 5;

        if (score > bestScore) {
          bestScore = score;
          bestNext = nIdx;
          chosenTurned = !isStraight;
        }
      }

      if (bestNext < 0) break;

      path.push(bestNext);
      pathStamp[bestNext] = stamp;
      runStraight = chosenTurned ? 1 : runStraight + 1;

      // If we stepped into a degree-0 dead end, end arrow cleanly at that leaf
      let hasNextExit = false;
      const bx = bestNext % W;
      const by = (bestNext / W) | 0;
      if (bx > 0 && remaining[bestNext - 1] && pathStamp[bestNext - 1] !== stamp) hasNextExit = true;
      else if (bx + 1 < W && remaining[bestNext + 1] && pathStamp[bestNext + 1] !== stamp) hasNextExit = true;
      else if (by > 0 && remaining[bestNext - W] && pathStamp[bestNext - W] !== stamp) hasNextExit = true;
      else if (by + 1 < H && remaining[bestNext + W] && pathStamp[bestNext + W] !== stamp) hasNextExit = true;
      if (!hasNextExit) break;
    }

    // If the tail currently touches a single isolated uncarved cell (deg === 1), grab it now
    while (true) {
      const tailIdx = path[path.length - 1];
      const tx = tailIdx % W;
      const ty = (tailIdx / W) | 0;
      let loneNb = -1;
      for (let k = 0; k < 4; k++) {
        const nx = tx + DX[k];
        const ny = ty + DY[k];
        if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
        const nIdx = ny * W + nx;
        if (remaining[nIdx] === 0 || pathStamp[nIdx] === stamp) continue;
        let nDeg = 0;
        if (nx > 0 && remaining[nIdx - 1] && pathStamp[nIdx - 1] !== stamp) nDeg++;
        if (nx + 1 < W && remaining[nIdx + 1] && pathStamp[nIdx + 1] !== stamp) nDeg++;
        if (ny > 0 && remaining[nIdx - W] && pathStamp[nIdx - W] !== stamp) nDeg++;
        if (ny + 1 < H && remaining[nIdx + W] && pathStamp[nIdx + W] !== stamp) nDeg++;
        if (nDeg === 0) {
          loneNb = nIdx;
          break;
        }
      }
      if (loneNb < 0) break;
      path.push(loneNb);
      pathStamp[loneNb] = stamp;
    }

    // Commit carved arrow ([tail, ..., head])
    const arrowIdx = carvedArrows.length;
    const cells: Cell[] = [];
    for (let i = path.length - 1; i >= 0; i--) {
      const idx = path[i];
      cells.push({ x: idx % W, y: (idx / W) | 0 });
    }

    const arrow: Arrow = {
      id: `a_${arrowIdx + 1}`,
      cells,
      dir: bestHeadDir,
      colorIndex: arrowIdx % 5,
    };
    carvedArrows.push(arrow);

    for (const idx of path) {
      carveCell(idx, arrowIdx);
    }
    tailAtCell[path[path.length - 1]] = arrowIdx;

    // Immediately absorb any isolated neighbors created along this arrow into adjacent tails
    absorbNeighborsIntoTails(path);
  }

  // Final global tail-absorption sweep
  if (remainingCount > 0) {
    absorbNeighborsIntoTails();
  }

  // Re-handoff any rare remaining 1-cell gap via tail swap or prefix-split
  if (remainingCount > 0) {
    for (let sIdx = 0; sIdx < N; sIdx++) {
      if (remaining[sIdx] === 0) continue;
      const sx = sIdx % W;
      const sy = (sIdx / W) | 0;

      let resolved = false;
      for (let k = 0; k < 4 && !resolved; k++) {
        const nx = sx + DX[k];
        const ny = sy + DY[k];
        if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
        const nIdx = ny * W + nx;
        const aIdx = ownerArrow[nIdx];
        if (aIdx < 0) continue;
        const a = carvedArrows[aIdx];

        if (a.cells.length >= 3) {
          const c0 = a.cells[0];
          const c1 = a.cells[1];
          if (c1.x === nx && c1.y === ny) {
            const c0Idx = c0.y * W + c0.x;
            for (let m = 0; m < 4 && !resolved; m++) {
              const bx = c0.x + DX[m];
              const by = c0.y + DY[m];
              if (bx < 0 || bx >= W || by < 0 || by >= H) continue;
              const bTailIdx = by * W + bx;
              const bIdx = tailAtCell[bTailIdx];
              if (bIdx < 0 || bIdx === aIdx) continue;
              const b = carvedArrows[bIdx];
              if (
                bIdx < aIdx &&
                !isCellOnArrowExitRay(c0.x, c0.y, b) &&
                !isCellOnArrowExitRay(sx, sy, a)
              ) {
                b.cells.unshift(c0);
                tailAtCell[bTailIdx] = -1;
                tailAtCell[c0Idx] = bIdx;
                ownerArrow[c0Idx] = bIdx;

                a.cells[0] = { x: sx, y: sy };
                tailAtCell[sIdx] = aIdx;
                carveCell(sIdx, aIdx);
                resolved = true;
              }
            }
          }
        }

        // Prefix-split fallback: if nIdx is cells[pos] (pos >= 2, pos < len - 1),
        // split prefix [0..pos-1] if one of its ends has a clear ray after earlier arrows exit
        if (!resolved && a.cells.length >= 4) {
          const pos = a.cells.findIndex((c) => c.x === nx && c.y === ny);
          if (pos >= 2 && pos < a.cells.length - 1) {
            const laterOccupied = new Uint8Array(N);
            for (let j = aIdx; j < carvedArrows.length; j++) {
              for (const c of carvedArrows[j].cells) {
                laterOccupied[c.y * W + c.x] = 1;
              }
            }
            for (let u = 0; u < N; u++) {
              if (remaining[u]) laterOccupied[u] = 1;
            }
            const prefix = a.cells.slice(0, pos);
            laterOccupied[sIdx] = 1;

            const tryEndpoint = (headCell: Cell, cellsOrdered: Cell[]): Arrow | null => {
              const prevCell =
                cellsOrdered.length >= 2
                  ? cellsOrdered[cellsOrdered.length - 2]
                  : null;
              const straightOnly = prevCell
                ? ALL_DIRS.filter((d1) => {
                    const v1 = deltaForDir(d1);
                    return (
                      headCell.x - prevCell.x === v1.x &&
                      headCell.y - prevCell.y === v1.y
                    );
                  })
                : ALL_DIRS;

              for (const dir of straightOnly) {
                const dv = deltaForDir(dir);
                let rx = headCell.x + dv.x;
                let ry = headCell.y + dv.y;
                let ok = true;
                while (rx >= 0 && rx < W && ry >= 0 && ry < H) {
                  if (laterOccupied[ry * W + rx]) {
                    ok = false;
                    break;
                  }
                  rx += dv.x;
                  ry += dv.y;
                }
                if (ok) {
                  return {
                    id: `${a.id}_p`,
                    cells: cellsOrdered,
                    dir,
                    colorIndex: (a.colorIndex + 2) % 5,
                  };
                }
              }
              return null;
            };

            const splitPrefix =
              tryEndpoint(prefix[prefix.length - 1], prefix) ??
              tryEndpoint(prefix[0], [...prefix].reverse());

            if (splitPrefix) {
              const newSuffixCells = [{ x: sx, y: sy }, ...a.cells.slice(pos)];
              if (!isCellOnArrowExitRay(sx, sy, a)) {
                const oldTail = a.cells[0];
                tailAtCell[oldTail.y * W + oldTail.x] = -1;
                a.cells = newSuffixCells;
                tailAtCell[sIdx] = aIdx;
                carveCell(sIdx, aIdx);
                carvedArrows.splice(aIdx, 0, splitPrefix);
                // Re-index ownerArrow/tailAtCell cleanly for remaining checks
                tailAtCell.fill(-1);
                for (let idxA = 0; idxA < carvedArrows.length; idxA++) {
                  const arr = carvedArrows[idxA];
                  arr.id = `a_${idxA + 1}`;
                  const t = arr.cells[0];
                  tailAtCell[t.y * W + t.x] = idxA;
                  for (const c of arr.cells) {
                    ownerArrow[c.y * W + c.x] = idxA;
                  }
                }
                resolved = true;
              }
            }
          }
        }
      }
    }
    if (remainingCount > 0) {
      absorbNeighborsIntoTails();
    }
  }

  let minLen = carvedArrows.length > 0 ? Infinity : 0;
  for (const a of carvedArrows) {
    if (a.cells.length < minLen) minLen = a.cells.length;
  }

  const solutionOrder = carvedArrows.map((a) => a.id);

  // Shuffle display order so IDs/render order doesn't hint at solution
  const shuffledArrows = [...carvedArrows];
  for (let i = shuffledArrows.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledArrows[i], shuffledArrows[j]] = [shuffledArrows[j], shuffledArrows[i]];
  }

  return {
    arrows: shuffledArrows,
    solutionOrder,
    coverage: N - remainingCount,
    minLen,
  };
}

function generateFromSpec(
  spec: LevelSpec,
  levelNumber: number,
  baseSeed: number,
  isDaily = false,
  dailyDateKey?: string
): PuzzleLevel {
  const totalCells = spec.width * spec.height;
  const maxAttempts = spec.width >= 45 ? 40 : 32;
  let bestLevel: PuzzleLevel | null = null;
  let bestCoverage = -1;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const seed = (baseSeed + attempt * 97531) >>> 0;
    const rng = mulberry32(seed);
    const attemptResult = buildFullGridAttempt(spec, rng);

    if (
      attemptResult.coverage >= bestCoverage &&
      verifySolvableFast(
        attemptResult.arrows,
        attemptResult.solutionOrder,
        [],
        spec.width,
        spec.height
      )
    ) {
      bestCoverage = attemptResult.coverage;
      bestLevel = {
        levelNumber,
        difficulty: spec.difficulty,
        difficultyLabel: spec.difficultyLabel,
        title: spec.title,
        width: spec.width,
        height: spec.height,
        arrows: attemptResult.arrows,
        pillars: [],
        parMoves: attemptResult.arrows.length,
        solutionOrder: attemptResult.solutionOrder,
        isDaily,
        dailyDateKey,
      };

      if (attemptResult.coverage === totalCells && attemptResult.minLen >= 2) {
        return bestLevel;
      }
    }
  }

  return (
    bestLevel ?? {
      levelNumber,
      difficulty: spec.difficulty,
      difficultyLabel: spec.difficultyLabel,
      title: spec.title,
      width: 4,
      height: 4,
      arrows: [
        { id: 'a_1', cells: [{ x: 0, y: 1 }, { x: 1, y: 1 }], dir: 'E', colorIndex: 0 },
        { id: 'a_2', cells: [{ x: 2, y: 2 }, { x: 2, y: 1 }], dir: 'N', colorIndex: 1 },
        { id: 'a_3', cells: [{ x: 1, y: 2 }, { x: 1, y: 3 }], dir: 'S', colorIndex: 2 },
      ],
      pillars: [],
      parMoves: 3,
      solutionOrder: ['a_2', 'a_1', 'a_3'],
      isDaily,
      dailyDateKey,
    }
  );
}

const CAMPAIGN_CACHE_LIMIT = 16;
const campaignLevelCache = new Map<number, PuzzleLevel>();
const dailyLevelCache = new Map<string, PuzzleLevel>();

export function isCampaignLevelCached(levelNumber: number): boolean {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, levelNumber));
  return campaignLevelCache.has(clamped);
}

export function cacheCampaignLevel(level: PuzzleLevel): void {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, level.levelNumber));
  if (level.levelNumber !== clamped) return;
  if (campaignLevelCache.has(clamped)) {
    campaignLevelCache.delete(clamped);
  } else if (campaignLevelCache.size >= CAMPAIGN_CACHE_LIMIT) {
    const oldestKey = campaignLevelCache.keys().next().value;
    if (oldestKey !== undefined) campaignLevelCache.delete(oldestKey);
  }
  campaignLevelCache.set(clamped, level);
}

/** Generates without touching the in-memory cache; used by the prewarm worker. */
export function generateCampaignLevelUncached(levelNumber: number): PuzzleLevel {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, levelNumber));
  const spec = getSpecForNumber(clamped, `Level ${clamped}`);
  const baseSeed = hashString(`campaign:full-v2:level:${clamped}`);
  return generateFromSpec(spec, clamped, baseSeed, false);
}

export function generateCampaignLevel(levelNumber: number): PuzzleLevel {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, levelNumber));
  const cached = campaignLevelCache.get(clamped);
  if (cached) {
    campaignLevelCache.delete(clamped);
    campaignLevelCache.set(clamped, cached);
    return cached;
  }
  const level = generateCampaignLevelUncached(clamped);
  cacheCampaignLevel(level);
  return level;
}

export function generateSingleDailyChallenge(
  dateKey: string = getTodayDateKey()
): PuzzleLevel {
  const cached = dailyLevelCache.get(dateKey);
  if (cached) {
    dailyLevelCache.delete(dateKey);
    dailyLevelCache.set(dateKey, cached);
    return cached;
  }
  const level = generateSingleDailyChallengeUncached(dateKey);
  cacheDailyChallengeLevel(level);
  return level;
}

export function isDailyChallengeCached(dateKey: string): boolean {
  return dailyLevelCache.has(dateKey);
}

export function cacheDailyChallengeLevel(level: PuzzleLevel): void {
  const dateKey = level.dailyDateKey;
  if (!level.isDaily || !dateKey) return;
  if (dailyLevelCache.has(dateKey)) {
    dailyLevelCache.delete(dateKey);
  } else if (dailyLevelCache.size >= 8) {
    const oldestKey = dailyLevelCache.keys().next().value;
    if (oldestKey !== undefined) dailyLevelCache.delete(oldestKey);
  }
  dailyLevelCache.set(dateKey, level);
}

export function generateSingleDailyChallengeUncached(
  dateKey: string = getTodayDateKey()
): PuzzleLevel {
  const dayNum = getDailyDayNumber(dateKey);
  const spec = getSpecForNumber(dayNum, 'Daily Challenge');
  const baseSeed = hashString(`daily-challenge:full-v2:${dateKey}`);
  return generateFromSpec(spec, dayNum, baseSeed, true, dateKey);
}

export function getChallengeBudgets(level: PuzzleLevel): {
  moveLimit: number;
  timeLimitSec: number;
} {
  const count = Math.max(3, level.arrows.length);
  const moveSlack = Math.max(2, Math.min(8, Math.ceil(count * 0.14)));
  const moveLimit = Math.max(level.parMoves + 2, count + moveSlack);
  const timeLimitSec = Math.max(40, Math.min(300, Math.round(count * 3.8 + 14)));
  return { moveLimit, timeLimitSec };
}

export interface CustomValidationResult {
  solvable: boolean;
  solutionOrder: string[];
  blockedIds: string[];
}

export function validateCustomLevel(
  arrows: Arrow[],
  pillars: Cell[],
  width: number,
  height: number
): CustomValidationResult {
  if (arrows.length === 0) {
    return { solvable: false, solutionOrder: [], blockedIds: [] };
  }

  let remaining = [...arrows];
  const solutionOrder: string[] = [];

  while (remaining.length > 0) {
    const freeBatch: Arrow[] = [];
    for (const candidate of remaining) {
      const st = checkArrowStatus(candidate, remaining, pillars, width, height);
      if (st.free) {
        freeBatch.push(candidate);
      }
    }
    if (freeBatch.length === 0) {
      return {
        solvable: false,
        solutionOrder,
        blockedIds: remaining.map((a) => a.id),
      };
    }
    const freeSet = new Set(freeBatch.map((a) => a.id));
    for (const f of freeBatch) {
      solutionOrder.push(f.id);
    }
    remaining = remaining.filter((a) => !freeSet.has(a.id));
  }

  return { solvable: true, solutionOrder, blockedIds: [] };
}

const DIR_INDEX: Record<Direction, number> = { N: 0, S: 1, E: 2, W: 3 };
const INDEX_DIR: Direction[] = ['N', 'S', 'E', 'W'];

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeCustomLevelCode(
  title: string,
  width: number,
  height: number,
  arrows: Arrow[]
): string {
  const cleanTitle = title.trim().slice(0, 32) || 'Custom Puzzle';
  const payload = {
    v: 1,
    t: cleanTitle,
    w: width,
    h: height,
    a: arrows.map((arrow) => [
      DIR_INDEX[arrow.dir],
      ...arrow.cells.flatMap((c) => [c.x, c.y]),
    ]),
  };
  return `ALE1:${toBase64Url(JSON.stringify(payload))}`;
}

export function decodeCustomLevelCode(
  rawInput: string
): { level: PuzzleLevel; title: string; code: string } | null {
  try {
    let trimmed = rawInput.trim();
    if (!trimmed) return null;

    // Extract `?level=` or `#level=` if the user pasted a full URL
    if (trimmed.includes('level=')) {
      const match = trimmed.match(/[?#&]level=([^&#\s]+)/i);
      if (match && match[1]) {
        trimmed = decodeURIComponent(match[1]);
      }
    }

    if (!trimmed.startsWith('ALE1:')) return null;
    const encoded = trimmed.slice(5);
    if (!encoded) return null;

    const json = JSON.parse(fromBase64Url(encoded)) as {
      v?: number;
      t?: unknown;
      w?: unknown;
      h?: unknown;
      a?: unknown;
    };

    if (json.v !== 1) return null;
    const width = Number(json.w);
    const height = Number(json.h);
    if (
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 4 ||
      width > 12 ||
      height < 4 ||
      height > 12
    ) {
      return null;
    }

    if (!Array.isArray(json.a) || json.a.length === 0 || json.a.length > 80) {
      return null;
    }

    const occupied = new Set<string>();
    const arrows: Arrow[] = [];

    for (let i = 0; i < json.a.length; i++) {
      const row = json.a[i];
      if (!Array.isArray(row) || row.length < 3 || row.length % 2 === 0) {
        return null;
      }
      const dirIdx = Number(row[0]);
      if (!Number.isInteger(dirIdx) || dirIdx < 0 || dirIdx > 3) return null;
      const dir = INDEX_DIR[dirIdx];

      const cells: Cell[] = [];
      for (let j = 1; j < row.length; j += 2) {
        const x = Number(row[j]);
        const y = Number(row[j + 1]);
        if (
          !Number.isInteger(x) ||
          !Number.isInteger(y) ||
          x < 0 ||
          x >= width ||
          y < 0 ||
          y >= height
        ) {
          return null;
        }
        const key = `${x},${y}`;
        if (occupied.has(key)) return null;
        if (cells.length > 0) {
          const prev = cells[cells.length - 1];
          if (Math.abs(x - prev.x) + Math.abs(y - prev.y) !== 1) return null;
        }
        occupied.add(key);
        cells.push({ x, y });
      }

      arrows.push({
        id: `c_${i + 1}`,
        cells,
        dir,
        colorIndex: i % 5,
      });
    }

    const validation = validateCustomLevel(arrows, [], width, height);
    if (!validation.solvable) return null;

    const title =
      typeof json.t === 'string' && json.t.trim()
        ? json.t.trim().slice(0, 32)
        : 'Shared Puzzle';

    const difficulty: DifficultyTier =
      width >= 11 ? 'hard' : width >= 8 ? 'medium' : 'easy';

    const level: PuzzleLevel = {
      levelNumber: 1,
      difficulty,
      difficultyLabel:
        difficulty === 'hard'
          ? 'Hard'
          : difficulty === 'medium'
            ? 'Medium'
            : 'Easy',
      title,
      width,
      height,
      arrows,
      pillars: [],
      parMoves: arrows.length,
      solutionOrder: validation.solutionOrder,
      isCustom: true,
    };

    return { level, title, code: trimmed };
  } catch {
    return null;
  }
}

