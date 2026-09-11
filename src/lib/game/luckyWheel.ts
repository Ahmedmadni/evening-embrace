import { pickUniform, pickWeighted } from "./weightedChoice";
import type { GameLevel, PrivateDeckCard } from "./types";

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
  categoryId?: LuckyCategoryId;
}

export type LuckyCategoryId =
  | "kissing" | "touch" | "massage" | "oral" | "tease"
  | "husband_choice" | "wife_choice" | "winner_command" | "surprise";

export interface LuckyCategory extends LuckyAction {
  id: LuckyCategoryId;
}

/** Nine stable, readable wheel sectors. The popup reveals a detailed action. */
export const LUCKY_CATEGORIES: LuckyCategory[] = [
  { id: "kissing", label: "التقبيل", detail: "نتيجة تقبيل تفصيلية", icon: "Heart", points: 15, intensity: 1, preferenceIds: [], weight: 12 },
  { id: "touch", label: "المداعبة", detail: "نتيجة مداعبة تفصيلية", icon: "HandHeart", points: 25, intensity: 2, preferenceIds: [], weight: 12 },
  { id: "massage", label: "المساج", detail: "نتيجة مساج تفصيلية", icon: "Sparkles", points: 20, intensity: 1, preferenceIds: [], weight: 10 },
  { id: "oral", label: "إثارة\nبالفم", detail: "نتيجة فموية تفصيلية", icon: "Flame", points: 40, intensity: 3, preferenceIds: [], weight: 8 },
  { id: "tease", label: "تحدي\nحميمي", detail: "تحدٍ حميمي تفصيلي", icon: "Timer", points: 30, intensity: 2, preferenceIds: [], weight: 9 },
  { id: "husband_choice", label: "اختيار\nالزوج", detail: "الزوج يحدد الاختيار", icon: "Crown", points: 35, intensity: 3, preferenceIds: [], weight: 7 },
  { id: "wife_choice", label: "اختيار\nالزوجة", detail: "الزوجة تحدد الاختيار", icon: "Crown", points: 35, intensity: 3, preferenceIds: [], weight: 7 },
  { id: "winner_command", label: "أمر\nالفائز", detail: "الفائز يقترح أمرًا الآن", icon: "Zap", points: 45, intensity: 3, preferenceIds: [], weight: 6 },
  { id: "surprise", label: "مفاجأة\nالليلة", detail: "مفاجأة من المكتبة", icon: "Gift", points: 30, intensity: 2, preferenceIds: [], weight: 9 },
];

/**
 * Clear, action-first wheel sectors. Visuals stay abstract; the wording is
 * direct so neither partner has to guess what a sector means.
 */
const BASE_LUCKY_ACTIONS: LuckyAction[] = [
  { id: "husband_positions", label: "الزوج يختار\nوضعيات الليلة", detail: "الزوج يختار الوضعيات الثلاث التي ستظهر بعد المبارزة، مع موافقة الزوجة على كل اختيار.", icon: "Crown", points: 40, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 7 },
  { id: "husband_command", label: "اختيار حر\nللزوج", detail: "الزوج يقترح ما يريد الآن، والزوجة تختار موافق أو تغيير أو غير موافق.", icon: "Zap", points: 40, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 7 },
  { id: "wife_positions", label: "الزوجة تختار\nوضعيات الليلة", detail: "الزوجة تختار الوضعيات الثلاث التي ستظهر بعد المبارزة، مع موافقة الزوج على كل اختيار.", icon: "Crown", points: 40, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 7 },
  { id: "wife_command", label: "اختيار حر\nللزوجة", detail: "الزوجة تقترح ما تريد الآن، والزوج يختار موافق أو تغيير أو غير موافق.", icon: "Zap", points: 40, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 7 },
  { id: "winner_says_now", label: "الفائز يختار\nالحكم الآن", detail: "الفائز يقترح حكمًا مباشرًا الآن. لا يبدأ التنفيذ إلا بعد موافقة الطرف الآخر.", icon: "Zap", points: 45, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 6 },
  { id: "kiss_10", label: "قبلة\n10 ثوانٍ", detail: "تبادلا قبلة بطيئة لمدة 10 ثوانٍ.", icon: "Heart", points: 10, intensity: 1, preferenceIds: ["light_dares", "bold_dares"], weight: 12 },
  { id: "kiss_30", label: "قبلة\n30 ثانية", detail: "تبادلا قبلة طويلة لمدة 30 ثانية.", icon: "Heart", points: 15, intensity: 1, preferenceIds: ["light_dares", "bold_dares"], weight: 11 },
  { id: "embrace_30", label: "حضن\n30 ثانية", detail: "احتضنا بعضكما لمدة 30 ثانية من غير كلام.", icon: "HeartHandshake", points: 10, intensity: 1, preferenceIds: ["light_dares", "bold_dares"], weight: 11 },
  { id: "slow_dance", label: "رقصة\nبطيئة", detail: "ارقصا ببطء وقرب لمدة دقيقة.", icon: "Music", points: 15, intensity: 1, preferenceIds: ["light_dares", "bold_dares"], weight: 10 },
  { id: "shoulder_massage", label: "تدليك\nالكتفين", detail: "دلّك كتفي شريكك ببطء لمدة دقيقة.", icon: "HandHeart", points: 15, intensity: 1, preferenceIds: ["light_dares", "bold_dares"], weight: 11 },
  { id: "back_massage", label: "تدليك\nالظهر", detail: "دلّك ظهر شريكك بهدوء لمدة دقيقة.", icon: "Hand", points: 15, intensity: 1, preferenceIds: ["light_dares", "bold_dares"], weight: 10 },
  { id: "foot_massage", label: "تدليك\nالقدمين", detail: "امنح شريكك تدليكًا مريحًا للقدمين لمدة دقيقة.", icon: "Sparkles", points: 15, intensity: 1, preferenceIds: ["light_dares", "bold_dares"], weight: 9 },
  { id: "whisper_desire", label: "همسة\nجريئة", detail: "اهمس في أذن شريكك بشيء تتمنى تجربته الليلة.", icon: "MessageCircleHeart", points: 20, intensity: 2, preferenceIds: ["bold_dares"], weight: 10 },
  { id: "neck_kisses", label: "قبلات\nالرقبة", detail: "امنح شريكك قبلات بطيئة على الرقبة لمدة 20 ثانية.", icon: "Flame", points: 20, intensity: 2, preferenceIds: ["bold_dares", "private_rewards"], weight: 11 },
  { id: "ear_kisses", label: "قبلات\nالأذن", detail: "داعب أذن شريكك بالقبلات والهمس لمدة 20 ثانية.", icon: "AudioLines", points: 20, intensity: 2, preferenceIds: ["bold_dares", "private_rewards"], weight: 9 },
  { id: "thigh_massage", label: "تدليك\nالفخذين", detail: "دلّك فخذي شريكك برفق لمدة دقيقة.", icon: "Sparkles", points: 20, intensity: 2, preferenceIds: ["bold_dares", "private_rewards"], weight: 10 },
  { id: "inner_thigh_kisses", label: "قبلات\nالفخذين", detail: "امنح شريكك قبلات بطيئة على الفخذين لمدة 30 ثانية.", icon: "Heart", points: 25, intensity: 2, preferenceIds: ["bold_dares", "private_rewards"], weight: 9 },
  { id: "blindfold_kisses", label: "قبلات\nمعصوب العينين", detail: "يعصب اللاعب عينيه ويتلقى قبلات من شريكه لمدة دقيقة.", icon: "EyeOff", points: 25, intensity: 2, preferenceIds: ["bold_dares", "private_rewards"], weight: 8 },
  { id: "guided_touch", label: "لمسة\nباختيارك", detail: "وجّه يد شريكك إلى المكان الذي تحب أن يلمسه لمدة 30 ثانية.", icon: "Hand", points: 25, intensity: 2, preferenceIds: ["bold_dares", "private_rewards"], weight: 9 },
  { id: "slow_foreplay", label: "مداعبة\nبطيئة", detail: "اختارا معًا مداعبة بطيئة تستمر لمدة دقيقة.", icon: "Timer", points: 25, intensity: 2, preferenceIds: ["bold_dares", "private_rewards"], weight: 10 },
  { id: "no_hands_kiss", label: "قبلة\nمن غير إيدين", detail: "تبادلا قبلة لمدة 30 ثانية من غير استخدام الأيدي.", icon: "Heart", points: 25, intensity: 2, preferenceIds: ["bold_dares"], weight: 9 },
  { id: "oil_massage", label: "مساج\nبالزيت", detail: "اختارا مكانًا مريحًا لمساج بطيء بالزيت لمدة دقيقتين.", icon: "Droplets", points: 30, intensity: 2, preferenceIds: ["bold_dares", "private_rewards"], weight: 8 },
  { id: "ice_tease", label: "مداعبة\nبقطعة ثلج", detail: "مرّر قطعة ثلج برفق على مناطق يوافق عليها شريكك لمدة 30 ثانية.", icon: "Snowflake", points: 30, intensity: 2, preferenceIds: ["bold_dares", "private_rewards"], weight: 7 },
  { id: "warm_breath", label: "نَفَس\nدافئ", detail: "استخدم أنفاسك وقبلاتك لمداعبة رقبة وصدر شريكك لمدة 30 ثانية.", icon: "Wind", points: 25, intensity: 2, preferenceIds: ["bold_dares", "private_rewards"], weight: 8 },
  { id: "lap_dance", label: "رقصة\nخاصة", detail: "قدّم لشريكك رقصة قريبة وجريئة لمدة دقيقة.", icon: "Music2", points: 30, intensity: 2, preferenceIds: ["bold_dares", "private_rewards"], weight: 7 },
  { id: "remove_one", label: "قطعة ملابس\nواحدة", detail: "اختر قطعة ملابس واحدة تنزعها ببطء أمام شريكك.", icon: "Sparkles", points: 30, intensity: 2, preferenceIds: ["bold_dares", "private_rewards"], weight: 8 },
  { id: "testicle_massage", label: "تدليك\nالخصيتين", detail: "تدلّك الزوجة خصيتي الزوج برفق لمدة 30 ثانية.", icon: "Gem", points: 35, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 8 },
  { id: "wife_manual", label: "مداعبة الزوجة\nباليد", detail: "يداعب الزوج زوجته بيده لمدة دقيقة أو للمدة التي تختارها.", icon: "HandHeart", points: 35, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 8 },
  { id: "husband_manual", label: "مداعبة الزوج\nباليد", detail: "تداعب الزوجة زوجها بيدها لمدة دقيقة أو للمدة التي يختارها.", icon: "HandHeart", points: 35, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 8 },
  { id: "wife_oral", label: "مداعبة الزوجة\nبالفم", detail: "يداعب الزوج زوجته بالفم لمدة يختارانها معًا.", icon: "Flame", points: 40, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 7 },
  { id: "husband_oral", label: "مداعبة الزوج\nبالفم", detail: "تداعب الزوجة زوجها بالفم لمدة يختارانها معًا.", icon: "Flame", points: 40, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 7 },
  { id: "chest_oral", label: "مداعبة الصدر\nبالفم", detail: "يداعب الزوج صدر زوجته بفمه برفق لمدة 30 ثانية.", icon: "Heart", points: 35, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 8 },
  { id: "mutual_foreplay", label: "مداعبة\nمتبادلة", detail: "تبادلا المداعبة بالطريقة المتفق عليها لمدة دقيقتين.", icon: "RefreshCw", points: 35, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 8 },
  { id: "oral_60", label: "مداعبة فموية\n60 ثانية", detail: "يختار الفائز من يتلقى مداعبة فموية لمدة 60 ثانية.", icon: "Timer", points: 45, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 6 },
  { id: "sixty_nine", label: "مداعبة\nمتبادلة بالفم", detail: "جرّبا المداعبة الفموية المتبادلة بالوضع المريح لكما.", icon: "RefreshCw", points: 45, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 6 },
  { id: "blindfold_foreplay", label: "مداعبة\nمعصوب العينين", detail: "يعصب اللاعب عينيه ويختار الشريك طريقة المداعبة لمدة دقيقة.", icon: "EyeOff", points: 40, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 7 },
  { id: "tease_no_finish", label: "إثارة\nثم توقف", detail: "داعب شريكك ببطء لمدة دقيقة ثم توقف عند انتهاء المؤقت.", icon: "Pause", points: 40, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 7 },
  { id: "chest_kiss_path", label: "طريق قبلات\nحتى الصدر", detail: "ابدأ من الرقبة وانزل بقبلات بطيئة حتى الصدر.", icon: "Route", points: 35, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 8 },
  { id: "favorite_spot", label: "نقطة الإثارة\nالمفضلة", detail: "اختر أكثر مكان يثيرك ودع شريكك يداعبه لمدة دقيقة.", icon: "Target", points: 40, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 7 },
  { id: "partner_controls", label: "الشريك\nيتحكم", detail: "يختار الشريك مكان المداعبة وسرعتها لمدة دقيقة مع حق التوقف في أي وقت.", icon: "Crown", points: 40, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 7 },
  { id: "two_minute_foreplay", label: "مداعبة\nدقيقتين", detail: "استمر في المداعبة المتفق عليها بلا استعجال لمدة دقيقتين.", icon: "Timer", points: 40, intensity: 3, preferenceIds: ["bold_dares", "private_rewards"], weight: 7 },
];

const LUCKY_VARIATIONS = [
  "10 ثواني", "20 ثانية", "30 ثانية", "دقيقة", "قبل اللفة الجاية",
  "وإنتوا باصين لبعض", "مع أغنية هادية", "من غير كلام", "مرة لكل واحد",
  "باختيار الطرف التاني", "بهدوء", "بشكل مفاجئ ولطيف", "في مكان مريح",
  "بعد عد تنازلي من 5", "مع همسة حلوة", "مع حق التغيير", "بعد موافقة واضحة",
  "من غير استخدام الموبايل", "وبعدها حضن", "وبعدها مجاملة", "بطريقتكم المفضلة",
  "والفائز يختار المدة", "والطرف التاني يختار المكان", "في ضوء هادي",
  "مع ضحكة في الآخر", "من غير استعجال", "وبالتبادل", "بعيون مغمضة لو مناسب",
  "مع كلمة سر للتوقف", "وبعدها اللفة فورًا",
] as const;

const LUCKY_GENERATORS: {
  categoryId: LuckyCategoryId;
  label: string;
  action: string;
  icon: string;
  intensity: LuckyActionIntensity;
  preferenceIds: string[];
}[] = [
  { categoryId: "kissing", label: "بوسة حلوة", action: "اتبادلوا بوسة حلوة", icon: "Heart", intensity: 1, preferenceIds: ["light_dares", "bold_dares"] },
  { categoryId: "massage", label: "مساج سريع", action: "اعمل لشريكك مساج مريح", icon: "HandHeart", intensity: 1, preferenceIds: ["light_dares", "bold_dares"] },
  { categoryId: "touch", label: "لمسة قريبة", action: "اختاروا لمسة قريبة ومريحة للطرفين", icon: "Hand", intensity: 2, preferenceIds: ["bold_dares"] },
  { categoryId: "tease", label: "همسة جريئة", action: "اهمس لشريكك بحاجة جريئة لكن مريحة", icon: "MessageCircleHeart", intensity: 2, preferenceIds: ["bold_dares"] },
  { categoryId: "surprise", label: "مفاجأة صغيرة", action: "فاجئ شريكك بحاجة صغيرة بيحبها", icon: "Gift", intensity: 1, preferenceIds: ["light_dares", "bold_dares"] },
  { categoryId: "husband_choice", label: "الزوج يختار", action: "الزوج يقترح مكافأة سريعة والطرف التاني يوافق أو يغيّر", icon: "Crown", intensity: 2, preferenceIds: ["bold_dares"] },
  { categoryId: "wife_choice", label: "الزوجة تختار", action: "الزوجة تقترح مكافأة سريعة والطرف التاني يوافق أو يغيّر", icon: "Crown", intensity: 2, preferenceIds: ["bold_dares"] },
  { categoryId: "winner_command", label: "حكم الفائز", action: "الفائز يختار حكمًا لطيفًا لا يبدأ إلا بموافقة الطرفين", icon: "Zap", intensity: 2, preferenceIds: ["bold_dares"] },
  { categoryId: "oral", label: "اختيار خاص", action: "اختاروا مكافأة خاصة متفق عليها بينكم", icon: "Flame", intensity: 3, preferenceIds: ["bold_dares", "private_rewards"] },
];

const GENERATED_LUCKY_ACTIONS: LuckyAction[] = Array.from(
  { length: Math.max(0, 300 - BASE_LUCKY_ACTIONS.length) },
  (_, index) => {
    const generator = LUCKY_GENERATORS[index % LUCKY_GENERATORS.length]!;
    const variation = LUCKY_VARIATIONS[Math.floor(index / LUCKY_GENERATORS.length) % LUCKY_VARIATIONS.length]!;
    return {
      id: `expanded_lucky_${String(index + 1).padStart(3, "0")}`,
      label: `${generator.label}\n${variation}`,
      detail: `${generator.action} ${variation}.`,
      icon: generator.icon,
      points: generator.intensity * 15,
      intensity: generator.intensity,
      preferenceIds: generator.preferenceIds,
      weight: 8,
      categoryId: generator.categoryId,
    };
  },
);

/** Exactly 300 reviewed outcomes; the original hand-authored actions stay first. */
export const LUCKY_ACTIONS: LuckyAction[] = [...BASE_LUCKY_ACTIONS, ...GENERATED_LUCKY_ACTIONS].slice(0, 300);

let managedLuckyActions: LuckyAction[] = [];

export function replaceManagedLuckyActions(items: LuckyAction[]): void {
  managedLuckyActions = items.filter((item) => item.id.startsWith("managed:"));
}

export function allLuckyActions(): LuckyAction[] {
  return [...LUCKY_ACTIONS, ...managedLuckyActions];
}

const CATEGORY_IDS: Partial<Record<LuckyCategoryId, string[]>> = {
  kissing: ["kiss_10", "kiss_30", "neck_kisses", "ear_kisses", "inner_thigh_kisses", "blindfold_kisses", "no_hands_kiss", "chest_kiss_path"],
  touch: ["guided_touch", "slow_foreplay", "wife_manual", "husband_manual", "mutual_foreplay", "favorite_spot", "two_minute_foreplay", "testicle_massage"],
  massage: ["shoulder_massage", "back_massage", "foot_massage", "thigh_massage", "oil_massage"],
  oral: ["wife_oral", "husband_oral", "chest_oral", "oral_60", "sixty_nine"],
  tease: ["whisper_desire", "ice_tease", "warm_breath", "lap_dance", "remove_one", "blindfold_foreplay", "tease_no_finish"],
  husband_choice: ["husband_positions", "husband_command"],
  wife_choice: ["wife_positions", "wife_command"],
  winner_command: ["winner_says_now", "partner_controls"],
};

export function detailedActionsForCategory(categoryId: LuckyCategoryId, actions: LuckyAction[]): LuckyAction[] {
  if (categoryId === "surprise") return actions.filter((action) =>
    action.categoryId === "surprise" || (!action.categoryId && !["husband_positions", "husband_command", "wife_positions", "wife_command", "winner_says_now"].includes(action.id)));
  const ids = new Set(CATEGORY_IDS[categoryId] ?? []);
  return actions.filter((action) => ids.has(action.id) || action.categoryId === categoryId);
}

export function pickDetailedLuckyAction(categoryId: LuckyCategoryId, actions: LuckyAction[]): LuckyAction | null {
  return pickWeighted(detailedActionsForCategory(categoryId, actions));
}

/** Converts mutually-approved, active profile rules into playable outcomes. */
export function customRulesToLuckyActions(cards: PrivateDeckCard[]): LuckyAction[] {
  return cards
    .filter((card) => card.active && card.category === "private_rewards" && card.player1_status === "approved" && card.player2_status === "approved")
    .map((card) => ({
      id: `custom:${card.id}`,
      label: card.title,
      detail: card.short_description || card.title,
      icon: "Sparkles",
      points: 30,
      intensity: card.intensity === "romantic" ? 1 : card.intensity === "hot" ? 2 : 3,
      preferenceIds: [],
      weight: 8,
    }));
}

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
  const eligible = allLuckyActions().filter((action) => {
    if (action.intensity > maxIntensity) return false;
    // The most intimate sectors require both bold + private approval.
    if (action.intensity === 3) return action.preferenceIds.every((id) => mutual.has(id));
    return action.preferenceIds.some((id) => mutual.has(id));
  });
  return eligible;
}

function randomIndex(max: number): number {
  if (max <= 0) return 0;
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const value = new Uint32Array(1);
    crypto.getRandomValues(value);
    return (value[0] ?? 0) % max;
  }
  return Math.floor(Math.random() * max);
}

/** Selects a readable eight-sector pack from the 300-action library. */
export function createLuckyWheelPack(
  actions: LuckyAction[],
  previousIds: string[] = [],
  size = 8,
): LuckyAction[] {
  const previous = new Set(previousIds);
  const fresh = actions.filter((action) => !previous.has(action.id));
  const pool = fresh.length >= size ? fresh : actions.slice();
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const target = randomIndex(index + 1);
    [pool[index], pool[target]] = [pool[target]!, pool[index]!];
  }
  return pool.slice(0, Math.min(size, pool.length));
}

export function pickLuckyAction(actions: LuckyAction[]): LuckyAction | null {
  return pickWeighted(actions);
}

export function getLuckyAction(id: string, pack: LuckyAction[] = LUCKY_ACTIONS): LuckyAction | undefined {
  return pack.find((action) => action.id === id) ?? LUCKY_ACTIONS.find((action) => action.id === id);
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
