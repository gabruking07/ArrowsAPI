import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { getDocumentedRouteKeys } from './openapi.js';

const sourceRoot = dirname(fileURLToPath(import.meta.url));
const mounts: Record<string, string> = {
  app: '', playerRouter: '/api/v1/player', playGamesRouter: '/api/v1/player/auth/play-games', economyRouter: '/api/v1', cosmeticRouter: '/api/v1/shop', redeemRouter: '/api/v1',
  billingRouter: '/api/v1', googlePlayRtdnRouter: '/api/v1', configRouter: '/api/v1', gameplayRouter: '/api/v1',
  admobSsvRouter: '/api/v1/ad-rewards', achievementRouter: '/api/v1', analyticsRouter: '/api/v1', giveawayRouter: '/api/v1',
  adminRouter: '/api/v1/admin', adminEconomyRouter: '/api/v1/admin', adminCosmeticRouter: '/api/v1/admin',
  adminRedeemRouter: '/api/v1/admin', adminConfigRouter: '/api/v1/admin', billingSettingsAdminRouter: '/api/v1/admin',
  adminAchievementRouter: '/api/v1/admin', adminAnalyticsRouter: '/api/v1/admin', adminGiveawayRouter: '/api/v1/admin',
};

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(path) : entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts') ? [path] : [];
  });
}
function normalized(path: string) { return path.replace(/:([A-Za-z0-9_]+)/g, '{$1}'); }
function joinRoute(base: string, route: string) { return `${base.replace(/\/$/, '')}/${route.replace(/^\//, '')}` || '/'; }

test('registered HTTP route methods and paths are present in OpenAPI', () => {
  const actual = new Set<string>();
  const unknownRouters = new Set<string>();
  const routePattern = /(\w+)\.(get|post|patch|delete|put)\(\s*(['"])([^'"]+)\3/g;
  for (const file of sourceFiles(sourceRoot)) {
    const source = readFileSync(file, 'utf8');
    const declaredRouters = new Set([...source.matchAll(/\bconst\s+(\w+)\s*=\s*(?:Router|express)\s*\(/g)].map((match) => match[1]));
    for (const match of source.matchAll(routePattern)) {
      const router = match[1]!;
      if (!declaredRouters.has(router)) continue;
      const base = mounts[router];
      if (base === undefined) { unknownRouters.add(`${router} in ${resolve(file)}`); continue; }
      actual.add(`${match[2]!.toUpperCase()} ${normalized(router === 'app' ? match[4]! : joinRoute(base, match[4]!))}`);
    }
  }
  const documented = getDocumentedRouteKeys();
  assert.deepEqual([...unknownRouters], [], 'add a mount mapping for a new router');
  assert.deepEqual([...actual].filter((route) => !documented.has(route)).sort(), [], 'registered routes missing from OpenAPI');
  assert.deepEqual([...documented].filter((route) => !actual.has(route)).sort(), [], 'OpenAPI routes not registered by Express');
});
