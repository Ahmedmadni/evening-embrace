import { loadCommandDeckState } from "./commandDeck";
import { DARES, DARE_CATEGORY_PREFERENCE_MAP } from "./dares";
import { activePositionIds } from "./positionDeck";
import type { AppState, GameLevel } from "./types";

export type LocalSharedGameId =
  | "secret_sequence"
  | "midnight_draft"
  | "intimacy_sync"
  | "secret_auction"
  | "the_deal"
  | "chain_reaction"
  | "midnight_memory"
  | "double_or_nothing"
  | "crossroads"
  | "the_vault"
  | "midnight_heist";
export type LocalSharedItemKind =
  "position" | "dare" | "command" | "private_card" | "know_me" | "dice";

export interface LocalSharedItem {
  key: string;
  id: string;
  kind: LocalSharedItemKind;
  textAr: string;
  textEn: string;
  imageUrl?: string;
  value: number;
  options?: string[];
  intensity?: 1 | 2 | 3;
  preferenceIds?: string[];
}

export const LOCAL_SHARED_CONSENT = {
  executionConsent: false,
  passPenalty: 0,
  outcomes: ["accept", "change", "soft_pass"] as const,
};

const LEVEL_MAX: Record<GameLevel, number> = {
  romantic: 1,
  hot: 2,
  after_hours: 3,
};
const COMMAND_LEVEL: Record<string, number> = {
  romantic: 1,
  bold: 2,
  very_bold: 3,
};

interface LocalGameContentDesign {
  leadAr: string;
  leadEn: string;
  subjects: readonly (readonly [string, string])[];
  mechanicAr: readonly string[];
  mechanicEn: readonly string[];
  romanticPreferenceIds: string[];
  kind: LocalSharedItemKind;
}

const LOCAL_GAME_CONTENT: Record<LocalSharedGameId, LocalGameContentDesign> = {
  secret_sequence: {
    leadAr: "رتّبوا في السر تسلسل",
    leadEn: "Secretly order a sequence of",
    subjects: [
      ["3 قبلات مختلفة", "three different kisses"],
      ["همسة ثم حضن ثم بوسة", "a whisper, hug, then kiss"],
      ["ثلاث مكافآت سريعة", "three quick rewards"],
      ["أماكن القبلات المفضلة", "favorite kissing spots"],
      ["درجات القرب", "levels of closeness"],
      ["مين يبدأ ومين يكمل", "who starts and who continues"],
      ["اللمس والتدليك والقبلات", "touch, massage, and kisses"],
      ["إشارات البطء والتوقف", "slow-down and stop signals"],
      ["مفاجآت اللفة القادمة", "next-turn surprises"],
      ["نهاية هادية للجولة", "a calm round ending"],
    ],
    mechanicAr: [
      "من الأقرب للأجرأ",
      "واكشفوا أول خطوة فقط",
      "ثم بدّلوا ترتيب خطوتين",
      "وخمنوا ترتيب بعض",
      "مع خانة سرية واحدة",
      "واحذفوا خطوة بالاتفاق",
      "واختاروا البداية في السر",
      "وخليوا الثالثة مفاجأة",
      "مع إعادة ترتيب واحدة",
      "ولا ينفذ شيء قبل الاتفاق",
    ],
    mechanicEn: [
      "from closest to boldest",
      "and reveal only step one",
      "then swap two steps",
      "and guess each other's order",
      "with one hidden slot",
      "and jointly remove one step",
      "and choose the start secretly",
      "keeping the third a surprise",
      "with one reorder",
      "with agreement before any action",
    ],
    romanticPreferenceIds: ["light_dares", "surprise_round"],
    kind: "command",
  },
  midnight_draft: {
    leadAr: "اختاروا كارت مكافأة عن",
    leadEn: "Draft a reward card about",
    subjects: [
      ["قبلة قصيرة", "a short kiss"],
      ["حضن قريب", "a close hug"],
      ["تدليك سريع", "a quick massage"],
      ["همسة خاصة", "a private whisper"],
      ["قبلة رقبة", "a neck kiss"],
      ["لمسة يحدد مكانها الشريك", "a partner-guided touch"],
      ["مبادرة الفائز", "the winner initiating"],
      ["اختيار الطرف الآخر", "the other partner choosing"],
      ["مكافأة متبادلة", "a shared reward"],
      ["مفاجأة فورية", "an immediate surprise"],
    ],
    mechanicAr: [
      "واحتفظوا به للنتيجة",
      "ومرروا كارتًا للطرف الآخر",
      "واختاروا من 3 كروت",
      "مع حق تبديل واحد",
      "والأندر يساوي نقاطًا أكثر",
      "من غير كشف الاختيار",
      "ثم اكشفوا معًا",
      "واستبعدوا كارتًا",
      "والفائز يختار الترتيب",
      "والرفض بلا عقوبة",
    ],
    mechanicEn: [
      "and keep it for the result",
      "and pass one card",
      "choosing from three",
      "with one swap",
      "with rarer cards worth more",
      "without revealing the pick",
      "then reveal together",
      "and discard one card",
      "with the winner ordering them",
      "with penalty-free refusal",
    ],
    romanticPreferenceIds: ["light_dares", "surprise_round"],
    kind: "private_card",
  },
  intimacy_sync: {
    leadAr: "اختاروا في السر إجابتكم عن",
    leadEn: "Secretly match your answer about",
    subjects: [
      ["نوع البوسة الآن", "the kind of kiss now"],
      ["مكان التدليك المفضل", "a favorite massage spot"],
      ["مين يبدأ القرب", "who initiates closeness"],
      ["السرعة المريحة", "a comfortable pace"],
      ["الكلمة اللي تشعل المود", "a mood-setting word"],
      ["مكان اللمسة المفضلة", "a favorite touch spot"],
      ["مدة المكافأة", "reward duration"],
      ["الهدوء ولا الجرأة", "calm or bold"],
      ["عيون مفتوحة ولا مغمضة", "eyes open or closed"],
      ["قبلة ولا تدليك", "kiss or massage"],
    ],
    mechanicAr: [
      "واكشفوا في نفس اللحظة",
      "من اختيارين واضحين",
      "من غير ما تلمّحوا",
      "واحسبوا التطابق فقط",
      "ثم بدّلوا الأدوار",
      "مع فرصة تغيير",
      "في خمس ثواني",
      "واشرحوا السبب بعد الكشف",
      "والاختلاف يفتح اختيارًا جديدًا",
      "والتنفيذ يحتاج موافقة جديدة",
    ],
    mechanicEn: [
      "and reveal together",
      "from two clear choices",
      "without hints",
      "scoring only the match",
      "then swap roles",
      "with a change option",
      "within five seconds",
      "and explain after revealing",
      "with a mismatch opening a new choice",
      "with fresh consent before action",
    ],
    romanticPreferenceIds: ["guess_partner", "deep_questions"],
    kind: "know_me",
  },
  secret_auction: {
    leadAr: "زايدوا بنقطكم على مكافأة",
    leadEn: "Bid your points on a reward of",
    subjects: [
      ["قبلة طويلة", "a long kiss"],
      ["تدليك كتفين", "a shoulder massage"],
      ["اختيار مكان القبلة", "choosing a kiss spot"],
      ["التحكم في الرمية القادمة", "controlling the next roll"],
      ["همسة جريئة", "a bold whisper"],
      ["تدليك الفخذين", "a thigh massage"],
      ["اختيار سرعة القرب", "choosing the pace"],
      ["مفاجأة خاصة", "a private surprise"],
      ["دور قيادة كامل", "a full lead turn"],
      ["مكافأة مضاعفة", "a doubled reward"],
    ],
    mechanicAr: [
      "بعطاء سري",
      "وبحد أقصى 20 نقطة",
      "مع تعادل يعيد المزاد",
      "والخاسر يحتفظ بنقطه",
      "من غير كشف الرصيد",
      "في جولة واحدة",
      "مع إمكانية الانسحاب",
      "والفائز يدفع فقط",
      "مع مزايدة أخيرة",
      "ولا تنفيذ قبل قبول الطرف الآخر",
    ],
    mechanicEn: [
      "with a secret bid",
      "capped at 20 points",
      "with ties replayed",
      "with the loser keeping points",
      "without revealing balances",
      "in one round",
      "with a withdraw option",
      "where only the winner pays",
      "with one final raise",
      "with consent before action",
    ],
    romanticPreferenceIds: ["winner_command", "light_dares"],
    kind: "command",
  },
  the_deal: {
    leadAr: "اعرضوا صفقة سريعة تخص",
    leadEn: "Offer a quick deal about",
    subjects: [
      ["بوسة مقابل تدليك", "a kiss for a massage"],
      ["اختيار المكافأة", "choosing the reward"],
      ["مين يبدأ", "who starts"],
      ["مدة القرب", "how long closeness lasts"],
      ["تبديل الأدوار", "swapping roles"],
      ["قبلة في مكان مختار", "a kiss on a chosen spot"],
      ["لمسة مقابل همسة", "a touch for a whisper"],
      ["مكافأتين قصيرتين", "two short rewards"],
      ["حق الاختيار في الجولة", "choice rights this round"],
      ["مفاجأة متفق عليها", "an agreed surprise"],
    ],
    mechanicAr: [
      "بقبول أو تعديل",
      "مع عرض مضاد واحد",
      "في 20 ثانية",
      "من غير ضغط",
      "والسكوت مش موافقة",
      "مع حق الإلغاء",
      "ثم بدّلوا صاحب العرض",
      "واكتبوا الشروط بوضوح",
      "ونفذوا الجزء المقبول فقط",
      "والتمرير بلا خصم",
    ],
    mechanicEn: [
      "with accept or revise",
      "with one counteroffer",
      "within 20 seconds",
      "without pressure",
      "where silence is not consent",
      "with a cancel option",
      "then swap the proposer",
      "with clear terms",
      "performing only the accepted part",
      "with penalty-free passing",
    ],
    romanticPreferenceIds: ["partner_pick", "light_dares"],
    kind: "command",
  },
  chain_reaction: {
    leadAr: "كمّلوا سلسلة تبدأ بـ",
    leadEn: "Continue a chain starting with",
    subjects: [
      ["نظرة ثم بوسة", "a look then a kiss"],
      ["لمسة ثم همسة", "a touch then a whisper"],
      ["حضن ثم تدليك", "a hug then a massage"],
      ["قبلة رقبة ثم اختيار", "a neck kiss then a choice"],
      ["مجاملة ثم قرب", "a compliment then closeness"],
      ["تدليك ثم قبلة", "a massage then a kiss"],
      ["اختيار سري ثم كشف", "a secret choice then reveal"],
      ["رمية ثم مكافأة", "a roll then reward"],
      ["خطوتين لكل طرف", "two steps per partner"],
      ["نهاية يختارها الفائز", "an ending chosen by the winner"],
    ],
    mechanicAr: [
      "وكل طرف يضيف خطوة",
      "من غير تكرار",
      "مع حفظ الترتيب",
      "والخطأ يعيد الوحدة فقط",
      "حتى خمس وحدات",
      "مع مضاعف للتطابق",
      "ويمكن التوقف بعد أي وحدة",
      "مع اختيار سري",
      "ثم نفذوا المقبول فقط",
      "والتمرير لا يكسر السلسلة",
    ],
    mechanicEn: [
      "with each partner adding a step",
      "without repetition",
      "remembering the order",
      "where a miss only resets the unit",
      "up to five units",
      "with a match multiplier",
      "with stopping after any unit",
      "with a secret choice",
      "then doing only accepted steps",
      "where passing keeps the chain",
    ],
    romanticPreferenceIds: ["light_dares", "guess_partner"],
    kind: "know_me",
  },
  midnight_memory: {
    leadAr: "طابقوا كارتين يمثلوا",
    leadEn: "Match two cards representing",
    subjects: [
      ["نوع قبلة", "a kiss type"],
      ["مكان تدليك", "a massage spot"],
      ["إشارة توقف", "a stop signal"],
      ["اختيار رومانسي", "a romantic choice"],
      ["همسة مفضلة", "a favorite whisper"],
      ["مكان لمسة", "a touch spot"],
      ["دور المبادرة", "the initiating role"],
      ["مدة قصيرة", "a short duration"],
      ["مكافأة الليلة", "tonight's reward"],
      ["اختيار مشترك", "a shared choice"],
    ],
    mechanicAr: [
      "وسط 12 كارت",
      "مع قلب كارتين فقط",
      "وتذكروا مكانهم",
      "والتطابق يحتفظ بالدور",
      "مع كروت قوة قليلة",
      "من غير صور متطابقة شكليًا",
      "والخطأ يبدّل الدور",
      "مع مكافأة للتتابع",
      "حتى جمع 4 أزواج",
      "ولا تنفذ المكافأة قبل قبولها",
    ],
    mechanicEn: [
      "among 12 cards",
      "flipping only two",
      "and remembering locations",
      "where a match keeps the turn",
      "with a few power cards",
      "without visually identical prompts",
      "where a miss swaps turns",
      "with a streak bonus",
      "until four pairs",
      "with consent before reward",
    ],
    romanticPreferenceIds: ["guess_partner", "deep_questions"],
    kind: "know_me",
  },
  double_or_nothing: {
    leadAr: "خاطروا بالمكافأة الحالية مقابل",
    leadEn: "Risk the current reward for",
    subjects: [
      ["ضعف مدة القبلة", "double kiss time"],
      ["ضعف مدة التدليك", "double massage time"],
      ["اختيار مكان المكافأة", "choosing the reward spot"],
      ["مكافأتين بدل واحدة", "two rewards instead of one"],
      ["دور إضافي", "an extra turn"],
      ["تحويل الاختيار للشريك", "giving the choice to the partner"],
      ["قبلة أجرأ", "a bolder kiss"],
      ["لمسة أطول", "a longer touch"],
      ["مفاجأة مخفية", "a hidden surprise"],
      ["جائزة نهائية أكبر", "a bigger final prize"],
    ],
    mechanicAr: [
      "برمية واحدة",
      "والفشل لا يخصم رصيدًا",
      "مع معرفة الاحتمال",
      "وقبول قبل الرمية",
      "مرة واحدة في الجولة",
      "مع فرصة انسحاب",
      "والنجاح على 4 أو أكثر",
      "ثم بدّلوا اللاعب",
      "مع إظهار النتيجة فورًا",
      "والجائزة تحتاج موافقة الطرفين",
    ],
    mechanicEn: [
      "on one roll",
      "with no balance loss on failure",
      "with visible odds",
      "accepted before rolling",
      "once per round",
      "with a withdraw option",
      "winning on four or more",
      "then switching player",
      "showing the result immediately",
      "with mutual reward consent",
    ],
    romanticPreferenceIds: ["mystery_card", "light_dares"],
    kind: "dice",
  },
  crossroads: {
    leadAr: "اختاروا طريق من اتنين بخصوص",
    leadEn: "Choose one of two paths about",
    subjects: [
      ["بوسة ولا تدليك", "kiss or massage"],
      ["الهدوء ولا الجرأة", "calm or bold"],
      ["مين يبدأ", "who starts"],
      ["قصير ولا طويل", "short or long"],
      ["مفاجأة ولا اختيار", "surprise or choice"],
      ["رقبة ولا شفايف", "neck or lips"],
      ["عيون مفتوحة ولا مغمضة", "eyes open or closed"],
      ["لمسة ولا همسة", "touch or whisper"],
      ["مع موسيقى ولا من غير", "music or silence"],
      ["دلوقتي ولا بعد الرمية", "now or after the roll"],
    ],
    mechanicAr: [
      "واختاروا في السر",
      "ثم اكشفوا معًا",
      "والتطابق يفتح المكافأة",
      "والاختلاف يفتح حل وسط",
      "في خمس ثواني",
      "من غير تلميحات",
      "مع حق تغيير الطريق",
      "ثم بدّلوا من يبدأ",
      "واشرحوا اختياركم",
      "ولا تنفيذ قبل اتفاق نهائي",
    ],
    mechanicEn: [
      "choosing secretly",
      "then revealing together",
      "where a match unlocks the reward",
      "and a mismatch opens a compromise",
      "within five seconds",
      "without hints",
      "with a path change",
      "then swapping who starts",
      "and explaining the choice",
      "with final consent before action",
    ],
    romanticPreferenceIds: ["guess_partner", "partner_pick"],
    kind: "know_me",
  },
  the_vault: {
    leadAr: "افتحوا شفرة من 4 أرقام مرتبطة بـ",
    leadEn: "Open a four-digit code linked to",
    subjects: [
      ["عدد أول لقاء", "a first-date number"],
      ["ترتيب أماكن القبلات", "an order of kiss spots"],
      ["مدد المكافآت", "reward durations"],
      ["أرقام يختارها كل طرف", "digits each partner chooses"],
      ["ترتيب رغبات الليلة", "tonight's wish order"],
      ["ذاكرة مشتركة", "a shared memory"],
      ["تفضيلين لكل طرف", "two preferences per partner"],
      ["إشارات سرية", "secret signals"],
      ["مراحل القرب", "closeness stages"],
      ["جائزة الخزنة", "the vault prize"],
    ],
    mechanicAr: [
      "كل طرف يشوف رقمين",
      "ومن غير ما الشاشة تكشف الباقي",
      "والطرف التاني يركّب الكود",
      "في ثلاث محاولات",
      "مع تلميح واحد",
      "وبتبديل الأدوار",
      "ومن غير خسارة عند الفشل",
      "مع حفظ الرقمين",
      "والفتح يحسب مرة واحدة",
      "والجائزة لا تظهر قبل الفتح",
    ],
    mechanicEn: [
      "with each partner seeing two digits",
      "without revealing the rest",
      "and the other combining the code",
      "in three attempts",
      "with one hint",
      "with swapped roles",
      "with no loss on failure",
      "after memorizing the digits",
      "counting each open once",
      "keeping the prize hidden until open",
    ],
    romanticPreferenceIds: ["deep_questions", "guess_partner"],
    kind: "know_me",
  },
  midnight_heist: {
    leadAr: "نفّذوا مهمة تعاونية هدفها",
    leadEn: "Complete a cooperative mission for",
    subjects: [
      ["سرقة كارت قبلة", "stealing a kiss card"],
      ["فك قفل مكافأة", "unlocking a reward"],
      ["تمرير إشارة سرية", "passing a secret signal"],
      ["اختيار طريق آمن", "choosing a safe route"],
      ["جمع ثلاث مفاتيح", "collecting three keys"],
      ["حماية جائزة الجولة", "protecting the round prize"],
      ["خداع الحارس", "distracting the guard"],
      ["حل تسلسل ليزر", "solving a laser sequence"],
      ["فتح الخزنة الأخيرة", "opening the final vault"],
      ["الهروب بالمكافأة", "escaping with the reward"],
    ],
    mechanicAr: [
      "بدور مرشد ومنفذ",
      "والمرشد وحده يرى الحل",
      "مع اختيار من 3",
      "في ثلاث محاولات",
      "والخطأ بلا خصم",
      "ثم بدّلوا الأدوار",
      "مع تلميح واحد",
      "ومن غير كشف الإجابة",
      "واجمعوا نقاط الفريق",
      "والجائزة تحتاج موافقة الطرفين",
    ],
    mechanicEn: [
      "with guide and operative roles",
      "where only the guide sees the solution",
      "with three choices",
      "in three attempts",
      "with no loss on a miss",
      "then swapping roles",
      "with one hint",
      "without revealing the answer",
      "collecting team points",
      "with mutual reward consent",
    ],
    romanticPreferenceIds: ["surprise_round", "light_dares"],
    kind: "command",
  },
};

const INTENSITY_LABELS = [
  ["لطيف", "gentle"],
  ["جريء", "bold"],
  ["خاص", "private"],
] as const;

/** 300 distinct prompts for every local two-player game. */
export function buildLocalSharedGameOptions(
  gameId: LocalSharedGameId,
): LocalSharedItem[] {
  const design = LOCAL_GAME_CONTENT[gameId];
  return Array.from({ length: 300 }, (_, index) => {
    const intensity = (Math.floor(index / 100) + 1) as 1 | 2 | 3;
    const subject = design.subjects[index % design.subjects.length]!;
    const mechanicIndex =
      Math.floor(index / design.subjects.length) % design.mechanicAr.length;
    const intensityLabel = INTENSITY_LABELS[intensity - 1]!;
    const preferenceIds =
      intensity === 1
        ? design.romanticPreferenceIds
        : intensity === 2
          ? ["bold_dares", "private_rewards"]
          : ["bold_dares", "private_rewards"];
    return {
      key: `game:${gameId}:${String(index + 1).padStart(3, "0")}`,
      id: `${gameId}_${String(index + 1).padStart(3, "0")}`,
      kind: design.kind,
      textAr: `${design.leadAr} ${subject[0]} — ${design.mechanicAr[mechanicIndex]} (${intensityLabel[0]}).`,
      textEn: `${design.leadEn} ${subject[1]} — ${design.mechanicEn[mechanicIndex]} (${intensityLabel[1]}).`,
      value: intensity * 10,
      options: [subject[0], design.mechanicAr[mechanicIndex]!],
      intensity,
      preferenceIds,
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
export function buildLocalSharedGamePool(
  state: AppState,
  gameId?: LocalSharedGameId,
): LocalSharedItem[] {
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
    const mutuallyEligible = DARE_CATEGORY_PREFERENCE_MAP[dare.category].some(
      (id) => mutual.has(id),
    );
    if (!dare.enabled || dare.intensity > maxIntensity || !mutuallyEligible)
      continue;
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
      if (
        !command.active ||
        (COMMAND_LEVEL[command.intensity] ?? 99) > maxIntensity
      )
        continue;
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
    )
      continue;
    items.push({
      key: `private:${card.id}`,
      id: card.id,
      kind: "private_card",
      textAr: card.short_description
        ? `${card.title} — ${card.short_description}`
        : card.title,
      textEn: card.short_description
        ? `${card.title} — ${card.short_description}`
        : card.title,
      value: LEVEL_MAX[card.intensity] * 10,
    });
  }

  if (!gameId) return items;
  const designed = buildLocalSharedGameOptions(gameId).filter((item) => {
    const intensity = item.intensity ?? 1;
    if (intensity > maxIntensity) return false;
    const ids = item.preferenceIds ?? [];
    return intensity === 3
      ? ids.every((id) => mutual.has(id))
      : ids.some((id) => mutual.has(id));
  });
  return [...designed, ...items];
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
