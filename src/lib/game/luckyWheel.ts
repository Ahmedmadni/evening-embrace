import { selectDare } from "./dares";
import { activePositionIds } from "./positionDeck";
import { selectQuestion } from "./questions";
import { pickUniform, pickWeighted } from "./weightedChoice";
import type { GameLevel } from "./types";

/**
 * Lucky is the product's surprise selector. The outcome list stays domain-
 * specific, while randomness/weighting now comes from the reusable
 * weightedChoice helper so the same mechanism can power future rewards.
 */
export type LuckyOutcomeType =
  | "love_points"
  | "scratch_token"
  | "fire_token"
  | "command_token" // legacy persisted rounds only; never selected for new spins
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

/** Fixed sector order for new spins. Command Tokens are no longer in the wheel. */
export const LUCKY_OUTCOMES: LuckyOutcome[] = [
  {
    id: "love_points",
    type: "love_points",
    labelKey: "lucky_outcome_love_points",
    icon: "Heart",
    weight: 20,
    enabled: true,
  },
  {
    id: "scratch_token",
    type: "scratch_token",
    labelKey: "lucky_outcome_scratch_token",
    icon: "Layers3",
    weight: 12,
    enabled: true,
  },
  {
    id: "fire_token",
    type: "fire_token",
    labelKey: "lucky_outcome_fire_token",
    icon: "Flame",
    weight: 12,
    enabled: true,
  },
  {
    id: "love_points_bonus",
    type: "love_points",
    labelKey: "lucky_outcome_love_points",
    icon: "Heart",
    weight: 8,
    enabled: true,
  },
  {
    id: "know_me",
    type: "know_me",
    labelKey: "lucky_outcome_know_me",
    icon: "Brain",
    weight: 10,
    enabled: true,
  },
  {
    id: "dare",
    type: "dare",
    labelKey: "lucky_outcome_dare",
    icon: "Flame",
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
    icon: "Layers3",
    weight: 6,
    enabled: true,
  },
  {
    id: "mystery",
    type: "mystery",
    labelKey: "lucky_outcome_mystery",
    icon: "Gift",
    weight: 8,
    enabled: true,
  },
  {
    id: "spin_again",
    type: "spin_again",
    labelKey: "lucky_outcome_spin_again",
    icon: "Dices",
    weight: 4,
    enabled: true,
  },
];

const LEGACY_COMMAND_OUTCOME: LuckyOutcome = {
  id: "command_token",
  type: "command_token",
  labelKey: "lucky_outcome_fire_token",
  icon: "Flame",
  weight: 0,
  enabled: false,
};

export const LOVE_POINTS_REWARD = 30;

export function getOutcomeById(id: string): LuckyOutcome | undefined {
  return LUCKY_OUTCOMES.find((outcome) => outcome.id === id) ??
    (id === LEGACY_COMMAND_OUTCOME.id ? LEGACY_COMMAND_OUTCOME : undefined);
}

export interface LuckyEligibilityContext {
  level: GameLevel;
  mutualPreferenceIds: string[];
  scratchTokens: number;
  usedDareIds: string[];
  usedQuestionIds: string[];
  excludeSpinAgain?: boolean;
}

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
  return LUCKY_OUTCOMES.filter((outcome) => isOutcomeEligible(outcome, ctx));
}

export function pickWeightedOutcome(outcomes: LuckyOutcome[]): LuckyOutcome | null {
  return pickWeighted(outcomes);
}

export function selectLuckyOutcome(ctx: LuckyEligibilityContext): LuckyOutcome | null {
  return pickWeightedOutcome(eligibleOutcomes(ctx));
}

export type MysteryRewardKey =
  | "mystery_love_50"
  | "mystery_fire_2"
  | "mystery_scratch_fire"
  | "mystery_command_1" // legacy persisted mystery only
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
  {
    key: "mystery_love_fire",
    labelKey: "lucky_mystery_love_fire",
    love_points: 25,
    fire_tokens: 1,
  },
];

const LEGACY_COMMAND_MYSTERY: MysteryReward = {
  key: "mystery_command_1",
  labelKey: "lucky_mystery_fire_2",
  fire_tokens: 1,
};

export function pickMysteryReward(): MysteryReward {
  return pickUniform(MYSTERY_POOL) ?? MYSTERY_POOL[0]!;
}

export function getMysteryReward(key: MysteryRewardKey): MysteryReward {
  return MYSTERY_POOL.find((reward) => reward.key === key) ??
    (key === "mystery_command_1" ? LEGACY_COMMAND_MYSTERY : MYSTERY_POOL[0]!);
}

export function wheelSectorAngles(count: number): { start: number; end: number; mid: number }[] {
  const size = 360 / Math.max(1, count);
  return Array.from({ length: count }, (_, index) => ({
    start: index * size,
    end: (index + 1) * size,
    mid: index * size + size / 2,
  }));
}
