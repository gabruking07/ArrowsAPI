import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { CoinPackage, DailyReward } from '../database/models/Economy.js';
import { Cosmetic } from '../database/models/Content.js';

const cosmetics = [
  ['classic_ink', 'Classic Ink', 'arrow_color', 0], ['indigo_neon', 'Indigo Neon', 'arrow_color', 10_000],
  ['emerald_jade', 'Emerald Jade', 'arrow_color', 18_000], ['crimson_ember', 'Crimson Ember', 'arrow_color', 30_000],
  ['sunset_coral', 'Sunset Coral', 'arrow_color', 50_000], ['royal_gold', 'Royal Gold', 'arrow_color', 100_000],
  ['classic_dots', 'Classic Dots', 'board_style', 0], ['studio_cross', 'Studio Cross', 'board_style', 15_000],
  ['clean_minimal', 'Clean Minimal', 'board_style', 30_000], ['blueprint_grid', 'Blueprint Grid', 'board_style', 45_000],
  ['pure_white', 'Pure White', 'board_theme', 0], ['warm_paper', 'Warm Paper', 'board_theme', 10_000],
  ['mint_mist', 'Mint Mist', 'board_theme', 20_000], ['lavender_dusk', 'Lavender Dusk', 'board_theme', 40_000],
  ['midnight_slate', 'Midnight Slate', 'board_theme', 80_000],
] as const;
const packages = [1000, 3000, 7000, 15000, 40000, 100000, 250000].map((coins) => ({ productId: `coins_${coins}`, coins, enabled: true, displayOrder: coins }));
const dailyCoins = [10, 15, 25, 35, 50, 75, 120];

await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
try {
  for (const [order, [cosmeticId, name, category, coinPrice]] of cosmetics.entries()) {
    await Cosmetic.updateOne({ cosmeticId }, { $setOnInsert: { cosmeticId, name, category, coinPrice, available: true, displayOrder: order } }, { upsert: true });
  }
  for (const item of packages) await CoinPackage.updateOne({ productId: item.productId }, { $setOnInsert: item }, { upsert: true });
  for (const [index, coins] of dailyCoins.entries()) await DailyReward.updateOne({ day: index + 1 }, { $setOnInsert: { day: index + 1, coins, active: true } }, { upsert: true });
  console.info(`Arrows catalog initialized: ${cosmetics.length} cosmetics, ${packages.length} coin packages, ${dailyCoins.length} daily reward tiers.`);
} finally {
  await mongoose.disconnect();
}
