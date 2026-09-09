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

const LOCAL_GAME_PROMPTS: Record<LocalSharedGameId, { ar: string; en: string }> = {
  secret_sequence: { ar: "رتّبوا خطتكم السرية حوالين", en: "Build your secret plan around" },
  midnight_draft: { ar: "اختار كارت وخبّي قرارك عن", en: "Pick a card and hide your choice about" },
  intimacy_sync: { ar: "اختاروا في السر وشوفوا هتتفقوا في", en: "Choose privately and see if you match on" },
  secret_auction: { ar: "زايدوا بنقطكم على", en: "Bid your points on" },
  the_deal: { ar: "اتفقوا أو بدّلوا اختيار يخص", en: "Deal or swap a choice about" },
  chain_reaction: { ar: "كمّلوا سلسلة اختيارات عن", en: "Continue a chain of choices about" },
  midnight_memory: { ar: "اختبروا ذاكرتكم في كروت", en: "Test your memory with cards about" },
  double_or_nothing: { ar: "خاطروا بالمكافأة المرتبطة بـ", en: "Risk the reward connected to" },
  crossroads: { ar: "اختاروا طريقكم في", en: "Choose your path through" },
  the_vault: { ar: "حلّوا شفرة الخزنة اللي موضوعها", en: "Solve the vault clue about" },
  midnight_heist: { ar: "نفّذوا مهمة سرية هدفها", en: "Complete a secret mission focused on" },
};

const LOCAL_GAME_TOPICS = [
  ["أحلى ذكرى بينكم", "your favorite shared memory"], ["خروجة نفسكم تعملوها", "a date you want to try"],
  ["مفاجأة صغيرة", "a small surprise"], ["أغنية بتحبوها", "a song you both love"],
  ["أكلة مفضلة", "a favorite meal"], ["رحلة جاية", "your next trip"],
  ["عادة بتضحككم", "a habit that makes you laugh"], ["هدية بسيطة", "a simple gift"],
  ["وقت هادي سوا", "quiet time together"], ["حلم مشترك", "a shared dream"],
  ["كلمة حلوة", "a sweet phrase"], ["موعد في البيت", "an at-home date"],
  ["مغامرة جديدة", "a new adventure"], ["حاجة بتطمنكم", "something reassuring"],
  ["طريقة الاحتفال", "how you celebrate"], ["صورة قديمة", "an old photo"],
  ["سر خفيف", "a playful secret"], ["تحدي مضحك", "a funny challenge"],
  ["مكافأة سريعة", "a quick reward"], ["قرار للّيلة", "a choice for tonight"],
] as const;

const LOCAL_GAME_VARIANTS = [
  ["دلوقتي", "right now"], ["قبل اللفة الجاية", "before the next turn"],
  ["باختيار الزوج", "chosen by the husband"], ["باختيار الزوجة", "chosen by the wife"],
  ["من غير كلام", "without talking"], ["بعد عد تنازلي", "after a countdown"],
  ["مع أغنية", "with a song"], ["في دقيقة واحدة", "in one minute"],
  ["بإجابة سريعة", "with a quick answer"], ["وبعدين بدّلوا الأدوار", "then swap roles"],
  ["مع حق التغيير", "with a change option"], ["من غير خصم نقط", "with no point penalty"],
  ["بشكل مفاجئ", "as a surprise"], ["مرة لكل واحد", "once per partner"],
  ["وبموافقة الطرفين", "with both partners agreeing"],
] as const;

/** 300 distinct prompts for every local two-player game. */
export function buildLocalSharedGameOptions(gameId: LocalSharedGameId): LocalSharedItem[] {
  const lead = LOCAL_GAME_PROMPTS[gameId];
  return Array.from({ length: 300 }, (_, index) => {
    const topic = LOCAL_GAME_TOPICS[index % LOCAL_GAME_TOPICS.length]!;
    const variant = LOCAL_GAME_VARIANTS[Math.floor(index / LOCAL_GAME_TOPICS.length) % LOCAL_GAME_VARIANTS.length]!;
    return {
      key: `game:${gameId}:${String(index + 1).padStart(3, "0")}`,
      id: `${gameId}_${String(index + 1).padStart(3, "0")}`,
      kind: gameId === "midnight_memory" || gameId === "double_or_nothing" ? "position" : "know_me",
      textAr: `${lead.ar} ${topic[0]} ${variant[0]}.`,
      textEn: `${lead.en} ${topic[1]} ${variant[1]}.`,
      value: 10 + (index % 4) * 5,
      options: [topic[0], variant[0]],
    };
  });
}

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
export function buildLocalSharedGamePool(state: AppState, gameId?: LocalSharedGameId): LocalSharedItem[] {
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

  return gameId ? [...buildLocalSharedGameOptions(gameId), ...items] : items;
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
