import type { GameLevel } from "./types";
import { OPEN_SOURCE_DARES } from "./openSourcePack";
import { OPEN_SOURCE_PACK2_DARES } from "./openSourcePack2";
import { ORIGINAL_PACK3_DARES } from "./originalPack3";
import { POSITION_GENERATOR_DARES } from "./positionGeneratorPack";
import { OPEN_SOURCE_PACK4_DARES } from "./openSourcePack4";

/**
 * DARE BATTLE / COMMAND SYSTEM — challenge library and pure selection
 * helpers. Mirrors questions.ts's shape and conventions.
 */

export type DareCategory =
  "romance" | "fun" | "connection" | "surprise" | "private" | "command";

export type DareIntensity = 1 | 2 | 3;

export interface DareCard {
  id: string;
  category: DareCategory;
  intensity: DareIntensity;
  textAr: string;
  textEn: string;
  rewardPoints: number;
  enabled: boolean;
  source?: string;
}

/** Session game level → allowed challenge intensities (same rule as Know Me). */
const LEVEL_INTENSITY: Record<GameLevel, DareIntensity[]> = {
  romantic: [1],
  hot: [1, 2],
  after_hours: [1, 2, 3],
};

export const DARE_REWARD_BY_INTENSITY: Record<DareIntensity, number> = {
  1: 15,
  2: 25,
  3: 40,
};

/** Consent is never penalized; this remains exported for old saved rounds. */
export const DARE_PASS_PENALTY = 0;

/**
 * Maps each Dare category to the mutual-preference item id(s) (from
 * constants.ts's PREFERENCE_ITEMS, computed once in Phase 1's Mutual
 * Preferences flow) that must be present in the couple's mutual result for
 * a challenge in that category to be selectable tonight. "light_dares" /
 * "bold_dares" represent the couple's baseline mutual agreement to do
 * challenges at all — every category requires one of them.
 */
export const DARE_CATEGORY_PREFERENCE_MAP: Record<DareCategory, string[]> = {
  romance: ["light_dares", "bold_dares"],
  fun: ["light_dares", "bold_dares"],
  connection: ["light_dares", "bold_dares"],
  surprise: ["surprise_round", "light_dares", "bold_dares"],
  private: ["private_rewards", "bold_dares"],
  command: ["winner_command", "light_dares", "bold_dares"],
};

function randomInt(max: number) {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] ?? 0) % max;
  }
  return Math.floor(Math.random() * max);
}

/* ------------------------------------------------------------------ library */

const BASE_DARES: DareCard[] = [
  /* ------------------------------------------------------- Romantic (1) */
  {
    id: "dare_r1",
    category: "romance",
    intensity: 1,
    textAr: "اختَر أغنية واطلب من شريكك رقصة قصيرة.",
    textEn: "Pick a song and ask your partner for a short dance.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },
  {
    id: "dare_r2",
    category: "romance",
    intensity: 1,
    textAr: "قل لشريكك ثلاثة أشياء تجذبك فيه.",
    textEn: "Tell your partner three things that draw you to them.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },
  {
    id: "dare_r3",
    category: "connection",
    intensity: 1,
    textAr: "دع شريكك يختار مكان جلوسك للدقائق القادمة.",
    textEn: "Let your partner choose where you sit for the next few minutes.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },
  {
    id: "dare_r4",
    category: "surprise",
    intensity: 1,
    textAr: "اختر شيئًا صغيرًا يفاجئ شريكك به الآن.",
    textEn: "Pick something small to surprise your partner with right now.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },
  {
    id: "dare_r5",
    category: "fun",
    intensity: 1,
    textAr: "اسمح لشريكك باختيار التحدي التالي بدلًا منك.",
    textEn: "Let your partner pick the next challenge instead of you.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },
  {
    id: "dare_r6",
    category: "romance",
    intensity: 1,
    textAr: "احكِ لشريكك عن أول لحظة شعرت فيها بالإعجاب به.",
    textEn: "Tell your partner about the first moment you felt drawn to them.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },
  {
    id: "dare_r7",
    category: "connection",
    intensity: 1,
    textAr: "امسك يد شريكك واذكر ذكرى جميلة جمعتكما.",
    textEn: "Hold your partner's hand and share a fond memory of you two.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },
  {
    id: "dare_r8",
    category: "fun",
    intensity: 1,
    textAr: "قلّد شريكك في تصرف صغير يفعله عادة، ودعه يخمّن.",
    textEn: "Imitate a small habit of your partner's and let them guess it.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },
  {
    id: "dare_r9",
    category: "romance",
    intensity: 1,
    textAr: "اكتب جملة قصيرة تصف بها شريكك الليلة وشاركها معه.",
    textEn:
      "Write one short line describing your partner tonight and share it.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },
  {
    id: "dare_r10",
    category: "surprise",
    intensity: 1,
    textAr: "اختر مكانًا في المنزل وادعُ شريكك للجلوس فيه معك دقيقتين.",
    textEn:
      "Pick a spot in the house and invite your partner to sit there with you for two minutes.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },
  {
    id: "dare_r11",
    category: "connection",
    intensity: 1,
    textAr: "انظر في عيني شريكك دون كلام لعشر ثوانٍ ثم صف شعورك.",
    textEn:
      "Hold eye contact with your partner silently for ten seconds, then describe how it felt.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },
  {
    id: "dare_r12",
    category: "fun",
    intensity: 1,
    textAr: "اطلب من شريكك أن يختار لك مشروبًا أو حلوى يحضّرها لك الآن.",
    textEn:
      "Ask your partner to pick and make you a drink or a small treat right now.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },
  {
    id: "dare_r13",
    category: "private",
    intensity: 1,
    textAr: "اهمس لشريكك بكلمة واحدة تصف بها إحساسك تجاهه الآن.",
    textEn:
      "Whisper one word to your partner that describes how you feel about them right now.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },
  {
    id: "dare_r14",
    category: "romance",
    intensity: 1,
    textAr: "قل لشريكك موقفًا جعلك فخورًا به.",
    textEn: "Tell your partner a moment that made you proud of them.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },
  {
    id: "dare_r15",
    category: "connection",
    intensity: 1,
    textAr: "اطلب من شريكك عناقًا يستمر دقيقة كاملة بلا كلام.",
    textEn: "Ask your partner for a full minute-long hug, no talking.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },

  /* ------------------------------------------------------------- Hot (2) */
  {
    id: "dare_h1",
    category: "romance",
    intensity: 2,
    textAr: "اقترب من شريكك وهمس له بما يعجبك في هذه الليلة.",
    textEn:
      "Move close to your partner and whisper what you're enjoying about tonight.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },
  {
    id: "dare_h2",
    category: "connection",
    intensity: 2,
    textAr: "اجلس قريبًا جدًا من شريكك لبقية الجولة القادمة.",
    textEn: "Sit very close to your partner for the rest of the next round.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },
  {
    id: "dare_h3",
    category: "private",
    intensity: 2,
    textAr: "اهمس لشريكك بشيء صغير تتمنى فعله معه الليلة.",
    textEn:
      "Whisper to your partner one small thing you'd love to do together tonight.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },
  {
    id: "dare_h4",
    category: "fun",
    intensity: 2,
    textAr: "دع شريكك يختار أغنية ويقودك في رقصة أقرب مما اعتدتما.",
    textEn:
      "Let your partner pick a song and lead a slower, closer dance than usual.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },
  {
    id: "dare_h5",
    category: "surprise",
    intensity: 2,
    textAr: "خطط بصوت عالٍ لمفاجأة صغيرة تنويها لشريكك قريبًا.",
    textEn:
      "Say out loud a small surprise you're planning for your partner soon.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },
  {
    id: "dare_h6",
    category: "romance",
    intensity: 2,
    textAr: "امدح جسد شريكك بكلمة واحدة تشعره بالجاذبية.",
    textEn:
      "Compliment one thing about your partner's body in a way that makes them feel desired.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },
  {
    id: "dare_h7",
    category: "connection",
    intensity: 2,
    textAr: "اطلب من شريكك أن يلمس يدك بالطريقة التي يحبها.",
    textEn: "Ask your partner to touch your hand the way they like to.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },
  {
    id: "dare_h8",
    category: "private",
    intensity: 2,
    textAr: "قل لشريكك سرًا صغيرًا عن رغبة عندك لم تخبره بها من قبل.",
    textEn:
      "Tell your partner a small secret desire you haven't shared before.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },
  {
    id: "dare_h9",
    category: "fun",
    intensity: 2,
    textAr: "اقترح لعبة صغيرة بينكما تنتهي بقُبلة.",
    textEn: "Suggest a small game between you two that ends with a kiss.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },
  {
    id: "dare_h10",
    category: "romance",
    intensity: 2,
    textAr: "قبّل شريكك في مكان يختاره هو.",
    textEn: "Kiss your partner wherever they choose.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },
  {
    id: "dare_h11",
    category: "surprise",
    intensity: 2,
    textAr: "غيّر الإضاءة أو الجو حولكما بطريقة يقترحها شريكك.",
    textEn:
      "Change the lighting or mood around you the way your partner suggests.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },
  {
    id: "dare_h12",
    category: "connection",
    intensity: 2,
    textAr: "اجلس في حضن شريكك لبقية الجولة.",
    textEn: "Sit in your partner's lap for the rest of the round.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },
  {
    id: "dare_h13",
    category: "private",
    intensity: 2,
    textAr: "اسأل شريكك عن أكثر شيء يشعره بالرغبة فيك الليلة.",
    textEn: "Ask your partner what makes them want you most tonight.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },
  {
    id: "dare_h14",
    category: "fun",
    intensity: 2,
    textAr: "دع شريكك يختار لك ملابس أو إكسسوارًا ترتديه لبقية الليلة.",
    textEn:
      "Let your partner pick an outfit item or accessory for you to wear the rest of the night.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },
  {
    id: "dare_h15",
    category: "romance",
    intensity: 2,
    textAr: "احتضن شريكك من الخلف وهمس له بجملة رومانسية.",
    textEn: "Embrace your partner from behind and whisper a romantic line.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },

  /* ------------------------------------------------------------- After Hours (3) */
  {
    id: "dare_a1",
    category: "private",
    intensity: 3,
    textAr: "اهمس لشريكك بما تتمنى أن تفعلاه أول شيء الليلة.",
    textEn:
      "Whisper to your partner what you'd want to do together first tonight.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },
  {
    id: "dare_a2",
    category: "romance",
    intensity: 3,
    textAr: "انزع قطعة واحدة بسيطة من ملابسك باختيار شريكك.",
    textEn: "Remove one simple item of clothing, your partner's choice.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },
  {
    id: "dare_a3",
    category: "connection",
    intensity: 3,
    textAr: "دع شريكك يقود لمسة بطيئة على المكان الذي يختاره.",
    textEn: "Let your partner lead a slow touch wherever they choose.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },
  {
    id: "dare_a4",
    category: "private",
    intensity: 3,
    textAr: "قل لشريكك بصراحة ما تتمناه منه الليلة دون تلميح.",
    textEn: "Tell your partner plainly what you want from them tonight.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },
  {
    id: "dare_a5",
    category: "surprise",
    intensity: 3,
    textAr: "دع شريكك يقرر ماذا يحدث بعد هذه الجولة مباشرة.",
    textEn: "Let your partner decide what happens right after this round.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },
  {
    id: "dare_a6",
    category: "romance",
    intensity: 3,
    textAr: "قبّل شريكك بطريقة أبطأ وأطول مما اعتدتما.",
    textEn: "Kiss your partner slower and longer than usual.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },
  {
    id: "dare_a7",
    category: "private",
    intensity: 3,
    textAr: "اطلب من شريكك أن يقودك إلى مكان أكثر خصوصية الآن.",
    textEn: "Ask your partner to lead you somewhere more private right now.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },
  {
    id: "dare_a8",
    category: "connection",
    intensity: 3,
    textAr: "دع شريكك يختار وضعية جلوس أو احتضان أقرب مما اعتدتما.",
    textEn:
      "Let your partner choose a closer sitting or embracing position than usual.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },
  {
    id: "dare_a9",
    category: "romance",
    intensity: 3,
    textAr: "همس لشريكك بجملة جريئة تصف رغبتك فيه.",
    textEn:
      "Whisper a bold line to your partner describing your desire for them.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },
  {
    id: "dare_a10",
    category: "private",
    intensity: 3,
    textAr: "اسمح لشريكك بأن يقرر متى تنتهي هذه الجولة.",
    textEn: "Let your partner decide when this round ends.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },
  {
    id: "dare_a11",
    category: "surprise",
    intensity: 3,
    textAr: "فاجئ شريكك بلمسة لم تكن يتوقعها الآن.",
    textEn:
      "Surprise your partner with a touch they weren't expecting right now.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },
  {
    id: "dare_a12",
    category: "connection",
    intensity: 3,
    textAr: "اطلب من شريكك أن يقول بصوت خافت ما يريده منك تحديدًا.",
    textEn: "Ask your partner to say quietly exactly what they want from you.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },
  {
    id: "dare_a13",
    category: "romance",
    intensity: 3,
    textAr: "اجعل شريكك يشعر برغبتك فيه بطريقة غير مباشرة الآن.",
    textEn:
      "Let your partner feel your desire for them, indirectly, right now.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },
  {
    id: "dare_a14",
    category: "private",
    intensity: 3,
    textAr: "شارك شريكك خيالًا رومانسيًا صغيرًا تتمنى تحقيقه معه.",
    textEn:
      "Share with your partner one small romantic fantasy you'd love to live out with them.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },
  {
    id: "dare_a15",
    category: "surprise",
    intensity: 3,
    textAr: "دع شريكك يختار كيف تنتهي ليلتكما هذه.",
    textEn: "Let your partner decide how the two of you end tonight.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },

  /* ------------------------------------------------------------------ command */
  {
    id: "dare_c1",
    category: "command",
    intensity: 1,
    textAr: "أنا آمرك أن تمنحني ثلاث مجاملات صادقة الآن.",
    textEn: "I command you to give me three honest compliments right now.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[1],
    enabled: true,
  },
  {
    id: "dare_c2",
    category: "command",
    intensity: 2,
    textAr: "أنا آمرك أن تجلس بجانبي وتمسك يدي لبقية الجولة.",
    textEn:
      "I command you to sit beside me and hold my hand for the rest of the round.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[2],
    enabled: true,
  },
  {
    id: "dare_c3",
    category: "command",
    intensity: 3,
    textAr: "أنا آمرك أن تخبرني بأكثر شيء تريده مني الليلة.",
    textEn:
      "I command you to tell me the one thing you want from me most tonight.",
    rewardPoints: DARE_REWARD_BY_INTENSITY[3],
    enabled: true,
  },
];

const DARE_ACTIONS = [
  {
    ar: "ادّي شريكك بوسة هادية",
    en: "Give your partner a gentle kiss",
    category: "romance",
    intensity: 1,
  },
  {
    ar: "حضنوا بعض بقرب",
    en: "Hold each other close",
    category: "connection",
    intensity: 1,
  },
  {
    ar: "دلّك كتف شريكك",
    en: "Massage your partner's shoulders",
    category: "connection",
    intensity: 1,
  },
  {
    ar: "اهمس كلمة حلوة مع بوسة",
    en: "Whisper something sweet with a kiss",
    category: "romance",
    intensity: 1,
  },
  {
    ar: "ادّي شريكك ثلاث بوسات يختار مكانهم",
    en: "Give three kisses on spots your partner chooses",
    category: "surprise",
    intensity: 1,
  },
  {
    ar: "حضن شريكك من الخلف",
    en: "Hug your partner from behind",
    category: "romance",
    intensity: 1,
  },
  {
    ar: "دلّك إيدين شريكك",
    en: "Massage your partner's hands",
    category: "connection",
    intensity: 1,
  },
  {
    ar: "خلي شريكك يختار نوع البوسة",
    en: "Let your partner choose the kind of kiss",
    category: "command",
    intensity: 1,
  },
  {
    ar: "بادلوا قبلات بطيئة على الرقبة",
    en: "Share slow neck kisses",
    category: "private",
    intensity: 2,
  },
  {
    ar: "دلّك فخذي شريكك برفق",
    en: "Gently massage your partner's thighs",
    category: "private",
    intensity: 2,
  },
  {
    ar: "اعمل مشبك خفيف متفق عليه",
    en: "Give one agreed playful pinch",
    category: "private",
    intensity: 2,
  },
  {
    ar: "وجّه إيد شريكك لمكان لمسة مريح",
    en: "Guide your partner's hand to a comfortable touch spot",
    category: "private",
    intensity: 2,
  },
  {
    ar: "ابدأ طريق قبلات من الرقبة للصدر",
    en: "Start a trail of kisses from neck to chest",
    category: "private",
    intensity: 2,
  },
  {
    ar: "خلي شريكك يقود بوسة طويلة",
    en: "Let your partner lead a long kiss",
    category: "command",
    intensity: 2,
  },
  {
    ar: "اختار لمسة جريئة يقبلها الطرف الآخر",
    en: "Choose a bold touch the other partner accepts",
    category: "command",
    intensity: 2,
  },
  {
    ar: "داعب صدر الزوجة بالفم",
    en: "Pleasure the wife's chest orally",
    category: "private",
    intensity: 3,
  },
  {
    ar: "قدّم لشريكك مداعبة فموية",
    en: "Give your partner oral pleasure",
    category: "private",
    intensity: 3,
  },
  {
    ar: "داعب شريكك باليد بالطريقة اللي يختارها",
    en: "Pleasure your partner by hand as they guide",
    category: "private",
    intensity: 3,
  },
  {
    ar: "تبادلوا مداعبة حميمة",
    en: "Share mutual intimate touch",
    category: "private",
    intensity: 3,
  },
  {
    ar: "خلي شريكك يقود المداعبة مع حق التوقف",
    en: "Let your partner lead with an always-open stop option",
    category: "command",
    intensity: 3,
  },
] as const satisfies readonly {
  ar: string;
  en: string;
  category: DareCategory;
  intensity: DareIntensity;
}[];

const DARE_MOMENTS = [
  { ar: "لمدة 10 ثواني", en: "for 10 seconds" },
  { ar: "لمدة 20 ثانية", en: "for 20 seconds" },
  { ar: "لمدة 30 ثانية", en: "for 30 seconds" },
  { ar: "دلوقتي قبل اللفة الجاية", en: "right now before the next turn" },
  { ar: "وإنتوا باصين لبعض", en: "while looking at each other" },
  {
    ar: "والطرف التاني يحدد السرعة",
    en: "with the other partner setting the pace",
  },
  { ar: "بعد عد تنازلي من خمسة", en: "after a countdown from five" },
  { ar: "ببطء ومن غير استعجال", en: "slowly and without rushing" },
  { ar: "وبعدين خلي الطرف التاني يقود", en: "then let the other partner lead" },
  { ar: "مرة لكل واحد", en: "once for each partner" },
  {
    ar: "مع إمكانية التغيير من غير عقوبة",
    en: "with a penalty-free change option",
  },
  {
    ar: "بعد موافقة واضحة من الطرفين",
    en: "after clear agreement from both partners",
  },
  { ar: "وبعدها ارجعوا للعب فورًا", en: "then return to the game immediately" },
] as const;

const GENERATED_DARES: DareCard[] = Array.from(
  { length: Math.max(0, 300 - BASE_DARES.length) },
  (_, index) => {
    const action = DARE_ACTIONS[index % DARE_ACTIONS.length]!;
    const moment =
      DARE_MOMENTS[
        Math.floor(index / DARE_ACTIONS.length) % DARE_MOMENTS.length
      ]!;
    return {
      id: `expanded_dare_${String(index + 1).padStart(3, "0")}`,
      category: action.category,
      intensity: action.intensity,
      textAr: `${action.ar} ${moment.ar}.`,
      textEn: `${action.en} ${moment.en}.`,
      rewardPoints: DARE_REWARD_BY_INTENSITY[action.intensity],
      enabled: true,
    };
  },
);

/** Exactly 300 unique playable challenges, with the hand-authored set first. */
export const DARES: DareCard[] = [...BASE_DARES, ...GENERATED_DARES].slice(
  0,
  300,
);

let managedDares: DareCard[] = [];

/** Replaces the remotely managed extension without mutating the built-in pack. */
export function replaceManagedDares(items: DareCard[]): void {
  managedDares = items.filter((item) => item.id.startsWith("managed:"));
}

const tagDare = (items: DareCard[], source: string) =>
  items.map((item) => ({ ...item, source: item.source ?? source }));

export function allDares(): DareCard[] {
  return [
    ...tagDare(DARES, "AFTER HOURS"),
    ...tagDare(OPEN_SOURCE_DARES, "couple-stark + deep-talk-couples · MIT"),
    ...tagDare(OPEN_SOURCE_PACK2_DARES, "SPICE + Free Couple Games + busybar + qiaeru + dekadem"),
    ...tagDare(ORIGINAL_PACK3_DARES, "AFTER HOURS"),
    ...tagDare(POSITION_GENERATOR_DARES, "PositionGenerator · بتصريح المالك"),
    ...tagDare(OPEN_SOURCE_PACK4_DARES, "المصادر المفتوحة — الحزمة 4"),
    ...managedDares,
  ];
}

/* ------------------------------------------------------------ selection */

export interface SelectDareOptions {
  level: GameLevel;
  excludedIds: string[];
  category?: DareCategory;
  mutualPreferenceIds: string[];
}

/**
 * Picks an eligible challenge for the current level, filtered by the
 * couple's mutual preferences (a category is only eligible if at least one
 * of its mapped mutual-preference ids was actually agreed on). Excluded
 * (already-used) ids are skipped first; once that pool is exhausted the
 * exclusion list is dropped so play can continue without exposing who
 * rejected what — only the final mutual result is ever consulted.
 */
export function selectDare(opts: SelectDareOptions): DareCard | null {
  const allowedIntensity = LEVEL_INTENSITY[opts.level];
  const mutualSet = new Set(opts.mutualPreferenceIds);
  const base = allDares().filter(
    (d) =>
      d.enabled &&
      allowedIntensity.includes(d.intensity) &&
      (!opts.category || d.category === opts.category) &&
      DARE_CATEGORY_PREFERENCE_MAP[d.category].some((prefId) =>
        mutualSet.has(prefId),
      ),
  );
  if (base.length === 0) return null;

  const fresh = base.filter((d) => !opts.excludedIds.includes(d.id));
  const pool = fresh.length > 0 ? fresh : base;
  return pool[randomInt(pool.length)] ?? null;
}

export function getDareById(id: string): DareCard | undefined {
  return allDares().find((d) => d.id === id);
}

export function dareText(d: DareCard, lang: "ar" | "en") {
  return lang === "ar" ? d.textAr : d.textEn;
}
