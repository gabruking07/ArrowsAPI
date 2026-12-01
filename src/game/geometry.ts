import { Arrow, Direction } from './types';

export interface Point {
  x: number;
  y: number;
}

export function dirVector(dir: Direction): Point {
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

export function dirAngleDeg(dir: Direction): number {
  switch (dir) {
    case 'E':
      return 0;
    case 'S':
      return 90;
    case 'W':
      return 180;
    case 'N':
      return -90;
  }
}

/**
 * Builds the resting spine points of an arrow in grid-cell coordinates (cell centers are x+0.5, y+0.5),
 * plus an extended exit track shooting well outside the grid boundary.
 */
export function buildArrowTrack(
  arrow: Arrow,
  gridWidth: number,
  gridHeight: number
): {
  baseSpine: Point[];
  extendedTrack: Point[];
  baseLength: number;
  exitDistance: number;
} {
  const v = dirVector(arrow.dir);
  let baseSpine: Point[];

  if (arrow.cells.length === 1) {
    const cx = arrow.cells[0].x + 0.5;
    const cy = arrow.cells[0].y + 0.5;
    baseSpine = [
      { x: cx - v.x * 0.18, y: cy - v.y * 0.18 },
      { x: cx, y: cy },
    ];
  } else {
    baseSpine = [];
    for (let idx = 0; idx < arrow.cells.length; idx++) {
      const c = arrow.cells[idx];
      const cx = c.x + 0.5;
      const cy = c.y + 0.5;
      if (idx === arrow.cells.length - 1) {
        const prev = arrow.cells[idx - 1];
        const entersStraight =
          prev.x === c.x - v.x && prev.y === c.y - v.y;
        baseSpine.push({ x: cx, y: cy });
        if (!entersStraight) {
          baseSpine.push({ x: cx + v.x * 0.2, y: cy + v.y * 0.2 });
        }
      } else {
        baseSpine.push({ x: cx, y: cy });
      }
    }
  }

  const baseLength = polylineLength(baseSpine);
  const head = baseSpine[baseSpine.length - 1];

  // Distance from head to clear the board plus full arrow length + extra margin
  let distToBorder = 1;
  if (v.x > 0) distToBorder = gridWidth - head.x;
  else if (v.x < 0) distToBorder = head.x;
  else if (v.y > 0) distToBorder = gridHeight - head.y;
  else if (v.y < 0) distToBorder = head.y;

  const exitExtension = Math.max(1, distToBorder) + baseLength + 2.5;
  const extendedTrack = [
    ...baseSpine,
    {
      x: head.x + v.x * exitExtension,
      y: head.y + v.y * exitExtension,
    },
  ];

  return {
    baseSpine,
    extendedTrack,
    baseLength,
    exitDistance: Math.max(1, distToBorder) + baseLength + 1.2,
  };
}

function dist(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function polylineLength(pts: Point[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += dist(pts[i - 1], pts[i]);
  }
  return len;
}

/**
 * Extracts a sub-polyline from distance `startDist` to `endDist` along `track`.
 * Also returns the tip angle in degrees at `endDist`.
 */
export function slicePolyline(
  track: Point[],
  startDist: number,
  endDist: number
): { points: Point[]; tip: Point; tipAngleDeg: number } {
  const clampedStart = Math.max(0, startDist);
  const clampedEnd = Math.max(clampedStart + 0.001, endDist);

  const result: Point[] = [];
  let accum = 0;
  let tipAngleDeg = 0;

  for (let i = 1; i < track.length; i++) {
    const a = track[i - 1];
    const b = track[i];
    const segLen = dist(a, b);
    if (segLen < 1e-6) continue;

    const segStart = accum;
    const segEnd = accum + segLen;

    if (segEnd >= clampedStart && segStart <= clampedEnd) {
      const t0 = Math.max(0, (clampedStart - segStart) / segLen);
      const t1 = Math.min(1, (clampedEnd - segStart) / segLen);

      const p0 = {
        x: a.x + (b.x - a.x) * t0,
        y: a.y + (b.y - a.y) * t0,
      };
      const p1 = {
        x: a.x + (b.x - a.x) * t1,
        y: a.y + (b.y - a.y) * t1,
      };

      if (result.length === 0) {
        result.push(p0);
      } else {
        const last = result[result.length - 1];
        if (dist(last, p0) > 1e-4) result.push(p0);
      }

      const last = result[result.length - 1];
      if (dist(last, p1) > 1e-4) result.push(p1);

      tipAngleDeg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    }

    accum = segEnd;
  }

  if (result.length === 0) {
    const fallback = track[track.length - 1];
    const prev = track[Math.max(0, track.length - 2)];
    tipAngleDeg = (Math.atan2(fallback.y - prev.y, fallback.x - prev.x) * 180) / Math.PI;
    return { points: [fallback, fallback], tip: fallback, tipAngleDeg };
  }

  const tip = result[result.length - 1];
  return { points: result, tip, tipAngleDeg };
}

/**
 * Samples a point and local tangent angle (radians) at `targetDist` along `track`.
 */
export function samplePointAtDistance(
  track: Point[],
  targetDist: number
): { point: Point; angleRad: number } | null {
  if (track.length < 2) return null;
  let accum = 0;
  const clamped = Math.max(0, targetDist);

  for (let i = 1; i < track.length; i++) {
    const a = track[i - 1];
    const b = track[i];
    const segLen = dist(a, b);
    if (segLen < 1e-6) continue;

    if (clamped <= accum + segLen || i === track.length - 1) {
      const t = Math.min(1, Math.max(0, (clamped - accum) / segLen));
      return {
        point: {
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
        },
        angleRad: Math.atan2(b.y - a.y, b.x - a.x),
      };
    }
    accum += segLen;
  }

  return null;
}

/**
 * Converts grid-coordinate points into an SVG path string with smooth rounded corners
 * when turning 90 degrees, scaled by `cellSize`.
 */
export function pointsToRoundedSvgPath(
  points: Point[],
  cellSize: number,
  cornerRadiusRatio = 0.28
): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    return `M ${points[0].x * cellSize} ${points[0].y * cellSize}`;
  }

  const scaled = points.map((p) => ({ x: p.x * cellSize, y: p.y * cellSize }));
  if (scaled.length === 2) {
    return `M ${scaled[0].x.toFixed(2)} ${scaled[0].y.toFixed(2)} L ${scaled[1].x.toFixed(2)} ${scaled[1].y.toFixed(2)}`;
  }

  const radius = cellSize * cornerRadiusRatio;
  let d = `M ${scaled[0].x.toFixed(2)} ${scaled[0].y.toFixed(2)}`;

  for (let i = 1; i < scaled.length - 1; i++) {
    const prev = scaled[i - 1];
    const curr = scaled[i];
    const next = scaled[i + 1];

    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;

    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 1e-3 || len2 < 1e-3) {
      d += ` L ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
      continue;
    }

    // Check collinearity
    const dot = (v1x * v2x + v1y * v2y) / (len1 * len2);
    if (dot > 0.999) {
      d += ` L ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
      continue;
    }

    const r = Math.min(radius, len1 * 0.45, len2 * 0.45);
    const pBeforeX = curr.x - (v1x / len1) * r;
    const pBeforeY = curr.y - (v1y / len1) * r;
    const pAfterX = curr.x + (v2x / len2) * r;
    const pAfterY = curr.y + (v2y / len2) * r;

    d += ` L ${pBeforeX.toFixed(2)} ${pBeforeY.toFixed(2)} Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${pAfterX.toFixed(2)} ${pAfterY.toFixed(2)}`;
  }

  const last = scaled[scaled.length - 1];
  d += ` L ${last.x.toFixed(2)} ${last.y.toFixed(2)}`;
  return d;
}
