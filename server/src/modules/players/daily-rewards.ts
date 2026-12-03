import { DailyReward } from '../../database/models/Economy.js';

const defaults = [10, 15, 25, 35, 50, 75, 120];

/** Fill missing daily login rows without replacing configured or historical amounts. */
export async function seedDailyRewards() {
  await DailyReward.bulkWrite(defaults.map((coins, index) => ({
    updateOne: {
      filter: { day: index + 1 },
      update: { $setOnInsert: { day: index + 1, coins, active: true } },
      upsert: true,
    },
  })), { ordered: false });
}
