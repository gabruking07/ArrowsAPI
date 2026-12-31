import { checkArrowStatus } from '../../../../client/src/game/puzzleGenerator.js';
import type { PuzzleLevel } from '../../../../client/src/game/types.js';

export function verifyExitSequence(level: PuzzleLevel, exitOrder: string[]): boolean {
  if (!Array.isArray(exitOrder) || exitOrder.length !== level.arrows.length || exitOrder.length === 0) return false;
  if (new Set(exitOrder).size !== exitOrder.length) return false;
  let remaining = [...level.arrows];
  for (const arrowId of exitOrder) {
    const arrow = remaining.find((candidate) => candidate.id === arrowId);
    if (!arrow || !checkArrowStatus(arrow, remaining, level.pillars, level.width, level.height).free) return false;
    remaining = remaining.filter((candidate) => candidate.id !== arrowId);
  }
  return remaining.length === 0;
}
