import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { CoinPackage, DailyReward } from '../database/models/Economy.js';
import { DEFAULT_COSMETICS, seedCosmetics } from '../modules/cosmetics/catalog.js';
const packages = [1000, 3000, 7000, 15000, 40000, 100000, 250000].map((coins) => ({ productId: `coins_${coins}`, coins, enabled: true, displayOrder: coins }));
const dailyCoins = [10, 15, 25, 35, 50, 75, 120];

await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
try {
  await seedCosmetics();
  for (const item of packages) await CoinPackage.updateOne({ productId: item.productId }, { $setOnInsert: item }, { upsert: true });
  for (const [index, coins] of dailyCoins.entries()) await DailyReward.updateOne({ day: index + 1 }, { $setOnInsert: { day: index + 1, coins, active: true } }, { upsert: true });
  console.info(`Arrows catalog initialized: ${DEFAULT_COSMETICS.length} cosmetics, ${packages.length} coin packages, ${dailyCoins.length} daily reward tiers.`);
} finally {
  await mongoose.disconnect();
}
