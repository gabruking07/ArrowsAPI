type MetricSample = { name: string; value: number };

const enabled =
  import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('perf') === '1';

const metricSamples: MetricSample[] = [];
const renderCounts = new Map<string, number>();
const frameDeltas: number[] = [];
let longTaskCount = 0;
let longTaskDurationMs = 0;
let lastFrameAt = 0;
let reportWindowAt = 0;
let frameRequestId: number | null = null;
let targetFrameRate = 60;

function percentile(values: number[], fraction: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * fraction) - 1)];
}

function reportWindow(now: number): void {
  const elapsedMs = now - reportWindowAt;
  if (elapsedMs < 10_000) return;

  const averageFrameMs = frameDeltas.length
    ? frameDeltas.reduce((sum, delta) => sum + delta, 0) / frameDeltas.length
    : 0;
  const targetFrameMs = 1000 / targetFrameRate;
  const droppedFrames = frameDeltas.filter(
    (delta) => delta > targetFrameMs * 1.5
  ).length;
  const metrics = new Map<string, number[]>();
  for (const sample of metricSamples) {
    const values = metrics.get(sample.name) ?? [];
    values.push(sample.value);
    metrics.set(sample.name, values);
  }

  const summary: Record<string, string | number> = {
    windowSeconds: Number((elapsedMs / 1000).toFixed(1)),
    targetFps: targetFrameRate,
    averageFps: averageFrameMs ? Number((1000 / averageFrameMs).toFixed(1)) : 0,
    averageFrameMs: Number(averageFrameMs.toFixed(2)),
    p95FrameMs: Number(percentile(frameDeltas, 0.95).toFixed(2)),
    p99FrameMs: Number(percentile(frameDeltas, 0.99).toFixed(2)),
    framesOver16_67ms: droppedFrames,
    longTasks: longTaskCount,
    longTaskDurationMs: Number(longTaskDurationMs.toFixed(1)),
    ...Object.fromEntries(
      [...renderCounts].map(([name, count]) => [`${name} renders`, count])
    ),
  };

  for (const [name, values] of metrics) {
    summary[`${name} count`] = values.length;
    summary[`${name} avgMs`] = Number(
      (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)
    );
    summary[`${name} p95Ms`] = Number(percentile(values, 0.95).toFixed(2));
  }
  const cacheHits = metrics.get('generation.cacheHit')?.length ?? 0;
  const cacheMisses = metrics.get('generation.cacheMiss')?.length ?? 0;
  const cacheRequests = cacheHits + cacheMisses;
  if (cacheRequests > 0) {
    summary['generation cacheHitRatePct'] = Number(
      ((cacheHits / cacheRequests) * 100).toFixed(1)
    );
  }

  console.info('[Arrows perf] 10-second development sample', summary);
  metricSamples.length = 0;
  renderCounts.clear();
  frameDeltas.length = 0;
  longTaskCount = 0;
  longTaskDurationMs = 0;
  reportWindowAt = now;
}

function onFrame(timestamp: number): void {
  frameRequestId = null;
  if (!enabled || document.visibilityState !== 'visible') return;
  if (lastFrameAt > 0) {
    const delta = timestamp - lastFrameAt;
    // Ignore long gaps caused by a background tab or debugger pause.
    if (delta <= 250) frameDeltas.push(delta);
  }
  lastFrameAt = timestamp;
  if (!reportWindowAt) reportWindowAt = timestamp;
  reportWindow(timestamp);
  frameRequestId = requestAnimationFrame(onFrame);
}

if (enabled) {
  if (typeof PerformanceObserver !== 'undefined') {
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          longTaskCount += 1;
          longTaskDurationMs += entry.duration;
        }
      });
      observer.observe({ type: 'longtask', buffered: true });
    } catch {
      // Long-task entries are not supported by every WebView.
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (frameRequestId !== null) cancelAnimationFrame(frameRequestId);
      frameRequestId = null;
      lastFrameAt = 0;
      reportWindowAt = 0;
      return;
    }
    lastFrameAt = 0;
    frameRequestId ??= requestAnimationFrame(onFrame);
  });
  frameRequestId = requestAnimationFrame(onFrame);
}

export function recordPerformanceMetric(name: string, value: number): void {
  if (!enabled || !Number.isFinite(value)) return;
  metricSamples.push({ name, value });
  if (metricSamples.length > 2_000) metricSamples.splice(0, 500);
}

export function recordReactRender(name: string): void {
  if (!enabled) return;
  renderCounts.set(name, (renderCounts.get(name) ?? 0) + 1);
}

export function setPerformanceFrameTarget(fps: number): void {
  if (!enabled || !Number.isFinite(fps) || fps <= 0) return;
  targetFrameRate = fps;
}

export function measureInputToNextFrame(name: string): void {
  if (!enabled) return;
  const startedAt = performance.now();
  requestAnimationFrame(() => {
    recordPerformanceMetric(`${name}.inputToFrame`, performance.now() - startedAt);
  });
}

export function startPerformanceMeasure(name: string): () => void {
  if (!enabled) return () => undefined;
  const startedAt = performance.now();
  return () => recordPerformanceMetric(name, performance.now() - startedAt);
}
