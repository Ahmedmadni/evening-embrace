/**
 * POSITION CARDS — optional metadata hook.
 *
 * Today every valid image discovered by the manifest generator is enabled;
 * the owner never has to register a card by hand. This file only exists so
 * a future settings screen (intensity filters, tags, categories, difficulty)
 * has somewhere to plug in without touching the deck/round domains.
 *
 * Future shape (not implemented yet):
 *   interface PositionCardMetadata {
 *     id: number;
 *     intensity?: 1 | 2 | 3;
 *     tags?: string[];
 *     category?: string;
 *     enabled?: boolean; // defaults to true when absent
 *   }
 *   type PositionMetadataMap = Record<number, PositionCardMetadata>;
 */

/**
 * Temporarily disable a specific card (e.g. a broken or mis-cropped image)
 * without deleting the file — the generator still discovers it, but the
 * deck skips it. Empty by default.
 */
export const DISABLED_POSITION_IDS = new Set<number>([]);

export function isPositionIdEnabled(id: number): boolean {
  return !DISABLED_POSITION_IDS.has(id);
}
