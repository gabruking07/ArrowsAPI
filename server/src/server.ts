import { database, databaseReady } from './database/firestore.js';
import { app } from './app.js';
import { env } from './config/env.js';
import { seedCosmetics } from './modules/cosmetics/catalog.js';
import { seedDailyRewards } from './modules/players/daily-rewards.js';
import { startBillingJobWorker } from './modules/billing/jobs.js';
import { startVoidedPurchaseReconciliation } from './modules/billing/play-refunds.js';
import { seedCoinPackages } from './modules/billing/catalog.js';
import { seedAchievementDefinitions } from './modules/achievement-routes.js';
import { startGiveawayLifecycleWorker } from './modules/giveaway-service.js';

if (!await databaseReady()) throw new Error('Arrows Firestore is unavailable or its production namespace has not been initialized.');
await seedCosmetics();
await seedDailyRewards();
await seedCoinPackages();
await seedAchievementDefinitions();
const server = app.listen(env.PORT, '0.0.0.0', () => console.info(`Arrows API listening on ${env.PORT}`));
const stopBillingJobs = startBillingJobWorker();
const stopVoidedReconciliation = startVoidedPurchaseReconciliation();
const stopGiveawayLifecycle = startGiveawayLifecycleWorker();
async function shutdown(signal: string) {
  console.info(`${signal} received; closing Arrows API`);
  await Promise.all([stopBillingJobs(), stopVoidedReconciliation(), stopGiveawayLifecycle()]);
  server.close(async () => { await database.terminate(); process.exit(0); });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
