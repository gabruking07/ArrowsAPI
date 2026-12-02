import {
  cacheCampaignLevel,
  cacheDailyChallengeLevel,
  generateCampaignLevel,
  generateSingleDailyChallenge,
  isCampaignLevelCached,
  isDailyChallengeCached,
} from './puzzleGenerator';
import { recordPerformanceMetric } from './performanceDiagnostics';
import { TOTAL_LEVELS } from './types';
import type { PuzzleLevel } from './types';

type GenerationRequest =
  | { requestId: number; kind: 'campaign'; levelNumber: number }
  | { requestId: number; kind: 'daily'; dateKey: string };

interface GenerationResponse {
  type?: 'ready';
  requestId?: number;
  level?: PuzzleLevel;
  error?: string;
  computeMs?: number;
}

interface WorkerJob {
  key: string;
  request: GenerationRequest;
  promise: Promise<PuzzleLevel | null>;
  resolve: (level: PuzzleLevel | null) => void;
  prewarmOnly: boolean;
  postedAt: number | null;
}

const jobs = new Map<string, WorkerJob>();
const requests = new Map<number, WorkerJob>();
let nextRequestId = 1;
let worker: Worker | null = null;
let workerReady = false;
let workerStartedAt = 0;
let workerReadyPromise: Promise<boolean> | null = null;
let resolveWorkerReady: ((ready: boolean) => void) | null = null;
let workerReadyTimeout: ReturnType<typeof setTimeout> | null = null;

function resolveJob(job: WorkerJob, result: PuzzleLevel | null): void {
  if (jobs.get(job.key) !== job) return;
  jobs.delete(job.key);
  requests.delete(job.request.requestId);
  job.resolve(result);
}

function cacheGeneratedLevel(level: PuzzleLevel): void {
  if (level.isDaily) cacheDailyChallengeLevel(level);
  else cacheCampaignLevel(level);
}

function shutDownWorkerIfIdle(): void {
  if (jobs.size > 0 || !worker) return;
  worker.terminate();
  worker = null;
  workerReady = false;
  if (workerReadyTimeout !== null) clearTimeout(workerReadyTimeout);
  workerReadyTimeout = null;
  resolveWorkerReady?.(false);
  resolveWorkerReady = null;
  workerReadyPromise = null;
}

function failWorker(): void {
  const failedWorker = worker;
  worker = null;
  workerReady = false;
  const finishReady = resolveWorkerReady;
  resolveWorkerReady = null;
  workerReadyPromise = null;
  if (workerReadyTimeout !== null) clearTimeout(workerReadyTimeout);
  workerReadyTimeout = null;
  failedWorker?.terminate();
  finishReady?.(false);
  for (const job of jobs.values()) job.resolve(null);
  jobs.clear();
  requests.clear();
}

function ensureWorker(): Promise<boolean> {
  if (worker && workerReady) return Promise.resolve(true);
  if (workerReadyPromise) return workerReadyPromise;
  if (typeof Worker === 'undefined') {
    recordPerformanceMetric('worker.unavailable', 1);
    return Promise.resolve(false);
  }

  try {
    workerStartedAt = performance.now();
    worker = new Worker(new URL('./puzzleGenerator.worker.ts', import.meta.url), {
      type: 'module',
      name: 'arrows-level-generator',
    });
  } catch {
    worker = null;
    recordPerformanceMetric('worker.creationFailure', 1);
    return Promise.resolve(false);
  }

  workerReadyPromise = new Promise<boolean>((resolve) => {
    resolveWorkerReady = resolve;
  });
  worker.addEventListener('message', (event: MessageEvent<GenerationResponse>) => {
    const response = event.data;
    if (response.type === 'ready') {
      if (!worker || workerReady) return;
      workerReady = true;
      if (workerReadyTimeout !== null) clearTimeout(workerReadyTimeout);
      workerReadyTimeout = null;
      recordPerformanceMetric('worker.initialization', performance.now() - workerStartedAt);
      resolveWorkerReady?.(true);
      resolveWorkerReady = null;
      return;
    }
    if (typeof response.requestId !== 'number') return;
    const job = requests.get(response.requestId);
    if (!job || jobs.get(job.key) !== job) return;

    const receivedAt = performance.now();
    const roundTripMs = job.postedAt === null ? 0 : receivedAt - job.postedAt;
    recordPerformanceMetric('worker.roundTrip', roundTripMs);
    if (typeof response.computeMs === 'number') {
      recordPerformanceMetric('worker.execution', response.computeMs);
      recordPerformanceMetric(
        'worker.responseOverheadEstimate',
        Math.max(0, roundTripMs - response.computeMs)
      );
    }
    const level = response.error ? null : response.level ?? null;
    if (response.error) recordPerformanceMetric('worker.generationFailure', 1);
    if (level) cacheGeneratedLevel(level);
    resolveJob(job, level);
  });
  worker.addEventListener('error', failWorker, { once: true });
  worker.addEventListener('messageerror', failWorker, { once: true });
  workerReadyTimeout = setTimeout(() => {
    if (workerReady) return;
    recordPerformanceMetric('worker.readyTimeout', 1);
    failWorker();
  }, 5_000);
  return workerReadyPromise;
}

function postWhenReady(job: WorkerJob): void {
  void ensureWorker().then((ready) => {
    if (!ready || jobs.get(job.key) !== job || !worker) {
      resolveJob(job, null);
      return;
    }
    requests.set(job.request.requestId, job);
    try {
      const startedAt = performance.now();
      worker.postMessage(job.request);
      job.postedAt = performance.now();
      recordPerformanceMetric('worker.requestPost', job.postedAt - startedAt);
    } catch {
      resolveJob(job, null);
      shutDownWorkerIfIdle();
    }
  });
}

function requestGeneration(
  key: string,
  request: GenerationRequest,
  prewarmOnly: boolean
): Promise<PuzzleLevel | null> {
  const existing = jobs.get(key);
  if (existing) {
    if (!prewarmOnly) existing.prewarmOnly = false;
    return existing.promise;
  }

  let resolveJobPromise!: (level: PuzzleLevel | null) => void;
  const promise = new Promise<PuzzleLevel | null>((resolve) => {
    resolveJobPromise = resolve;
  });
  const job: WorkerJob = {
    key,
    request,
    promise,
    resolve: resolveJobPromise,
    prewarmOnly,
    postedAt: null,
  };
  jobs.set(key, job);
  postWhenReady(job);
  return promise;
}

function requestCampaignLevel(levelNumber: number, prewarmOnly = false) {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelNumber)));
  if (isCampaignLevelCached(clamped)) {
    recordPerformanceMetric('generation.cacheHit', 1);
    return Promise.resolve(generateCampaignLevel(clamped));
  }
  recordPerformanceMetric('generation.cacheMiss', 1);
  return requestGeneration(
    `campaign:${clamped}`,
    { requestId: nextRequestId++, kind: 'campaign', levelNumber: clamped },
    prewarmOnly
  );
}

export async function generateCampaignLevelInBackground(
  levelNumber: number
): Promise<PuzzleLevel> {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelNumber)));
  const generated = await requestCampaignLevel(clamped);
  if (generated) return generated;
  const fallbackStartedAt = performance.now();
  const fallbackLevel = generateCampaignLevel(clamped);
  recordPerformanceMetric(
    'generation.syncFallback',
    performance.now() - fallbackStartedAt
  );
  return fallbackLevel;
}

export function prewarmCampaignLevelInBackground(levelNumber: number): void {
  if (
    typeof document !== 'undefined' &&
    document.visibilityState !== 'visible'
  ) {
    return;
  }
  recordPerformanceMetric('generation.prewarmRequest', 1);
  void requestCampaignLevel(levelNumber, true)
    .then((level) => {
      if (level) recordPerformanceMetric('generation.prewarmCompleted', 1);
    })
    .catch(() => null);
}

export async function generateDailyChallengeInBackground(
  dateKey: string
): Promise<PuzzleLevel> {
  if (isDailyChallengeCached(dateKey)) {
    recordPerformanceMetric('generation.cacheHit', 1);
    return generateSingleDailyChallenge(dateKey);
  }
  recordPerformanceMetric('generation.cacheMiss', 1);
  const generated = await requestGeneration(
    `daily:${dateKey}`,
    { requestId: nextRequestId++, kind: 'daily', dateKey },
    false
  );
  if (generated) return generated;
  const fallbackStartedAt = performance.now();
  const fallbackLevel = generateSingleDailyChallenge(dateKey);
  recordPerformanceMetric(
    'generation.syncFallback',
    performance.now() - fallbackStartedAt
  );
  return fallbackLevel;
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') return;
    for (const [key, job] of jobs) {
      if (!job.prewarmOnly) continue;
      recordPerformanceMetric('generation.prewarmCanceled', 1);
      resolveJob(job, null);
    }
    shutDownWorkerIfIdle();
  });
}
