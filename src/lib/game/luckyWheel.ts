import { pickUniform, pickWeighted } from "./weightedChoice";
import type { GameLevel } from "./types";

export type LuckyActionIntensity = 1 | 2 | 3;

export interface LuckyAction {
  id: string;
  label: string;
  detail: string;
  icon: string;
  points: number;
  intensity: LuckyActionIntensity;
  preferenceIds: string[];
  weight: number;
}

/**
 * Clear, action-first wheel sectors. Visuals stay abstract; the wording is
 * direct so neither partner has to guess what a sector means.
 */
export const LUCKY_ACTIONS: LuckyAction[] = [
  {
    id: "kiss_10",
    label: "قبلة\n10 ثوانٍ",
    detail: "تبادلا قبلة بطيئة لمدة 10 ثوانٍ.",
    icon: "Heart",
    points: 10,
    intensity: 1,
    preferenceIds: ["light_dares", "bold_dares"],
    weight: 14,
  },
  {
    id: "embrace_30",
    label: "حضن\n30 ثانية",
    detail: "احتضنا بعضكما لمدة 30 ثانية من غير كلام.",
    icon: "HeartHandshake",
    points: 10,
    intensity: 1,
    preferenceIds: ["light_dares", "bold_dares"],
    weight: 12,
  },
  {
    id: "shoulder_massage",
    label: "تدليك\nالكتفين",
    detail: "دلّك كتفي شريكك ببطء لمدة دقيقة.",
    icon: "HandHeart",
    points: 15,
    intensity: 1,
    preferenceIds: ["light_dares", "bold_dares"],
    weight: 12,
  },
  {
    id: "neck_kisses",
    label: "قبلات\nالرقبة",
    detail: "امنح شريكك قبلات بطيئة على الرقبة لمدة 20 ثانية.",
    icon: "Flame",
    points: 20,
    intensity: 2,
    preferenceIds: ["bold_dares", "private_rewards"],
    weight: 11,
  },
  {
    id: "thigh_massage",
    label: "تدليك\nالفخذين",
    detail: "دلّك فخذي شريكك برفق لمدة دقيقة.",
    icon: "Sparkles",
    points: 20,
    intensity: 2,
    preferenceIds: ["bold_dares", "private_rewards"],
    weight: 10,
  },
  {
    id: "slow_foreplay",
    label: "مداعبة\nبطيئة",
    detail: "اختارا معًا مداعبة بطيئة تستمر لمدة دقيقة.",
    icon: "Timer",
    points: 25,
    intensity: 2,
    preferenceIds: ["bold_dares", "private_rewards"],
    weight: 10,
  },
  {
    id: "testicle_massage",
    label: "تدليك\nالخصيتين",
    detail: "تدلّك الزوجة خصيتي الزوج برفق لمدة 30 ثانية.",
    icon: "Gem",
    points: 35,
    intensity: 3,
    preferenceIds: ["bold_dares", "private_rewards"],
    weight: 8,
  },
  {
    id: "wife_oral",
    label: "مداعبة الزوجة\nبالفم",
    detail: "يداعب الزوج زوجته بالفم لمدة يختارانها معًا.",
    icon: "Flame",
    points: 40,
    intensity: 3,
    preferenceIds: ["bold_dares", "private_rewards"],
    weight: 7,
  },
  {
    id: "chest_oral",
    label: "مداعبة الصدر\nبالفم",
    detail: "يداعب الزوج صدر زوجته بفمه برفق لمدة 30 ثانية.",
    icon: "Heart",
    points: 35,
    intensity: 3,
    preferenceIds: ["bold_dares", "private_rewards"],
    weight: 8,
  },
  {
    id: "mutual_foreplay",
    label: "مداعبة\nمتبادلة",
    detail: "تبادلا المداعبة بالطريقة المتفق عليها لمدة دقيقتين.",
    icon: "RefreshCw",
    points: 30,
    intensity: 3,
    preferenceIds: ["bold_dares", "private_rewards"],
    weight: 8,
  },
];

const LEVEL_INTENSITY: Record<GameLevel, LuckyActionIntensity> = {
  romantic: 1,
  hot: 2,
  after_hours: 3,
};

export function eligibleLuckyActions(
  level: GameLevel,
  mutualPreferenceIds: string[],
): LuckyAction[] {
  const mutual = new Set(mutualPreferenceIds);
  const maxIntensity = LEVEL_INTENSITY[level];
  const eligible = LUCKY_ACTIONS.filter((action) => {
    if (action.intensity > maxIntensity) return false;
    // The most intimate sectors require both bold + private approval.
    if (action.intensity === 3) return action.preferenceIds.every((id) => mutual.has(id));
    return action.preferenceIds.some((id) => mutual.has(id));
  });
  if (maxIntensity < 3 || eligible.length <= 8) return eligible;
  return eligible
    .filter((action) => action.id !== "embrace_30" && action.id !== "slow_foreplay")
    .slice(0, 8);
}

export function pickLuckyAction(actions: LuckyAction[]): LuckyAction | null {
  return pickWeighted(actions);
}

export function getLuckyAction(id: string): LuckyAction | undefined {
  return LUCKY_ACTIONS.find((action) => action.id === id);
}

/* Legacy types/data are retained so old saved rounds remain readable. */
export type LuckyOutcomeType =
  | "love_points" | "scratch_token" | "fire_token" | "command_token"
  | "know_me" | "dare" | "position_card" | "scratch_night" | "mystery" | "spin_again";

export interface LuckyOutcome {
  id: string;
  type: LuckyOutcomeType;
  labelKey: string;
  icon: string;
  weight: number;
  enabled: boolean;
}

export const LUCKY_OUTCOMES: LuckyOutcome[] = [
  { id: "love_points", type: "love_points", labelKey: "lucky_outcome_love_points", icon: "Heart", weight: 20, enabled: true },
  { id: "scratch_token", type: "scratch_token", labelKey: "lucky_outcome_scratch_token", icon: "Layers3", weight: 12, enabled: true },
  { id: "fire_token", type: "fire_token", labelKey: "lucky_outcome_fire_token", icon: "Flame", weight: 12, enabled: true },
  { id: "know_me", type: "know_me", labelKey: "lucky_outcome_know_me", icon: "Brain", weight: 10, enabled: true },
  { id: "dare", type: "dare", labelKey: "lucky_outcome_dare", icon: "Flame", weight: 10, enabled: true },
  { id: "position_card", type: "position_card", labelKey: "lucky_outcome_position_card", icon: "Layers3", weight: 10, enabled: true },
  { id: "scratch_night", type: "scratch_night", labelKey: "lucky_outcome_scratch_night", icon: "Layers3", weight: 6, enabled: true },
  { id: "mystery", type: "mystery", labelKey: "lucky_outcome_mystery", icon: "Gift", weight: 8, enabled: true },
  { id: "spin_again", type: "spin_again", labelKey: "lucky_outcome_spin_again", icon: "Dices", weight: 4, enabled: true },
];

export const LOVE_POINTS_REWARD = 30;
export function getOutcomeById(id: string) { return LUCKY_OUTCOMES.find((outcome) => outcome.id === id); }
export interface LuckyEligibilityContext { level: GameLevel; mutualPreferenceIds: string[]; scratchTokens: number; usedDareIds: string[]; usedQuestionIds: string[]; excludeSpinAgain?: boolean; }
export function eligibleOutcomes(_ctx?: LuckyEligibilityContext) { return LUCKY_OUTCOMES.filter((outcome) => outcome.enabled); }
export function pickWeightedOutcome(outcomes: LuckyOutcome[]) { return pickWeighted(outcomes); }
export function selectLuckyOutcome(ctx: LuckyEligibilityContext) { return pickWeightedOutcome(eligibleOutcomes(ctx)); }

export type MysteryRewardKey = "mystery_love_50" | "mystery_fire_2" | "mystery_scratch_fire" | "mystery_command_1" | "mystery_love_fire";
export interface MysteryReward { key: MysteryRewardKey; labelKey: string; love_points?: number; scratch_tokens?: number; fire_tokens?: number; command_tokens?: number; }
export const MYSTERY_POOL: MysteryReward[] = [
  { key: "mystery_love_50", labelKey: "lucky_mystery_love_50", love_points: 50 },
  { key: "mystery_fire_2", labelKey: "lucky_mystery_fire_2", fire_tokens: 2 },
  { key: "mystery_scratch_fire", labelKey: "lucky_mystery_scratch_fire", scratch_tokens: 1, fire_tokens: 1 },
  { key: "mystery_love_fire", labelKey: "lucky_mystery_love_fire", love_points: 25, fire_tokens: 1 },
];
export function pickMysteryReward(): MysteryReward { return pickUniform(MYSTERY_POOL) ?? MYSTERY_POOL[0]!; }
export function getMysteryReward(key: MysteryRewardKey): MysteryReward { return MYSTERY_POOL.find((reward) => reward.key === key) ?? MYSTERY_POOL[0]!; }

export function wheelSectorAngles(count: number): { start: number; end: number; mid: number }[] {
  const size = 360 / Math.max(1, count);
  return Array.from({ length: count }, (_, index) => ({ start: index * size, end: (index + 1) * size, mid: index * size + size / 2 }));
}
