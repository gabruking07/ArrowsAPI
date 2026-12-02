import { Cosmetic } from '../../database/models/Content.js';

export const DEFAULT_COSMETICS = [
  ['classic_ink', 'Classic Ink', 'arrow_color', 0], ['indigo_neon', 'Indigo Neon', 'arrow_color', 10_000],
  ['emerald_jade', 'Emerald Jade', 'arrow_color', 18_000], ['crimson_ember', 'Crimson Ember', 'arrow_color', 30_000],
  ['sunset_coral', 'Sunset Coral', 'arrow_color', 50_000], ['royal_gold', 'Royal Gold', 'arrow_color', 100_000],
  ['classic_dots', 'Classic Dots', 'board_style', 0], ['studio_cross', 'Studio Cross', 'board_style', 15_000],
  ['clean_minimal', 'Clean Minimal', 'board_style', 30_000], ['blueprint_grid', 'Blueprint Grid', 'board_style', 45_000],
  ['pure_white', 'Pure White', 'board_theme', 0], ['warm_paper', 'Warm Paper', 'board_theme', 10_000],
  ['mint_mist', 'Mint Mist', 'board_theme', 20_000], ['lavender_dusk', 'Lavender Dusk', 'board_theme', 40_000],
  ['midnight_slate', 'Midnight Slate', 'board_theme', 80_000],
] as const;

export async function seedCosmetics() {
  for (const [order, [cosmeticId, name, category, coinPrice]] of DEFAULT_COSMETICS.entries()) {
    await Cosmetic.updateOne(
      { cosmeticId },
      { $setOnInsert: { cosmeticId, name, category, coinPrice, available: true, displayOrder: order } },
      { upsert: true },
    );
  }
}
