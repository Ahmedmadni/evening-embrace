import type { GameLevel } from "./types";
import { INTIMATE_QUESTION_SEEDS } from "./intimateQuestionSeeds";
import { OPEN_SOURCE_TRUTH_QUESTIONS } from "./openSourcePack";
import { OPEN_SOURCE_PACK2_TRUTH_QUESTIONS } from "./openSourcePack2";
import { ORIGINAL_PACK3_TRUTH_QUESTIONS } from "./originalPack3";
import { OPEN_SOURCE_PACK4_TRUTH_QUESTIONS } from "./openSourcePack4";

export type TruthCategory =
  "connection" | "memories" | "desire" | "boundaries" | "future";
export type TruthIntensity = 1 | 2 | 3;

export interface TruthQuestion {
  id: string;
  category: TruthCategory;
  intensity: TruthIntensity;
  textAr: string;
  textEn: string;
  enabled: boolean;
  source?: string;
}

const LEVEL_INTENSITY: Record<GameLevel, TruthIntensity[]> = {
  romantic: [1],
  hot: [1, 2],
  after_hours: [1, 2, 3],
};

const BASE_TRUTH_QUESTIONS: TruthQuestion[] = [
  {
    id: "truth_r1",
    category: "connection",
    intensity: 1,
    textAr: "إيه أكتر حاجة بتحسسك إني قريب منك فعلًا؟",
    textEn: "What makes you feel closest to me?",
    enabled: true,
  },
  {
    id: "truth_r2",
    category: "memories",
    intensity: 1,
    textAr: "إيه ذكرى بيننا بتحب ترجع تعيشها مرة تانية؟",
    textEn: "Which memory of us would you love to relive?",
    enabled: true,
  },
  {
    id: "truth_r3",
    category: "future",
    intensity: 1,
    textAr: "إيه حاجة بسيطة نفسك نعملها مع بعض أكتر؟",
    textEn: "What's one simple thing you want us to do together more often?",
    enabled: true,
  },
  {
    id: "truth_r4",
    category: "connection",
    intensity: 1,
    textAr: "إيه تصرف مني بيخليك تحس إنك متقدّر؟",
    textEn: "What do I do that makes you feel appreciated?",
    enabled: true,
  },
  {
    id: "truth_r5",
    category: "memories",
    intensity: 1,
    textAr: "إمتى آخر مرة حسيت فيها إننا فاهمين بعض من غير كلام؟",
    textEn: "When did you last feel we understood each other without words?",
    enabled: true,
  },
  {
    id: "truth_r6",
    category: "future",
    intensity: 1,
    textAr: "إيه عادة صغيرة تتمنى نبدأها سوا؟",
    textEn: "What small habit would you like us to start together?",
    enabled: true,
  },
  {
    id: "truth_r7",
    category: "connection",
    intensity: 1,
    textAr: "إيه نوع كلام بتحب تسمعه مني أكتر؟",
    textEn: "What kind of words would you like to hear from me more often?",
    enabled: true,
  },
  {
    id: "truth_r8",
    category: "memories",
    intensity: 1,
    textAr: "إيه أول حاجة لفتت نظرك فيّ؟",
    textEn: "What was the first thing about me that caught your attention?",
    enabled: true,
  },
  {
    id: "truth_r9",
    category: "future",
    intensity: 1,
    textAr: "لو عندنا ليلة كاملة من غير أي التزامات، تحب نقضيها إزاي؟",
    textEn:
      "If we had a whole evening with no obligations, how would you want to spend it?",
    enabled: true,
  },
  {
    id: "truth_r10",
    category: "connection",
    intensity: 1,
    textAr: "إيه حاجة نفسك أفهمها عنك بشكل أحسن؟",
    textEn: "What's something you wish I understood better about you?",
    enabled: true,
  },

  {
    id: "truth_h1",
    category: "desire",
    intensity: 2,
    textAr: "إيه أكتر حاجة في طريقتي بتخليك تحس إنك مرغوب؟",
    textEn: "What about the way I treat you makes you feel most desired?",
    enabled: true,
  },
  {
    id: "truth_h2",
    category: "desire",
    intensity: 2,
    textAr: "تحب المبادرة بيننا تكون أكتر من مين، ولا بالتبادل؟",
    textEn: "Do you prefer one of us to initiate more, or to alternate?",
    enabled: true,
  },
  {
    id: "truth_h3",
    category: "connection",
    intensity: 2,
    textAr: "إيه نوع أجواء بيخليك تدخل مود ليلة خاصة أسرع؟",
    textEn:
      "What kind of atmosphere puts you in the mood for a special night fastest?",
    enabled: true,
  },
  {
    id: "truth_h4",
    category: "desire",
    intensity: 2,
    textAr: "إيه مجاملة مني بتأثر فيك أكتر من غيرها؟",
    textEn: "What kind of compliment from me affects you the most?",
    enabled: true,
  },
  {
    id: "truth_h5",
    category: "boundaries",
    intensity: 2,
    textAr: "في حاجة بتحب إني أسألك عنها بدل ما أفترض إنها مناسبة؟",
    textEn:
      "Is there something you'd rather I ask about instead of assuming it's okay?",
    enabled: true,
  },
  {
    id: "truth_h6",
    category: "desire",
    intensity: 2,
    textAr: "إيه حاجة رومانسية جريئة نفسك أعملها معاك أكتر؟",
    textEn: "What's one bolder romantic thing you'd like me to do more often?",
    enabled: true,
  },
  {
    id: "truth_h7",
    category: "connection",
    intensity: 2,
    textAr: "إيه اللي بيخليك تحس بثقة أكبر معايا في لحظة قريبة؟",
    textEn: "What makes you feel more confident with me in a close moment?",
    enabled: true,
  },
  {
    id: "truth_h8",
    category: "boundaries",
    intensity: 2,
    textAr: "إيه إشارة تحب نستخدمها لو احتجت نبطّأ أو نغيّر الجو؟",
    textEn:
      "What signal would you like us to use if you want to slow down or change the mood?",
    enabled: true,
  },
  {
    id: "truth_h9",
    category: "desire",
    intensity: 2,
    textAr: "إيه نوع مفاجأة خاصة ممكن تسعدك فعلًا؟",
    textEn: "What kind of private surprise would genuinely make you happy?",
    enabled: true,
  },
  {
    id: "truth_h10",
    category: "future",
    intensity: 2,
    textAr: "إيه حاجة نفسك نجربها في ليلة خاصة من غير ضغط ولا توقعات؟",
    textEn:
      "What's something you'd like us to try on a special night with no pressure or expectations?",
    enabled: true,
  },

  {
    id: "truth_a1",
    category: "boundaries",
    intensity: 3,
    textAr: "إيه مستوى الجرأة اللي مريح لك الليلة فعلًا؟",
    textEn:
      "What level of boldness genuinely feels comfortable for you tonight?",
    enabled: true,
  },
  {
    id: "truth_a2",
    category: "desire",
    intensity: 3,
    textAr: "إيه رغبة حميمة نفسك تطلبها مني بصراحة أكتر؟",
    textEn: "What's an intimate wish you'd like to ask me for more openly?",
    enabled: true,
  },
  {
    id: "truth_a3",
    category: "boundaries",
    intensity: 3,
    textAr:
      "هل في حاجة تحب تكون خارج اختيارات الليلة حتى لو كانت مناسبة قبل كده؟",
    textEn:
      "Is there anything you'd rather keep off tonight's menu even if it was okay before?",
    enabled: true,
  },
  {
    id: "truth_a4",
    category: "desire",
    intensity: 3,
    textAr: "إيه أكتر نوع من المبادرة بيننا بيشدك في ليلة جريئة؟",
    textEn: "What kind of initiation draws you in most on a bolder night?",
    enabled: true,
  },
  {
    id: "truth_a5",
    category: "connection",
    intensity: 3,
    textAr: "إيه اللي يخليك تحس بالأمان والثقة لما تكون الليلة أكثر جرأة؟",
    textEn: "What helps you feel safe and trusting when the night gets bolder?",
    enabled: true,
  },
  {
    id: "truth_a6",
    category: "desire",
    intensity: 3,
    textAr: "هل تحب تكون الليلة عفوية أكتر ولا فيها اتفاق واضح قبل كل خطوة؟",
    textEn:
      "Would you rather tonight feel more spontaneous or have a clear check-in before each step?",
    enabled: true,
  },
  {
    id: "truth_a7",
    category: "boundaries",
    intensity: 3,
    textAr: "إيه طريقة توقف أو تغيير تحبها تكون واضحة بيننا من غير إحراج؟",
    textEn:
      "What way of stopping or changing direction would feel clearest and easiest between us?",
    enabled: true,
  },
  {
    id: "truth_a8",
    category: "desire",
    intensity: 3,
    textAr: "إيه حاجة نفسك تسمعني أقولها لك في لحظة حميمة؟",
    textEn: "What's something you'd like to hear me say in an intimate moment?",
    enabled: true,
  },
  {
    id: "truth_a9",
    category: "future",
    intensity: 3,
    textAr: "إيه تجربة حميمة تتمنى نتكلم عنها الأول قبل ما نقرر نجربها؟",
    textEn:
      "What intimate experience would you like us to talk through before deciding whether to try it?",
    enabled: true,
  },
  {
    id: "truth_a10",
    category: "connection",
    intensity: 3,
    textAr: "بعد ليلة جريئة، إيه نوع اهتمام أو هدوء تحب يكون بيننا؟",
    textEn:
      "After a bolder night, what kind of care or quiet time do you like between us?",
    enabled: true,
  },
];

const INTIMATE_TRUTH_QUESTIONS: TruthQuestion[] = INTIMATE_QUESTION_SEEDS.map(
  (seed, index) => ({
    id: `truth_intimate_${String(index + 1).padStart(3, "0")}`,
    category:
      seed.bank === "boundary"
        ? "boundaries"
        : seed.bank === "aftercare"
          ? "connection"
          : seed.bank === "place"
            ? "future"
            : "desire",
    intensity: seed.intensity,
    textAr: seed.ar,
    textEn: seed.en,
    enabled: true,
  }),
);

/** The original 30 Truth prompts plus the 100-question intimate library. */
export const TRUTH_QUESTIONS: TruthQuestion[] = [
  ...BASE_TRUTH_QUESTIONS,
  ...INTIMATE_TRUTH_QUESTIONS,
];

let managedTruthQuestions: TruthQuestion[] = [];

export function replaceManagedTruthQuestions(items: TruthQuestion[]): void {
  managedTruthQuestions = items.filter((item) => item.id.startsWith("managed:"));
}

const tag = (items: TruthQuestion[], source: string) =>
  items.map((item) => ({ ...item, source: item.source ?? source }));

export function allTruthQuestions(): TruthQuestion[] {
  return [
    ...tag(TRUTH_QUESTIONS, "AFTER HOURS"),
    ...tag(OPEN_SOURCE_TRUTH_QUESTIONS, "couple-stark + deep-talk-couples · MIT"),
    ...tag(OPEN_SOURCE_PACK2_TRUTH_QUESTIONS, "SPICE + Free Couple Games + busybar + qiaeru + dekadem"),
    ...tag(ORIGINAL_PACK3_TRUTH_QUESTIONS, "AFTER HOURS"),
    ...tag(OPEN_SOURCE_PACK4_TRUTH_QUESTIONS, "المصادر المفتوحة — الحزمة 4"),
    ...managedTruthQuestions,
  ];
}

function randomIndex(max: number) {
  if (max <= 1) return 0;
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    return (values[0] ?? 0) % max;
  }
  return Math.floor(Math.random() * max);
}

export function selectTruthQuestion(
  level: GameLevel,
  excludedIds: string[],
): TruthQuestion | null {
  const allowed = LEVEL_INTENSITY[level];
  const eligible = allTruthQuestions().filter(
    (q) => q.enabled && allowed.includes(q.intensity),
  );
  if (!eligible.length) return null;
  const fresh = eligible.filter((q) => !excludedIds.includes(q.id));
  const pool = fresh.length ? fresh : eligible;
  return pool[randomIndex(pool.length)] ?? null;
}

export function getTruthQuestionById(id: string): TruthQuestion | undefined {
  return allTruthQuestions().find((q) => q.id === id);
}

export function truthText(question: TruthQuestion, lang: "ar" | "en") {
  return lang === "ar" ? question.textAr : question.textEn;
}
