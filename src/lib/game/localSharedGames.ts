import { loadCommandDeckState } from "./commandDeck";
import { DARES, DARE_CATEGORY_PREFERENCE_MAP } from "./dares";
import { activePositionIds } from "./positionDeck";
import type { AppState, GameLevel } from "./types";

export type LocalSharedGameId = "secret_sequence" | "midnight_draft" | "intimacy_sync" | "secret_auction" | "the_deal" | "chain_reaction" | "midnight_memory" | "double_or_nothing" | "crossroads" | "the_vault" | "midnight_heist";
export type LocalSharedItemKind = "position" | "dare" | "command" | "private_card" | "know_me" | "dice";

export interface LocalSharedItem {
  key: string;
  id: string;
  kind: LocalSharedItemKind;
  textAr: string;
  textEn: string;
  imageUrl?: string;
  value: number;
  options?: string[];
}

export const LOCAL_SHARED_CONSENT = {
  executionConsent: false,
  passPenalty: 0,
  outcomes: ["accept", "change", "soft_pass"] as const,
};

const LEVEL_MAX: Record<GameLevel, number> = { romantic: 1, hot: 2, after_hours: 3 };
const COMMAND_LEVEL: Record<string, number> = { romantic: 1, bold: 2, very_bold: 3 };

function randomInt(max: number): number {
  if (max <= 0) return 0;
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    return (buffer[0] ?? 0) % max;
  }
  return Math.floor(Math.random() * max);
}

export function shuffleLocalSharedItems<T>(items: T[]): T[] {
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1);
    [copy[index], copy[swapIndex]] = [copy[swapIndex] as T, copy[index] as T];
  }
  return copy;
}

/**
 * Builds a local-only pool from the current night's mutual result. It never
 * reads either player's private answers and never broadens the agreed level.
 */
export function buildLocalSharedGamePool(state: AppState): LocalSharedItem[] {
  const session = state.session;
  const level = session?.game_level;
  if (!session || !level) return [];

  const mutual = new Set(session.mutual_preference_ids);
  const maxIntensity = LEVEL_MAX[level];
  const items: LocalSharedItem[] = [];

  if (mutual.has("private_rewards")) {
    for (const id of activePositionIds()) {
      items.push({
        key: `position:${id}`,
        id: String(id),
        kind: "position",
        textAr: `وضعية رقم ${id}`,
        textEn: `Position ${id}`,
        imageUrl: `/assets/positions/${id}.webp`,
        value: 20,
      });
    }
  }

  for (const dare of DARES) {
    const mutuallyEligible = DARE_CATEGORY_PREFERENCE_MAP[dare.category].some((id) => mutual.has(id));
    if (!dare.enabled || dare.intensity > maxIntensity || !mutuallyEligible) continue;
    items.push({
      key: `dare:${dare.id}`,
      id: dare.id,
      kind: "dare",
      textAr: dare.textAr,
      textEn: dare.textEn,
      value: dare.intensity * 10,
    });
  }

  if (mutual.has("winner_command") || mutual.has("private_deck")) {
    for (const command of loadCommandDeckState().cards) {
      if (!command.active || (COMMAND_LEVEL[command.intensity] ?? 99) > maxIntensity) continue;
      items.push({
        key: `command:${command.id}`,
        id: command.id,
        kind: "command",
        textAr: command.text,
        textEn: command.text,
        value: (COMMAND_LEVEL[command.intensity] ?? 2) * 10,
      });
    }
  }

  for (const card of state.deck) {
    if (
      !card.active ||
      card.player1_status !== "approved" ||
      card.player2_status !== "approved" ||
      LEVEL_MAX[card.intensity] > maxIntensity
    ) continue;
    items.push({
      key: `private:${card.id}`,
      id: card.id,
      kind: "private_card",
      textAr: card.short_description ? `${card.title} — ${card.short_description}` : card.title,
      textEn: card.short_description ? `${card.title} — ${card.short_description}` : card.title,
      value: LEVEL_MAX[card.intensity] * 10,
    });
  }

  return items;
}

export function pickLocalPair(
  pool: LocalSharedItem[],
  excludedKeys: string[] = [],
): [LocalSharedItem, LocalSharedItem] | null {
  const excluded = new Set(excludedKeys);
  const fresh = pool.filter((item) => !excluded.has(item.key));
  const candidates = fresh.length >= 2 ? fresh : pool;
  const [first, second] = shuffleLocalSharedItems(candidates);
  return first && second ? [first, second] : null;
}
