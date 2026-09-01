import { selectDare } from "./dares";
import { activePositionIds } from "./positionDeck";
import { selectQuestion } from "./questions";
import type { GameLevel } from "./types";

/**
 * LUCKY WHEEL — domain module (outcomes, weighting, eligibility, RNG).
 * No React, no storage: the route/round module owns persistence, this file
 * only computes what the wheel could land on and what it actually lands on.
 * Mirrors the style of board.ts / dares.ts.
 */

export type LuckyOutcomeType =
  | "love_points"
  | "scratch_token"
  | "fire_token"
  | "command_token"
  | "know_me"
  | "dare"
  | "position_card"
  | "scratch_night"
  | "mystery"
  | "spin_again";

export interface LuckyOutcome {
  id: string;
  type: LuckyOutcomeType;
  labelKey: string;
  icon: string;
  weight: number;
  enabled: boolean;
}

/** Fixed sector order — also the order the wheel is drawn in. */
export const LUCKY_OUTCOMES: LuckyOutcome[] = [
  {
    id: "love_points",
    type: "love_points",
    labelKey: "lucky_outcome_love_points",
    icon: "❤️",
    weight: 20,
    enabled: true,
  },
  {
    id: "scratch_token",
    type: "scratch_token",
    labelKey: "lucky_outcome_scratch_token",
    icon: "🎴",
    weight: 12,
    enabled: true,
  },
  {
    id: "fire_token",
    type: "fire_token",
    labelKey: "lucky_outcome_fire_token",
    icon: "🔥",
    weight: 12,
    enabled: true,
  },
  {
    id: "command_token",
    type: "command_token",
    labelKey: "lucky_outcome_command_token",
    icon: "👑",
    weight: 8,
    enabled: true,
  },
  {
    id: "know_me",
    type: "know_me",
    labelKey: "lucky_outcome_know_me",
    icon: "🧠",
    weight: 10,
    enabled: true,
  },
  {
    id: "dare",
    type: "dare",
    labelKey: "lucky_outcome_dare",
    icon: "🔥",
    weight: 10,
    enabled: true,
  },
  {
    id: "position_card",
    type: "position_card",
    labelKey: "lucky_outcome_position_card",
    icon: "🃏",
    weight: 10,
    enabled: true,
  },
  {
    id: "scratch_night",
    type: "scratch_night",
    labelKey: "lucky_outcome_scratch_night",
    icon: "🎴",
    weight: 6,
    enabled: true,
  },
  {
    id: "mystery",
    type: "mystery",
    labelKey: "lucky_outcome_mystery",
    icon: "🎁",
    weight: 8,
    enabled: true,
  },
  {
    id: "spin_again",
    type: "spin_again",
    labelKey: "lucky_outcome_spin_again",
    icon: "🎲",
    weight: 4,
    enabled: true,
  },
];

export const LOVE_POINTS_REWARD = 30;

export function getOutcomeById(id: string): LuckyOutcome | undefined {
  return LUCKY_OUTCOMES.find((o) => o.id === id);
}

/* --------------------------------------------------------------- eligibility */

export interface LuckyEligibilityContext {
  level: GameLevel;
  mutualPreferenceIds: string[];
  scratchTokens: number;
  usedDareIds: string[];
  usedQuestionIds: string[];
  /** Set on the one extra "Spin Again" spin, so it can't chain forever. */
  excludeSpinAgain?: boolean;
}

/**
 * An outcome is only ever offered if it can actually be completed right now
 * — no landing on Scratch Night with zero tokens, no Dare with an empty
 * eligible pool, etc. (#6 / #61.15).
 */
export function isOutcomeEligible(outcome: LuckyOutcome, ctx: LuckyEligibilityContext): boolean {
  if (!outcome.enabled) return false;
  if (outcome.type === "spin_again" && ctx.excludeSpinAgain) return false;
  switch (outcome.type) {
    case "scratch_night":
      return ctx.scratchTokens > 0 && activePositionIds().length > 0;
    case "dare":
      return (
        selectDare({
          level: ctx.level,
          excludedIds: ctx.usedDareIds,
          mutualPreferenceIds: ctx.mutualPreferenceIds,
        }) !== null
      );
    case "know_me":
      return selectQuestion({ level: ctx.level, excludedIds: ctx.usedQuestionIds }) !== null;
    case "position_card":
      return activePositionIds().length > 0;
    default:
      return true;
  }
}

export function eligibleOutcomes(ctx: LuckyEligibilityContext): LuckyOutcome[] {
  return LUCKY_OUTCOMES.filter((o) => isOutcomeEligible(o, ctx));
}

/* ------------------------------------------------------------------- RNG */

/** Crypto-backed float in [0, 1) — same source as board.ts's die rolls. */
function randomFloat(): number {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] ?? 0) / 4294967296;
  }
  return Math.random();
}

export function pickWeightedOutcome(outcomes: LuckyOutcome[]): LuckyOutcome | null {
  if (outcomes.length === 0) return null;
  const total = outcomes.reduce((sum, o) => sum + Math.max(0, o.weight), 0);
  if (total <= 0) return outcomes[0] ?? null;
  let roll = randomFloat() * total;
  for (const o of outcomes) {
    roll -= Math.max(0, o.weight);
    if (roll <= 0) return o;
  }
  return outcomes[outcomes.length - 1] ?? null;
}

/** The single selection entrypoint the route/round module calls before animating. */
export function selectLuckyOutcome(ctx: LuckyEligibilityContext): LuckyOutcome | null {
  return pickWeightedOutcome(eligibleOutcomes(ctx));
}

/* --------------------------------------------------------------- mystery */

export type MysteryRewardKey =
  | "mystery_love_50"
  | "mystery_fire_2"
  | "mystery_scratch_fire"
  | "mystery_command_1"
  | "mystery_love_fire";

export interface MysteryReward {
  key: MysteryRewardKey;
  labelKey: string;
  love_points?: number;
  scratch_tokens?: number;
  fire_tokens?: number;
  command_tokens?: number;
}

export const MYSTERY_POOL: MysteryReward[] = [
  { key: "mystery_love_50", labelKey: "lucky_mystery_love_50", love_points: 50 },
  { key: "mystery_fire_2", labelKey: "lucky_mystery_fire_2", fire_tokens: 2 },
  {
    key: "mystery_scratch_fire",
    labelKey: "lucky_mystery_scratch_fire",
    scratch_tokens: 1,
    fire_tokens: 1,
  },
  { key: "mystery_command_1", labelKey: "lucky_mystery_command_1", command_tokens: 1 },
  {
    key: "mystery_love_fire",
    labelKey: "lucky_mystery_love_fire",
    love_points: 25,
    fire_tokens: 1,
  },
];

/** Resolved exactly once per round and persisted — never rerolled on refresh. */
export function pickMysteryReward(): MysteryReward {
  const idx = Math.min(Math.floor(randomFloat() * MYSTERY_POOL.length), MYSTERY_POOL.length - 1);
  return MYSTERY_POOL[idx]!;
}

export function getMysteryReward(key: MysteryRewardKey): MysteryReward {
  return MYSTERY_POOL.find((m) => m.key === key) ?? MYSTERY_POOL[0]!;
}

/* --------------------------------------------------------------- geometry */

/** Sector angle ranges (degrees, clockwise from 12 o'clock) in wheel-draw order. */
export function wheelSectorAngles(count: number): { start: number; end: number; mid: number }[] {
  const size = 360 / Math.max(1, count);
  return Array.from({ length: count }, (_, i) => ({
    start: i * size,
    end: (i + 1) * size,
    mid: i * size + size / 2,
  }));
}
