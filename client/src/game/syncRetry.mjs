const MIN_RETRY_MS = 1_000;
const MAX_RETRY_MS = 300_000;

export function jitteredRetryDelay(baseDelay, random = Math.random) {
  const boundedBase = Math.min(MAX_RETRY_MS, Math.max(MIN_RETRY_MS, Math.floor(Number(baseDelay) || MIN_RETRY_MS)));
  const sample = Math.min(1, Math.max(0, Number(random()) || 0));
  return Math.min(MAX_RETRY_MS, Math.max(MIN_RETRY_MS, Math.round(boundedBase * (0.75 + sample * 0.5))));
}
