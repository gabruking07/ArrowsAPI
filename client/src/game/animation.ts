/** Smooth, frame-rate-independent progress curve for short gameplay motion. */
export function easeInOutCubic(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}

/** Signed travel, in cells, for a compact damped arrow recoil. */
export function getRecoilDistance(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  if (p === 0 || p === 1) return 0;
  return -0.48 * Math.sin(p * Math.PI * 3) * Math.exp(-4 * p);
}
