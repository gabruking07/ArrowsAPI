import { CoinPackage } from '../../database/models/Economy.js';
import { COIN_PRODUCTS } from './google-play.js';

export async function seedCoinPackages() {
  for (const [productId, coins] of Object.entries(COIN_PRODUCTS)) {
    await CoinPackage.updateOne({ productId }, { $setOnInsert: { productId, coins, bonusCoins: 0, description: '', version: 1, enabled: true, displayOrder: coins } }, { upsert: true });
  }
}
