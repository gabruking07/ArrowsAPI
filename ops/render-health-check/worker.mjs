const healthUrl = 'https://arrows-api.onrender.com/health/live';

export default {
  async scheduled() {
    const response = await fetch(healthUrl, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(75_000),
    });
    await response.body?.cancel();
    if (!response.ok) throw new Error(`Arrows API health check returned HTTP ${response.status}.`);
  },
};
