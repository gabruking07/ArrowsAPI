import React, { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import {
  buildArrowTrack,
  dirAngleDeg,
  dirVector,
  Point,
  pointsToRoundedSvgPath,
  slicePolyline,
} from '../game/geometry';
import {
  getArrowColorCosmetic,
  getBoardStyleCosmetic,
  getBoardThemeCosmetic,
} from '../game/cosmetics';
import { easeInOutCubic, getRecoilDistance } from '../game/animation';
import {
  measureInputToNextFrame,
  recordPerformanceMetric,
  recordReactRender,
} from '../game/performanceDiagnostics';
import {
  Arrow,
  ArrowColorId,
  BlockedArrowAnim,
  BoardStyleId,
  BoardThemeId,
  Cell,
  FpsLimit,
  FlyingArrowAnim,
  Particle,
} from '../game/types';

interface ArrowBoardProps {
  width: number;
  height: number;
  arrows: Arrow[];
  pillars: Cell[];
  flyingArrows: FlyingArrowAnim[];
  blockedAnims: BlockedArrowAnim[];
  particles: Particle[];
  hintArrowId: string | null;
  stuckArrowIds?: string[];
  tutorialArrowId?: string | null;
  tutorialTone?: 'free' | 'stuck';
  boardShakeAt: number;
  onArrowClick: (arrow: Arrow) => void;
  interactive?: boolean;
  maxBoardPx?: number;
  footerLeft?: React.ReactNode;
  arrowColorId?: ArrowColorId;
  boardStyleId?: BoardStyleId;
  boardThemeId?: BoardThemeId;
  fpsLimit?: FpsLimit;
}

const CELL_UNIT = 100;

interface CachedArrowGeometry {
  gridWidth: number;
  gridHeight: number;
  track: ReturnType<typeof buildArrowTrack>;
  pathD: string;
  exitDirection: Point;
  tipPx: Point;
  tipAngleDeg: number;
  headLabel: string;
}

const arrowGeomCache = new WeakMap<Arrow, CachedArrowGeometry>();

function getArrowGeometry(
  arrow: Arrow,
  gridWidth: number,
  gridHeight: number
): CachedArrowGeometry {
  const existing = arrowGeomCache.get(arrow);
  if (
    existing &&
    existing.gridWidth === gridWidth &&
    existing.gridHeight === gridHeight
  ) {
    return existing;
  }

  const track = buildArrowTrack(arrow, gridWidth, gridHeight);
  const pathD = pointsToRoundedSvgPath(track.baseSpine, CELL_UNIT, 0.15);
  const tip = track.baseSpine[track.baseSpine.length - 1];
  const exitEnd = track.extendedTrack[track.extendedTrack.length - 1];
  const exitStart = track.extendedTrack[track.extendedTrack.length - 2];
  const exitSegmentLength = Math.hypot(exitEnd.x - exitStart.x, exitEnd.y - exitStart.y) || 1;
  const exitDirection = {
    x: (exitEnd.x - exitStart.x) / exitSegmentLength,
    y: (exitEnd.y - exitStart.y) / exitSegmentLength,
  };
  const tipPx = { x: tip.x * CELL_UNIT, y: tip.y * CELL_UNIT };
  const tipAngleDeg = dirAngleDeg(arrow.dir);
  const head = arrow.cells[arrow.cells.length - 1];
  const headLabel = `pointing ${arrow.dir} at column ${head.x + 1}, row ${head.y + 1}`;

  const computed: CachedArrowGeometry = {
    gridWidth,
    gridHeight,
    track,
    pathD,
    exitDirection,
    tipPx,
    tipAngleDeg,
    headLabel,
  };
  arrowGeomCache.set(arrow, computed);
  return computed;
}

function getFlightGeometry(geometry: CachedArrowGeometry, travel: number) {
  const flight = slicePolyline(
    geometry.track.extendedTrack,
    travel,
    travel + geometry.track.baseLength
  );
  return {
    pathD: pointsToRoundedSvgPath(flight.points, CELL_UNIT, 0.15),
    tipPx: { x: flight.tip.x * CELL_UNIT, y: flight.tip.y * CELL_UNIT },
    tipAngleDeg: flight.tipAngleDeg,
  };
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  );
}

interface StaticArrowItemProps {
  arrow: Arrow;
  pathD: string;
  tipX: number;
  tipY: number;
  tipAngleDeg: number;
  headLabel: string;
  headPath: string;
  strokeColor: string;
  separatorStroke: string;
  shaftWidth: number;
  haloWidth: number;
  hitWidth: number;
  isHinted: boolean;
  isBlocked: boolean;
  isDense: boolean;
  reduceMotion: boolean;
  clickable: boolean;
  suppressClickRef: React.MutableRefObject<boolean>;
  onArrowClick: (arrow: Arrow) => void;
}

const StaticArrowItem = memo<StaticArrowItemProps>(
  ({
    arrow,
    pathD,
    tipX,
    tipY,
    tipAngleDeg,
    headLabel,
    headPath,
    strokeColor,
    separatorStroke,
    shaftWidth,
    haloWidth,
    hitWidth,
    isHinted,
    isBlocked,
    isDense,
    reduceMotion,
    clickable,
    suppressClickRef,
    onArrowClick,
  }) => {
    const tipXStr = tipX.toFixed(2);
    const tipYStr = tipY.toFixed(2);

    return (
      <g
        style={
          isHinted
            ? { filter: 'drop-shadow(0 0 8px rgba(217, 119, 6, 0.5))' }
            : undefined
        }
        role={clickable ? 'button' : undefined}
        tabIndex={clickable ? 0 : undefined}
        aria-label={
          clickable
            ? `${isBlocked ? 'Red stuck' : 'Black'} arrow ${headLabel}`
            : undefined
        }
        onClick={
          clickable
            ? (e) => {
                e.stopPropagation();
                if (suppressClickRef.current) return;
                onArrowClick(arrow);
              }
            : undefined
        }
        onKeyDown={
          clickable
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onArrowClick(arrow);
                }
              }
            : undefined
        }
        className={
          clickable
            ? 'cursor-pointer focus:outline-none transition-opacity duration-75 hover:opacity-80 active:opacity-65'
            : 'pointer-events-none'
        }
      >
        <path
          d={pathD}
          fill="none"
          stroke={separatorStroke}
          strokeWidth={haloWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={pathD}
          fill="none"
          stroke={strokeColor}
          strokeWidth={shaftWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g transform={`translate(${tipXStr}, ${tipYStr}) rotate(${tipAngleDeg})`}>
          <path
            d={headPath}
            fill={strokeColor}
            stroke={strokeColor}
            strokeWidth={6}
            strokeLinejoin="round"
          />
        </g>

        {isHinted && (
          <circle
            cx={tipX}
            cy={tipY}
            r={CELL_UNIT * (isDense ? 0.85 : 0.38)}
            fill="none"
            stroke="#D97706"
            strokeWidth={isDense ? 8 : 3.5}
            strokeDasharray="12 8"
          >
            {!reduceMotion && (
              <animateTransform
                attributeName="transform"
                type="rotate"
                from={`0 ${tipX} ${tipY}`}
                to={`360 ${tipX} ${tipY}`}
                dur="4s"
                repeatCount="indefinite"
              />
            )}
          </circle>
        )}

        {clickable && (
          <path
            d={pathD}
            fill="none"
            stroke="transparent"
            strokeWidth={hitWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </g>
    );
  }
);
StaticArrowItem.displayName = 'StaticArrowItem';

interface StaticBoardSvgProps {
  width: number;
  height: number;
  pad: number;
  svgW: number;
  svgH: number;
  patternId: string;
  boardStyleId: BoardStyleId;
  boardFill: string;
  patternStroke: string;
  separatorStroke: string;
  baseStroke: string;
  dotRadius: number;
  isDense: boolean;
  shaftWidth: number;
  haloWidth: number;
  hitWidth: number;
  headPath: string;
  arrows: Arrow[];
  blockedHideIds: Set<string>;
  stuckSet: Set<string>;
  hintArrow: Arrow | null;
  hintArrowId: string | null;
  tutorialArrow: Arrow | null;
  tutorialTone: 'free' | 'stuck';
  interactive: boolean;
  reduceMotion: boolean;
  suppressClickRef: React.MutableRefObject<boolean>;
  onArrowClick: (arrow: Arrow) => void;
}

const StaticBoardSvg = memo<StaticBoardSvgProps>(
  ({
    width,
    height,
    pad,
    svgW,
    svgH,
    patternId,
    boardStyleId,
    boardFill,
    patternStroke,
    separatorStroke,
    baseStroke,
    dotRadius,
    isDense,
    shaftWidth,
    haloWidth,
    hitWidth,
    headPath,
    arrows,
    blockedHideIds,
    stuckSet,
    hintArrow,
    hintArrowId,
    tutorialArrow,
    tutorialTone,
    interactive,
    reduceMotion,
    suppressClickRef,
    onArrowClick,
  }) => {
    return (
      <svg
        viewBox={`${-pad} ${-pad} ${svgW} ${svgH}`}
        className="w-full h-full overflow-visible select-none"
      >
        <defs>
          <pattern
            id={patternId}
            width={CELL_UNIT}
            height={CELL_UNIT}
            patternUnits="userSpaceOnUse"
          >
            {boardStyleId === 'classic_dots' && (
              <circle
                cx={CELL_UNIT * 0.5}
                cy={CELL_UNIT * 0.5}
                r={dotRadius}
                fill={patternStroke}
              />
            )}
            {boardStyleId === 'blueprint_grid' && (
              <path
                d={`M ${CELL_UNIT} 0 L 0 0 0 ${CELL_UNIT}`}
                fill="none"
                stroke={patternStroke}
                strokeWidth={3}
              />
            )}
            {boardStyleId === 'studio_cross' && (
              <g
                stroke={patternStroke}
                strokeWidth={3.2}
                strokeLinecap="round"
              >
                <line
                  x1={CELL_UNIT * 0.5 - 8}
                  y1={CELL_UNIT * 0.5}
                  x2={CELL_UNIT * 0.5 + 8}
                  y2={CELL_UNIT * 0.5}
                />
                <line
                  x1={CELL_UNIT * 0.5}
                  y1={CELL_UNIT * 0.5 - 8}
                  x2={CELL_UNIT * 0.5}
                  y2={CELL_UNIT * 0.5 + 8}
                />
              </g>
            )}
          </pattern>
        </defs>

        <rect
          x={0}
          y={0}
          width={width * CELL_UNIT}
          height={height * CELL_UNIT}
          fill={boardFill}
        />

        {boardStyleId !== 'clean_minimal' && (
          <rect
            x={0}
            y={0}
            width={width * CELL_UNIT}
            height={height * CELL_UNIT}
            fill={`url(#${patternId})`}
          />
        )}

        {hintArrow &&
          (() => {
            const head = hintArrow.cells[hintArrow.cells.length - 1];
            const hx = (head.x + 0.5) * CELL_UNIT;
            const hy = (head.y + 0.5) * CELL_UNIT;
            let ex = hx;
            let ey = hy;
            if (hintArrow.dir === 'E') ex = width * CELL_UNIT + 20;
            if (hintArrow.dir === 'W') ex = -20;
            if (hintArrow.dir === 'S') ey = height * CELL_UNIT + 20;
            if (hintArrow.dir === 'N') ey = -20;
            return (
              <line
                x1={hx}
                y1={hy}
                x2={ex}
                y2={ey}
                stroke="#D97706"
                strokeWidth={isDense ? 10 : 3.5}
                strokeDasharray={isDense ? '24 16' : '10 8'}
                strokeLinecap="round"
                opacity={0.85}
              />
            );
          })()}

        {tutorialArrow &&
          hintArrowId !== tutorialArrow.id &&
          (() => {
            const head = tutorialArrow.cells[tutorialArrow.cells.length - 1];
            const hx = (head.x + 0.5) * CELL_UNIT;
            const hy = (head.y + 0.5) * CELL_UNIT;
            const color = tutorialTone === 'stuck' ? '#E11D48' : '#4F46E5';
            let ex = hx;
            let ey = hy;
            if (tutorialTone === 'free') {
              if (tutorialArrow.dir === 'E') ex = width * CELL_UNIT + 20;
              if (tutorialArrow.dir === 'W') ex = -20;
              if (tutorialArrow.dir === 'S') ey = height * CELL_UNIT + 20;
              if (tutorialArrow.dir === 'N') ey = -20;
            } else {
              if (tutorialArrow.dir === 'E') ex = hx + CELL_UNIT * 1.1;
              if (tutorialArrow.dir === 'W') ex = hx - CELL_UNIT * 1.1;
              if (tutorialArrow.dir === 'S') ey = hy + CELL_UNIT * 1.1;
              if (tutorialArrow.dir === 'N') ey = hy - CELL_UNIT * 1.1;
            }
            return (
              <g className="pointer-events-none">
                <line
                  x1={hx}
                  y1={hy}
                  x2={ex}
                  y2={ey}
                  stroke={color}
                  strokeWidth={isDense ? 9 : 4}
                  strokeDasharray={isDense ? '22 14' : '10 8'}
                  strokeLinecap="round"
                  opacity={0.55}
                />
                <circle
                  cx={hx}
                  cy={hy}
                  r={CELL_UNIT * 0.72}
                  fill="none"
                  stroke={color}
                  strokeWidth={10}
                  opacity={0.78}
                >
                  {!reduceMotion && (
                    <>
                      <animate
                        attributeName="r"
                        values={`${CELL_UNIT * 0.58};${CELL_UNIT * 1.15};${CELL_UNIT * 0.58}`}
                        dur="1.7s"
                        repeatCount="indefinite"
                      />
                      <animate
                        attributeName="opacity"
                        values="0.85;0.18;0.85"
                        dur="1.7s"
                        repeatCount="indefinite"
                      />
                    </>
                  )}
                </circle>
              </g>
            );
          })()}

        {arrows.map((arrow) => {
          if (blockedHideIds.has(arrow.id)) return null;
          const geom = getArrowGeometry(arrow, width, height);
          const isHinted = hintArrowId === arrow.id;
          const isBlocked = stuckSet.has(arrow.id);
          const strokeColor = isBlocked
            ? '#E11D48'
            : isHinted
              ? '#D97706'
              : baseStroke;

          return (
            <StaticArrowItem
              key={arrow.id}
              arrow={arrow}
              pathD={geom.pathD}
              tipX={geom.tipPx.x}
              tipY={geom.tipPx.y}
              tipAngleDeg={geom.tipAngleDeg}
              headLabel={geom.headLabel}
              headPath={headPath}
              strokeColor={strokeColor}
              separatorStroke={separatorStroke}
              shaftWidth={shaftWidth}
              haloWidth={haloWidth}
              hitWidth={hitWidth}
              isHinted={isHinted}
              isBlocked={isBlocked}
              isDense={isDense}
              reduceMotion={reduceMotion}
              clickable={interactive}
              suppressClickRef={suppressClickRef}
              onArrowClick={onArrowClick}
            />
          );
        })}
      </svg>
    );
  }
);
StaticBoardSvg.displayName = 'StaticBoardSvg';

interface AnimatedEffectsOverlaySvgProps {
  width: number;
  height: number;
  pad: number;
  svgW: number;
  svgH: number;
  clipId: string;
  isDense: boolean;
  shaftWidth: number;
  haloWidth: number;
  headPath: string;
  separatorStroke: string;
  baseStroke: string;
  trailColors: readonly string[];
  arrows: Arrow[];
  flyingArrows: FlyingArrowAnim[];
  blockedAnims: BlockedArrowAnim[];
  particles: Particle[];
  reduceMotion: boolean;
  fpsLimit: FpsLimit;
}

const AnimatedEffectsOverlaySvg = memo<AnimatedEffectsOverlaySvgProps>(({
  width,
  height,
  pad,
  svgW,
  svgH,
  clipId,
  isDense,
  shaftWidth,
  haloWidth,
  headPath,
  separatorStroke,
  baseStroke,
  trailColors,
  arrows,
  flyingArrows,
  blockedAnims,
  particles,
  reduceMotion,
  fpsLimit,
}) => {
  const nowRef = useRef(performance.now());
  const svgRef = useRef<SVGSVGElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const hasActiveAnims =
    flyingArrows.length > 0 || blockedAnims.length > 0 || (!reduceMotion && particles.length > 0);

  const flyingTrails = useMemo(() => {
    const map = new Map<
      string,
      {
        x: number;
        y: number;
        vx: number;
        vy: number;
        spawnMs: number;
        lifeMs: number;
        radiusRatio: number;
        color: string;
      }[]
    >();

    for (const f of flyingArrows) {
      const { track, exitDirection } = getArrowGeometry(f.arrow, width, height);
      const head = track.baseSpine[track.baseSpine.length - 1];
      const direction = exitDirection;
      const normal = { x: -direction.y, y: direction.x };
      const startDist = Math.min(track.exitDistance * 0.12, track.baseLength * 0.12);
      const endDist = track.exitDistance * 0.86;
      const span = Math.max(0.4, endDist - startDist);
      const count = Math.min(8, Math.max(4, Math.round(span * 1.1)));

      const motes: {
        x: number;
        y: number;
        vx: number;
        vy: number;
        spawnMs: number;
        lifeMs: number;
        radiusRatio: number;
        color: string;
      }[] = [];

      for (let i = 0; i < count; i++) {
        const u = count > 1 ? i / (count - 1) : 0;
        const s = startDist + u * span;

        const seed1 =
          Math.sin((i + 1) * 12.9898 + f.startTime * 0.017) * 43758.5453;
        const h1 = seed1 - Math.floor(seed1);
        const seed2 =
          Math.sin((i + 7) * 78.233 + f.startTime * 0.031) * 24634.6345;
        const h2 = seed2 - Math.floor(seed2);

        const lateral = (h1 - 0.5) * 0.22;
        const passRatio = Math.min(0.92, Math.max(0, s / track.exitDistance));

        motes.push({
          x: head.x + direction.x * s + normal.x * lateral,
          y: head.y + direction.y * s + normal.y * lateral,
          vx: direction.x * (0.45 + h1 * 0.45) + normal.x * (h2 - 0.5) * 0.75,
          vy: direction.y * (0.45 + h1 * 0.45) + normal.y * (h2 - 0.5) * 0.75,
          spawnMs: Math.pow(passRatio, 0.74) * f.duration,
          lifeMs: 195 + h2 * 75,
          radiusRatio: 0.085 + h1 * 0.055,
          color: trailColors[(i + Math.floor(h1 * 4)) % trailColors.length],
        });
      }

      map.set(f.arrow.id, motes);
    }

    return map;
  }, [flyingArrows, height, trailColors, width]);

  const arrowsById = useMemo(() => {
    if (blockedAnims.length === 0) return null;
    const m = new Map<string, Arrow>();
    for (const a of arrows) m.set(a.id, a);
    return m;
  }, [arrows, blockedAnims.length]);

  const completedAnimationSamplesRef = useRef(new WeakSet<object>());

  useEffect(() => {
    if (!hasActiveAnims) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const svg = svgRef.current;
    if (!svg) return;

    const recoilNodes = Array.from(
      svg.querySelectorAll<SVGGElement>('[data-recoil-index]')
    ).map((group) => ({
      group,
      paths: Array.from(group.querySelectorAll<SVGPathElement>('path')),
    }));
    const flyingNodes = Array.from(
      svg.querySelectorAll<SVGGElement>('[data-fly-index]')
    ).map((group) => {
      return {
        group,
        wake: group.querySelector<SVGPathElement>('[data-fly-wake]'),
        halo: group.querySelector<SVGPathElement>('[data-fly-halo]'),
        shaft: group.querySelector<SVGPathElement>('[data-fly-shaft]'),
        head: group.querySelector<SVGGElement>('[data-fly-head]'),
        motes: Array.from(
          group.querySelectorAll<SVGCircleElement>('[data-trail-mote]')
        ),
      };
    });
    const blockerNodes = Array.from(
      svg.querySelectorAll<SVGCircleElement>('[data-blocker-index]')
    );
    const particleNodes = Array.from(
      svg.querySelectorAll<SVGCircleElement>('[data-particle-index]')
    );

    const setDisplay = (element: SVGElement | null, visible: boolean) => {
      if (!element) return;
      if (visible) element.removeAttribute('display');
      else element.setAttribute('display', 'none');
    };
    const setAttribute = (
      element: Element | null,
      name: string,
      value: string | number
    ) => {
      if (!element) return;
      const stringValue = String(value);
      if (element.getAttribute(name) !== stringValue) {
        element.setAttribute(name, stringValue);
      }
    };
    const recordCompleted = (token: object, durationMs: number) => {
      if (completedAnimationSamplesRef.current.has(token)) return;
      completedAnimationSamplesRef.current.add(token);
      recordPerformanceMetric('animation.visibleDuration', durationMs);
    };

    const applyFrame = (timestamp: number) => {
      nowRef.current = timestamp;

      blockedAnims.forEach((animation, index) => {
        const arrow = arrowsById?.get(animation.arrowId);
        const nodes = recoilNodes[index];
        if (!arrow || !nodes) {
          setDisplay(nodes?.group ?? null, false);
          return;
        }
        setDisplay(nodes.group, true);
        const duration = reduceMotion ? Math.min(animation.duration, 150) : animation.duration;
        const progress = Math.min(1, Math.max(0, (timestamp - animation.startTime) / duration));
        let recoilDistance = 0;
        let flash = false;
        if (progress < 1) {
          flash = progress < 0.58;
          recoilDistance = getRecoilDistance(progress);
        } else {
          recordCompleted(animation, timestamp - animation.startTime);
        }
        const direction = dirVector(arrow.dir);
        const offsetX = direction.x * recoilDistance * CELL_UNIT;
        const offsetY = direction.y * recoilDistance * CELL_UNIT;
        const color = flash ? '#E11D48' : baseStroke;
        setAttribute(nodes.group, 'transform', `translate(${offsetX.toFixed(2)} ${offsetY.toFixed(2)})`);
        setAttribute(nodes.paths[1] ?? null, 'stroke', color);
        setAttribute(nodes.paths[2] ?? null, 'fill', color);
        setAttribute(nodes.paths[2] ?? null, 'stroke', color);
      });

      flyingArrows.forEach((animation, index) => {
        const nodes = flyingNodes[index];
        if (!nodes) return;
        const geometry = getArrowGeometry(animation.arrow, width, height);
        const { track, exitDirection } = geometry;
        const elapsedMs = Math.max(0, timestamp - animation.startTime);
        const duration = reduceMotion ? Math.min(animation.duration, 150) : animation.duration;
        const rawProgress = Math.min(1, elapsedMs / duration);
        const eased = easeInOutCubic(rawProgress);
        const travel = eased * track.exitDistance;
        const direction = exitDirection;
        const flight = getFlightGeometry(geometry, travel);
        const trailMotes = flyingTrails.get(animation.arrow.id) ?? [];
        const head = track.baseSpine[track.baseSpine.length - 1];
        const wakeStart = Math.max(0, travel - Math.min(2.6, Math.max(0.9, track.baseLength * 0.85)));
        const wakePath = rawProgress > 0.04 && rawProgress < 1
          ? `M ${(head.x + direction.x * wakeStart) * CELL_UNIT} ${(head.y + direction.y * wakeStart) * CELL_UNIT} L ${(head.x + direction.x * travel) * CELL_UNIT} ${(head.y + direction.y * travel) * CELL_UNIT}`
          : null;
        const opacity = rawProgress > 0.9 ? Math.max(0, 1 - (rawProgress - 0.9) / 0.1) : 1;
        nodes.group.style.opacity = String(opacity);
        setAttribute(nodes.wake, 'd', wakePath ?? '');
        setDisplay(nodes.wake, !reduceMotion && wakePath !== null);
        setAttribute(nodes.halo, 'd', flight.pathD);
        setAttribute(nodes.shaft, 'd', flight.pathD);
        setAttribute(nodes.head, 'transform', `translate(${flight.tipPx.x.toFixed(2)}, ${flight.tipPx.y.toFixed(2)}) rotate(${flight.tipAngleDeg.toFixed(2)})`);
        if (elapsedMs >= duration) {
          recordCompleted(animation, timestamp - animation.startTime);
        }

        if (reduceMotion) return;
        trailMotes.forEach((mote, moteIndex) => {
          const circle = nodes.motes[moteIndex];
          if (!circle) return;
          const ageMs = elapsedMs - mote.spawnMs;
          const visible = ageMs >= 0 && ageMs < mote.lifeMs;
          setDisplay(circle, visible);
          if (!visible) return;
          const progress = ageMs / mote.lifeMs;
          const ageSec = ageMs / 1000;
          setAttribute(circle, 'cx', (mote.x + mote.vx * ageSec) * CELL_UNIT);
          setAttribute(circle, 'cy', (mote.y + mote.vy * ageSec) * CELL_UNIT);
          setAttribute(
            circle,
            'r',
            CELL_UNIT * mote.radiusRatio * (1 - progress * 0.65)
          );
          setAttribute(circle, 'opacity', (1 - progress) * 0.88);
        });
      });

      blockedAnims.forEach((animation, index) => {
        const circle = blockerNodes[index];
        if (!circle) return;
        const duration = reduceMotion ? Math.min(animation.duration, 150) : animation.duration;
        const progress = Math.min(1, Math.max(0, (timestamp - animation.startTime) / duration));
        const eased = easeInOutCubic(progress);
        const visible = progress < 1;
        setDisplay(circle, visible);
        if (!visible) {
          recordCompleted(animation, timestamp - animation.startTime);
          return;
        }
        setAttribute(
          circle,
          'r',
          CELL_UNIT * ((isDense ? 0.55 : 0.28) + eased * 0.35)
        );
        setAttribute(circle, 'opacity', (1 - eased) * 0.9);
      });

      if (!reduceMotion) particles.forEach((particle, index) => {
        const circle = particleNodes[index];
        if (!circle) return;
        const age = Math.max(0, (timestamp - particle.bornAt) / 1000);
        const progress = age / particle.life;
        const visible = progress < 1;
        setDisplay(circle, visible);
        if (!visible) {
          recordCompleted(particle, timestamp - particle.bornAt);
          return;
        }
        setAttribute(circle, 'cx', (particle.x + particle.vx * age) * CELL_UNIT);
        setAttribute(circle, 'cy', (particle.y + particle.vy * age + 1.2 * age * age) * CELL_UNIT);
        setAttribute(circle, 'opacity', 1 - progress * progress);
        setAttribute(
          circle,
          'r',
          (isDense ? particle.size * 2.2 : particle.size) *
            (1 - progress * 0.5)
        );
      });
    };

    let running = true;
    let lastPaintAt = 0;
    const isVisible = () =>
      typeof document === 'undefined' || document.visibilityState === 'visible';
    const tick = (timestamp: number) => {
      rafRef.current = null;
      if (!running || !isVisible()) return;
      if (timestamp - lastPaintAt >= 1000 / fpsLimit) {
        lastPaintAt = timestamp;
        applyFrame(timestamp);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    const onVisibilityChange = () => {
      if (!isVisible()) {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        return;
      }
      lastPaintAt = 0;
      applyFrame(performance.now());
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    if (isVisible()) {
      applyFrame(performance.now());
      rafRef.current = requestAnimationFrame(tick);
    }

    return () => {
      running = false;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [
    arrowsById,
    baseStroke,
    blockedAnims,
    flyingArrows,
    flyingTrails,
    fpsLimit,
    hasActiveAnims,
    height,
    isDense,
    particles,
    reduceMotion,
    shaftWidth,
    width,
  ]);

  if (!hasActiveAnims) return null;

  return (
    <svg
      ref={svgRef}
      viewBox={`${-pad} ${-pad} ${svgW} ${svgH}`}
      className="pointer-events-none absolute inset-0 w-full h-full overflow-visible select-none"
    >
      <defs>
        <clipPath id={clipId}>
          <rect
            x={-pad * 2.2}
            y={-pad * 2.2}
            width={svgW + pad * 2.4}
            height={svgH + pad * 2.4}
          />
        </clipPath>
      </defs>

      {/* Active Recoiling Blocked Arrows */}
      {blockedAnims.map((b, index) => {
        const arrow = arrowsById?.get(b.arrowId);
        if (!arrow) {
          return (
            <g
              key={`recoil-${b.arrowId}`}
              data-recoil-index={index}
              display="none"
            />
          );
        }
        const geom = getArrowGeometry(arrow, width, height);
        const duration = reduceMotion ? Math.min(b.duration, 150) : b.duration;
        const p = Math.min(1, Math.max(0, (nowRef.current - b.startTime) / duration));
        let recoilDistance = 0;
        let isBlockedFlash = false;
        if (p < 1) {
          isBlockedFlash = p < 0.58;
          recoilDistance = getRecoilDistance(p);
        }
        const direction = dirVector(arrow.dir);
        const offsetX = direction.x * recoilDistance * CELL_UNIT;
        const offsetY = direction.y * recoilDistance * CELL_UNIT;
        const strokeColor = isBlockedFlash ? '#E11D48' : baseStroke;

        return (
          <g key={`recoil-${arrow.id}`} data-recoil-index={index} transform={`translate(${offsetX.toFixed(2)} ${offsetY.toFixed(2)})`}>
            <path
              data-recoil-halo
              d={geom.pathD}
              fill="none"
              stroke={separatorStroke}
              strokeWidth={haloWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              data-recoil-shaft
              d={geom.pathD}
              fill="none"
              stroke={strokeColor}
              strokeWidth={shaftWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <g
              data-recoil-head
              transform={`translate(${geom.tipPx.x.toFixed(2)}, ${geom.tipPx.y.toFixed(2)}) rotate(${geom.tipAngleDeg.toFixed(2)})`}
            >
              <path
                d={headPath}
                fill={strokeColor}
                stroke={strokeColor}
                strokeWidth={6}
                strokeLinejoin="round"
              />
            </g>
          </g>
        );
      })}

      {/* Flying Escaping Arrows & Path-Following Particle Trails */}
      <g clipPath={`url(#${clipId})`}>
        {flyingArrows.map((f, index) => {
          const geometry = getArrowGeometry(f.arrow, width, height);
          const { track, exitDirection } = geometry;
          const elapsedMs = Math.max(0, nowRef.current - f.startTime);
          const duration = reduceMotion ? Math.min(f.duration, 150) : f.duration;
          const rawP = Math.min(1, elapsedMs / duration);
          const eased = easeInOutCubic(rawP);
          const travel = eased * track.exitDistance;
          const direction = exitDirection;
          const flight = getFlightGeometry(geometry, travel);

          const trailMotes = flyingTrails.get(f.arrow.id) ?? [];
          const head = track.baseSpine[track.baseSpine.length - 1];
          const wakeStart = Math.max(0, travel - Math.min(2.6, Math.max(0.9, track.baseLength * 0.85)));
          const wakePath = rawP > 0.04 && rawP < 1
            ? `M ${(head.x + direction.x * wakeStart) * CELL_UNIT} ${(head.y + direction.y * wakeStart) * CELL_UNIT} L ${(head.x + direction.x * travel) * CELL_UNIT} ${(head.y + direction.y * travel) * CELL_UNIT}`
            : null;
          const opacity = rawP > 0.9 ? Math.max(0, 1 - (rawP - 0.9) / 0.1) : 1;

          return (
            <g
              key={`fly-wrap-${f.arrow.id}`}
              data-fly-index={index}
              style={{ opacity }}
            >
              {!reduceMotion && (
                <path
                  data-fly-wake
                  d={wakePath ?? ''}
                  display={wakePath ? undefined : 'none'}
                  fill="none"
                  stroke="rgba(99, 102, 241, 0.28)"
                  strokeWidth={shaftWidth * 0.72}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {!reduceMotion &&
                trailMotes.map((m, idx) => {
                  const ageMs = elapsedMs - m.spawnMs;
                  const visible = ageMs >= 0 && ageMs < m.lifeMs;
                  const p = visible ? ageMs / m.lifeMs : 0;
                  const ageSec = ageMs / 1000;
                  const cx = (m.x + m.vx * ageSec) * CELL_UNIT;
                  const cy = (m.y + m.vy * ageSec) * CELL_UNIT;
                  const r = CELL_UNIT * m.radiusRatio * (1 - p * 0.65);
                  const alpha = (1 - p) * 0.88;
                  return (
                    <circle
                      key={`trail-${f.arrow.id}-${idx}`}
                      data-trail-mote={idx}
                      cx={cx}
                      cy={cy}
                      r={r}
                      fill={m.color}
                      opacity={alpha}
                      display={visible ? undefined : 'none'}
                    />
                  );
                })}

              <g
                data-fly-body
              >
                  <path
                    data-fly-halo
                    d={flight.pathD}
                    fill="none"
                    stroke={separatorStroke}
                    strokeWidth={haloWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    data-fly-shaft
                    d={flight.pathD}
                    fill="none"
                    stroke={baseStroke}
                    strokeWidth={shaftWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <g
                    data-fly-head
                    transform={`translate(${flight.tipPx.x.toFixed(2)}, ${flight.tipPx.y.toFixed(2)}) rotate(${flight.tipAngleDeg.toFixed(2)})`}
                  >
                    <path
                      d={headPath}
                      fill={baseStroke}
                      stroke={baseStroke}
                      strokeWidth={6}
                      strokeLinejoin="round"
                    />
                  </g>
              </g>
            </g>
          );
        })}
      </g>

      {/* Blocker Impact Highlight Rings */}
      {blockedAnims.map((b, i) => {
        const p = Math.min(1, Math.max(0, (nowRef.current - b.startTime) / b.duration));
        const cx = (b.blockerCell.x + 0.5) * CELL_UNIT;
        const cy = (b.blockerCell.y + 0.5) * CELL_UNIT;
        const radius = CELL_UNIT * ((isDense ? 0.55 : 0.28) + p * 0.35);
        const alpha = (1 - p) * 0.9;
        return (
          <circle
            key={`blk-${b.arrowId}-${i}`}
            data-blocker-index={i}
            cx={cx}
            cy={cy}
            r={radius}
            fill="rgba(225, 29, 72, 0.16)"
            stroke="#E11D48"
            strokeWidth={isDense ? 10 : 4}
            opacity={alpha}
            display={p >= 1 ? 'none' : undefined}
          />
        );
      })}

      {/* Particle Sparks */}
      {!reduceMotion && particles.map((pt, idx) => {
        const age = Math.max(0, (nowRef.current - pt.bornAt) / 1000);
        const progress = age / pt.life;
        const px = (pt.x + pt.vx * age) * CELL_UNIT;
        const py = (pt.y + pt.vy * age + 1.2 * age * age) * CELL_UNIT;
        const alpha = 1 - progress * progress;
        const r = (isDense ? pt.size * 2.2 : pt.size) * (1 - progress * 0.5);
        return (
          <circle
            key={`pt-${pt.bornAt}-${idx}`}
            data-particle-index={idx}
            cx={px}
            cy={py}
            r={r}
            fill={pt.color}
            opacity={alpha}
            display={progress >= 1 ? 'none' : undefined}
          />
        );
      })}
    </svg>
  );
});
AnimatedEffectsOverlaySvg.displayName = 'AnimatedEffectsOverlaySvg';

const ArrowBoardComponent: React.FC<ArrowBoardProps> = ({
  width,
  height,
  arrows,
  pillars: _pillars,
  flyingArrows,
  blockedAnims,
  particles,
  hintArrowId,
  stuckArrowIds = [],
  tutorialArrowId = null,
  tutorialTone = 'free',
  boardShakeAt,
  onArrowClick,
  interactive = true,
  maxBoardPx = 640,
  footerLeft,
  arrowColorId = 'classic_ink',
  boardStyleId = 'classic_dots',
  boardThemeId = 'pure_white',
  fpsLimit = 60,
}) => {
  recordReactRender('ArrowBoard');
  const patternId = useId();
  const clipId = useId();

  const arrowColor = getArrowColorCosmetic(arrowColorId);
  const boardStyle = getBoardStyleCosmetic(boardStyleId);
  const boardTheme = getBoardThemeCosmetic(boardThemeId);
  const [reduceMotion, setReduceMotion] = useState(prefersReducedMotion);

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

  // Zoom and pan support for all interactive boards. The buttons remain limited
  // to dense grids, while touch gestures work anywhere on the game board.
  const showZoomBar = width >= 15;
  const allowZoom = interactive;
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const panRef = useRef({ x: 0, y: 0 });
  const panLayerRef = useRef<HTMLDivElement | null>(null);
  const shakeLayerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0, moved: false });
  const zoomPointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{
    distance: number;
    zoom: number;
    currentZoom: number;
    pan: { x: number; y: number };
    center: { x: number; y: number };
  } | null>(null);
  const suppressClickRef = useRef(false);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const gestureRectRef = useRef<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const onArrowClickRef = useRef(onArrowClick);
  onArrowClickRef.current = onArrowClick;
  const stableArrowClick = useCallback((arrow: Arrow) => {
    measureInputToNextFrame('arrow');
    onArrowClickRef.current(arrow);
  }, []);

  useEffect(() => {
    setZoom(1);
    panRef.current = { x: 0, y: 0 };
    setPan({ x: 0, y: 0 });
  }, [width, height]);

  const clampPan = (nx: number, ny: number, z: number) => {
    if (z <= 1) return { x: 0, y: 0 };
    const box = gestureRectRef.current ?? frameRef.current?.getBoundingClientRect();
    const maxOffsetX = box ? (box.width * (z - 1)) / 2 : 240 * (z - 1);
    const maxOffsetY = box ? (box.height * (z - 1)) / 2 : 240 * (z - 1);
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nx)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, ny)),
    };
  };

  const applyZoom = (nextZoom: number) => {
    const clamped = Math.max(1, Math.min(4, Number(nextZoom.toFixed(2))));
    const nextPan = clampPan(panRef.current.x, panRef.current.y, clamped);
    panRef.current = nextPan;
    setZoom(clamped);
    setPan(nextPan);
  };

  const finishPointerGesture = () => {
    const wasPinch = pinchRef.current !== null;
    if (pinchRef.current) {
      const nextZoom = pinchRef.current.currentZoom;
      panRef.current = clampPan(panRef.current.x, panRef.current.y, nextZoom);
      setZoom(nextZoom);
      setPan(panRef.current);
    } else if (dragRef.current.moved) {
      setPan(panRef.current);
    }
    pinchRef.current = null;
    zoomPointersRef.current.clear();
    if (panLayerRef.current) {
      panLayerRef.current.style.transition = reduceMotion ? 'transform 1ms linear' : 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)';
      panLayerRef.current.style.willChange = '';
    }
    if (wasPinch || dragRef.current.moved) {
      suppressClickRef.current = true;
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 250);
    }
    gestureRectRef.current = null;
    dragRef.current.active = false;
    dragRef.current.moved = false;
  };

  // Direct-DOM board shake so 0 React re-renders happen during shake
  useEffect(() => {
    if (!boardShakeAt) return;
    let raf = 0;
    const update = () => {
      const el = shakeLayerRef.current;
      const elapsed = performance.now() - boardShakeAt;
      if (reduceMotion || !el || elapsed > 220) {
        if (el) el.style.transform = '';
        return;
      }
      const decay = 1 - elapsed / 220;
      const envelope = decay * decay;
      const mag = 3.4 * envelope;
      const x = Math.sin(elapsed * 0.055) * mag;
      const y = Math.cos(elapsed * 0.065) * mag * 0.38;
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      raf = requestAnimationFrame(update);
    };
    raf = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(raf);
      if (shakeLayerRef.current) shakeLayerRef.current.style.transform = '';
    };
  }, [boardShakeAt, reduceMotion]);

  const pad = width >= 30 ? 48 : 28;
  const svgW = width * CELL_UNIT + pad * 2;
  const svgH = height * CELL_UNIT + pad * 2;

  const hintArrow = useMemo(
    () => (hintArrowId ? arrows.find((a) => a.id === hintArrowId) ?? null : null),
    [arrows, hintArrowId]
  );

  const stuckSet = useMemo(() => new Set(stuckArrowIds), [stuckArrowIds]);

  const blockedHideIds = useMemo(() => {
    const set = new Set<string>();
    for (const b of blockedAnims) set.add(b.arrowId);
    return set;
  }, [blockedAnims]);

  const tutorialArrow = useMemo(
    () =>
      tutorialArrowId
        ? arrows.find((a) => a.id === tutorialArrowId) ?? null
        : null,
    [arrows, tutorialArrowId]
  );

  const isDense = width >= 15;
  const shaftWidth = CELL_UNIT * 0.22;
  const haloExtra = 10;
  const haloWidth = shaftWidth + haloExtra;
  const hitWidth = CELL_UNIT * (isDense ? 0.95 : 0.86);
  const headTipX = CELL_UNIT * 0.27;
  const headBackX = -CELL_UNIT * 0.19;
  const headHalfW = CELL_UNIT * 0.26;
  const headPath = useMemo(
    () => `M ${headTipX} 0 L ${headBackX} ${-headHalfW} L ${headBackX} ${headHalfW} Z`,
    [headBackX, headHalfW, headTipX]
  );
  const dotRadius = width >= 45 ? 7.2 : width >= 30 ? 6.5 : 6;
  const baseStroke = boardTheme.isDarkBoard
    ? arrowColor.darkBoardStroke
    : arrowColor.stroke;

  return (
    <div className="relative flex flex-col items-center justify-center w-full h-full min-h-0">
      <div
        ref={shakeLayerRef}
        className="flex items-center justify-center w-full min-h-0"
      >
        <div
          ref={frameRef}
        style={{
          width: `min(100%, ${maxBoardPx}px, 57dvh)`,
          aspectRatio: `${width} / ${height}`,
          touchAction: allowZoom ? 'none' : undefined,
        }}
          onWheel={
            allowZoom
              ? (e) => {
                  e.preventDefault();
                  const delta = e.deltaY < 0 ? 0.35 : -0.35;
                  applyZoom(zoom + delta);
                }
              : undefined
          }
        onPointerDown={
          allowZoom
            ? (e) => {
                if (!gestureRectRef.current) {
                  const rect = e.currentTarget.getBoundingClientRect();
                  gestureRectRef.current = {
                    left: rect.left,
                    top: rect.top,
                    width: rect.width,
                    height: rect.height,
                  };
                }
                if (e.pointerType === 'touch') {
                  zoomPointersRef.current.set(e.pointerId, {
                    x: e.clientX,
                    y: e.clientY,
                  });
                  if (zoomPointersRef.current.size === 2) {
                    e.preventDefault();
                    suppressClickRef.current = true;
                    dragRef.current.active = false;
                    const [first, second] = [...zoomPointersRef.current.values()];
                    const rect = gestureRectRef.current;
                    if (!rect) return;
                    pinchRef.current = {
                      distance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
                      zoom,
                      currentZoom: zoom,
                      pan: panRef.current,
                      center: {
                        x: (first.x + second.x) / 2 - (rect.left + rect.width / 2),
                        y: (first.y + second.y) / 2 - (rect.top + rect.height / 2),
                      },
                    };
                    if (panLayerRef.current) {
                      panLayerRef.current.style.transition = 'none';
                      panLayerRef.current.style.willChange = 'transform';
                    }
                    return;
                  }
                  if (zoomPointersRef.current.size > 2) return;
                }
                if (zoom > 1 && (e.pointerType !== 'touch' || zoomPointersRef.current.size === 1)) {
                  dragRef.current = {
                    active: true,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: panRef.current.x,
                    origY: panRef.current.y,
                    moved: false,
                  };
                  if (panLayerRef.current) {
                    panLayerRef.current.style.transition = 'none';
                    panLayerRef.current.style.willChange = 'transform';
                  }
                }
              }
            : undefined
        }
          onPointerMove={
            allowZoom
              ? (e) => {
                if (zoomPointersRef.current.has(e.pointerId)) {
                  zoomPointersRef.current.set(e.pointerId, {
                    x: e.clientX,
                    y: e.clientY,
                  });
                }
                const pinch = pinchRef.current;
                if (pinch && zoomPointersRef.current.size >= 2) {
                  const [first, second] = [...zoomPointersRef.current.values()].slice(0, 2);
                  const distance = Math.max(1, Math.hypot(second.x - first.x, second.y - first.y));
                  const ratio = distance / pinch.distance;
                  const nextZoom = Math.max(1, Math.min(4, pinch.zoom * ratio));
                  pinch.currentZoom = nextZoom;
                  const rect = gestureRectRef.current;
                  if (!rect) return;
                  const centerX = (first.x + second.x) / 2 - (rect.left + rect.width / 2);
                  const centerY = (first.y + second.y) / 2 - (rect.top + rect.height / 2);
                  const rawPan = {
                    x: pinch.pan.x + centerX - pinch.center.x + (1 - nextZoom / pinch.zoom) * (pinch.center.x - pinch.pan.x),
                    y: pinch.pan.y + centerY - pinch.center.y + (1 - nextZoom / pinch.zoom) * (pinch.center.y - pinch.pan.y),
                  };
                  const nextPan = clampPan(rawPan.x, rawPan.y, nextZoom);
                  panRef.current = nextPan;
                  if (panLayerRef.current) {
                    panLayerRef.current.style.transform = `translate3d(${nextPan.x.toFixed(1)}px, ${nextPan.y.toFixed(1)}px, 0) scale(${nextZoom})`;
                  }
                  return;
                }
                  if (!dragRef.current.active) return;
                  const dx = e.clientX - dragRef.current.startX;
                  const dy = e.clientY - dragRef.current.startY;
                  if (Math.hypot(dx, dy) > 6) {
                    dragRef.current.moved = true;
                  }
                  if (dragRef.current.moved) {
                    const next = clampPan(
                      dragRef.current.origX + dx,
                      dragRef.current.origY + dy,
                      zoom
                    );
                    panRef.current = next;
                    if (panLayerRef.current) {
                      panLayerRef.current.style.transform = `translate3d(${next.x.toFixed(1)}px, ${next.y.toFixed(1)}px, 0) scale(${zoom})`;
                    }
                  }
                }
              : undefined
          }
          onPointerUp={finishPointerGesture}
          onPointerCancel={finishPointerGesture}
          onPointerLeave={() => {
            const pinchActive = pinchRef.current !== null;
            if (panLayerRef.current) {
              panLayerRef.current.style.transition = reduceMotion ? 'transform 1ms linear' : 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)';
              if (!pinchActive) panLayerRef.current.style.willChange = '';
            }
            if (dragRef.current.active && dragRef.current.moved) {
              setPan(panRef.current);
            }
            if (!pinchActive) gestureRectRef.current = null;
            dragRef.current.active = false;
          }}
          className={`relative ${boardTheme.frameBgClass} p-1.5 overflow-hidden rounded-2xl ${
            boardTheme.isDarkBoard ? 'border border-slate-800' : ''
          } ${
            allowZoom && zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
        >
          <div
            ref={panLayerRef}
            className="relative w-full h-full origin-center"
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              transition: dragRef.current.active ? 'none' : reduceMotion ? 'transform 1ms linear' : 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <StaticBoardSvg
              width={width}
              height={height}
              pad={pad}
              svgW={svgW}
              svgH={svgH}
              patternId={patternId}
              boardStyleId={boardStyle.id}
              boardFill={boardTheme.boardFill}
              patternStroke={boardTheme.patternStroke}
              separatorStroke={boardTheme.separatorStroke}
              baseStroke={baseStroke}
              dotRadius={dotRadius}
              isDense={isDense}
              shaftWidth={shaftWidth}
              haloWidth={haloWidth}
              hitWidth={hitWidth}
              headPath={headPath}
              arrows={arrows}
              blockedHideIds={blockedHideIds}
              stuckSet={stuckSet}
              hintArrow={hintArrow}
              hintArrowId={hintArrowId}
              tutorialArrow={tutorialArrow}
              tutorialTone={tutorialTone}
              interactive={interactive}
              reduceMotion={reduceMotion}
              suppressClickRef={suppressClickRef}
              onArrowClick={stableArrowClick}
            />

            <AnimatedEffectsOverlaySvg
              width={width}
              height={height}
              pad={pad}
              svgW={svgW}
              svgH={svgH}
              clipId={clipId}
              isDense={isDense}
              shaftWidth={shaftWidth}
              haloWidth={haloWidth}
              headPath={headPath}
              separatorStroke={boardTheme.separatorStroke}
              baseStroke={baseStroke}
              trailColors={arrowColor.trailColors}
              arrows={arrows}
              flyingArrows={flyingArrows}
              blockedAnims={blockedAnims}
              particles={particles}
              reduceMotion={reduceMotion}
              fpsLimit={fpsLimit}
            />
          </div>
        </div>
      </div>

      {/* Bottom control bar placed completely below the arrows area */}
      {(footerLeft || showZoomBar) && (
        <div
          className="flex items-center justify-between gap-3 pt-3 shrink-0"
          style={{ width: `min(100%, ${maxBoardPx}px)` }}
        >
          <div className="flex items-center shrink-0">{footerLeft}</div>

          {showZoomBar && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-slate-200 shadow-xs shrink-0">
              <button
                type="button"
                onClick={() => applyZoom(zoom - 0.5)}
                disabled={!allowZoom || zoom <= 1}
                aria-label="Zoom out"
                title="Zoom out"
                className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                  allowZoom && zoom > 1
                    ? 'text-slate-700 hover:bg-slate-100 cursor-pointer'
                    : 'text-slate-300 cursor-not-allowed'
                }`}
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="font-mono-num text-xs font-semibold text-slate-600 px-1.5 min-w-[42px] text-center whitespace-nowrap">
                {zoom.toFixed(1)}×
              </span>
              <button
                type="button"
                onClick={() => applyZoom(zoom + 0.5)}
                disabled={!allowZoom || zoom >= 4}
                aria-label="Zoom in"
                title="Zoom in"
                className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                  allowZoom && zoom < 4
                    ? 'text-slate-700 hover:bg-slate-100 cursor-pointer'
                    : 'text-slate-300 cursor-not-allowed'
                }`}
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              {zoom > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    panRef.current = { x: 0, y: 0 };
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  disabled={!allowZoom}
                  aria-label="Reset zoom"
                  title="Reset zoom"
                  className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

ArrowBoardComponent.displayName = 'ArrowBoardComponent';

export const ArrowBoard = memo(ArrowBoardComponent);
ArrowBoard.displayName = 'ArrowBoard';
