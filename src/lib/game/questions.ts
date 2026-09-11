import type { GameLevel } from "./types";
import {
  INTIMATE_QUESTION_SEEDS,
  type IntimateAnswerBank,
} from "./intimateQuestionSeeds";

/**
 * KNOW ME — question library and pure selection helpers.
 * No React, no storage: deterministic-enough helpers only (randomness goes
 * through the same crypto-backed randomInt as the board engine).
 */

export type QuestionType = "free_answer" | "preference_choice" | "this_or_that";

export type QuestionCategory =
  | "romance"
  | "memories"
  | "preferences"
  | "personality"
  | "fun"
  | "private"
  | "couple"
  | "surprise";

export type QuestionIntensity = 1 | 2 | 3;

export interface Question {
  id: string;
  type: QuestionType;
  category: QuestionCategory;
  intensity: QuestionIntensity;
  promptAr: string;
  promptEn: string;
  /** preference_choice / this_or_that only — fixed, ordered option sets. */
  optionsAr?: string[];
  optionsEn?: string[];
  /** free_answer only — candidate wrong answers used to build the guess grid. */
  distractorPoolAr?: string[];
  distractorPoolEn?: string[];
  enabled: boolean;
}

/** Session game level → allowed question intensities. */
const LEVEL_INTENSITY: Record<GameLevel, QuestionIntensity[]> = {
  romantic: [1],
  hot: [1, 2],
  after_hours: [1, 2, 3],
};

/* ------------------------------------------------------------- randomness */

function randomInt(max: number) {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] ?? 0) % max;
  }
  return Math.floor(Math.random() * max);
}

function shuffle<T>(arr: T[]): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

/* ------------------------------------------------------------------ library */

const BASE_QUESTIONS: Question[] = [
  /* ------------------------------------------------------- Romantic (1) */
  {
    id: "rom_free_dream_date",
    type: "free_answer",
    category: "romance",
    intensity: 1,
    promptAr: "ما نوع الموعد المفضل لديك؟",
    promptEn: "What's your favorite kind of date?",
    distractorPoolAr: [
      "العشاء في البيت",
      "مطعم فاخر",
      "رحلة مفاجئة",
      "مشاهدة فيلم",
      "المشي ليلًا",
      "قهوة خارجية",
    ],
    distractorPoolEn: [
      "A quiet dinner at home",
      "A fancy restaurant",
      "A surprise trip",
      "Watching a movie",
      "A night walk",
      "Coffee out",
    ],
    enabled: true,
  },
  {
    id: "rom_free_close_feeling",
    type: "free_answer",
    category: "couple",
    intensity: 1,
    promptAr: "ما الشيء الذي يجعلك تشعر بالقرب أكثر من شريكك؟",
    promptEn: "What makes you feel closest to your partner?",
    distractorPoolAr: [
      "حديث هادئ قبل النوم",
      "لمسة يد بسيطة",
      "أن نضحك معًا",
      "احتضان طويل",
      "أن يسألني عن يومي",
      "وقت هادئ بلا هواتف",
    ],
    distractorPoolEn: [
      "A quiet chat before bed",
      "A simple touch of the hand",
      "Laughing together",
      "A long hug",
      "Being asked about my day",
      "Quiet time with no phones",
    ],
    enabled: true,
  },
  {
    id: "rom_free_small_gesture",
    type: "free_answer",
    category: "romance",
    intensity: 1,
    promptAr: "أي تصرف صغير مني يسعدك أكثر؟",
    promptEn: "What small thing I do makes you happiest?",
    distractorPoolAr: [
      "أن تحضّر لي القهوة",
      "أن ترسل لي رسالة بدون سبب",
      "أن تتذكر تفاصيل صغيرة",
      "أن تحتضنني من الخلف",
      "أن تمدحني أمام الآخرين",
      "أن تخصص وقتًا لي",
    ],
    distractorPoolEn: [
      "Making me coffee",
      "Texting me for no reason",
      "Remembering small details",
      "Hugging me from behind",
      "Complimenting me in front of others",
      "Making time just for me",
    ],
    enabled: true,
  },
  {
    id: "rom_free_song",
    type: "free_answer",
    category: "memories",
    intensity: 1,
    promptAr: "ما الأغنية التي تذكّرك بنا؟",
    promptEn: "What song reminds you of us?",
    distractorPoolAr: [
      "أغنية أول لقاء",
      "أغنية كانت تُذاع في السيارة",
      "أغنية الفرح",
      "أغنية سمعناها في رحلة",
      "أغنية عزيزة على أحدنا",
      "أغنية سمعناها بالصدفة",
    ],
    distractorPoolEn: [
      "The song from our first meeting",
      "The one that played in the car",
      "Our wedding song",
      "A song from a trip",
      "A song one of us loves",
      "One we heard by chance",
    ],
    enabled: true,
  },
  {
    id: "rom_pref_relax_style",
    type: "preference_choice",
    category: "preferences",
    intensity: 1,
    promptAr: "كيف تفضل أن تسترخي معي في نهاية يوم طويل؟",
    promptEn: "How do you prefer to unwind with me after a long day?",
    optionsAr: [
      "نشاهد شيئًا معًا",
      "نتحدث بهدوء",
      "نطلب طعامًا ونجلس",
      "نمشي قليلًا",
    ],
    optionsEn: [
      "Watch something together",
      "Talk quietly",
      "Order food and relax",
      "Take a short walk",
    ],
    enabled: true,
  },
  {
    id: "rom_pref_love_language",
    type: "preference_choice",
    category: "personality",
    intensity: 1,
    promptAr: "ما الذي يشعرك بالحب أكثر؟",
    promptEn: "What makes you feel most loved?",
    optionsAr: [
      "الكلمات اللطيفة",
      "الأفعال الصغيرة",
      "الوقت المشترك",
      "اللمسة الحانية",
    ],
    optionsEn: [
      "Kind words",
      "Small actions",
      "Quality time",
      "A gentle touch",
    ],
    enabled: true,
  },
  {
    id: "rom_pref_memory_place",
    type: "preference_choice",
    category: "memories",
    intensity: 1,
    promptAr: "أي مكان يذكّرك بأجمل لحظاتنا؟",
    promptEn: "Which place reminds you of our best moments?",
    optionsAr: [
      "أول مكان التقينا فيه",
      "أول رحلة معًا",
      "البيت",
      "مكان لا ينساه أحد",
    ],
    optionsEn: [
      "Where we first met",
      "Our first trip",
      "Home",
      "A place neither forgets",
    ],
    enabled: true,
  },
  {
    id: "rom_pref_compliment",
    type: "preference_choice",
    category: "romance",
    intensity: 1,
    promptAr: "أي نوع من المجاملات يلامس قلبك أكثر؟",
    promptEn: "Which kind of compliment touches you most?",
    optionsAr: ["عن مظهري", "عن شخصيتي", "عن طريقة تفكيري", "عن كيف أعاملك"],
    optionsEn: [
      "About my looks",
      "About my personality",
      "About how I think",
      "About how I treat you",
    ],
    enabled: true,
  },
  {
    id: "rom_pref_ideal_evening",
    type: "preference_choice",
    category: "couple",
    intensity: 1,
    promptAr: "ما نوع الأمسية التي تتمناها معي هذا الأسبوع؟",
    promptEn: "What kind of evening with me would you want this week?",
    optionsAr: ["أمسية هادئة", "خروج بسيط", "طبخ معًا", "ليلة أفلام"],
    optionsEn: [
      "A quiet evening",
      "A simple outing",
      "Cooking together",
      "Movie night",
    ],
    enabled: true,
  },
  {
    id: "rom_tot_home_out",
    type: "this_or_that",
    category: "couple",
    intensity: 1,
    promptAr: "عشاء هادئ في المنزل أم خروج بسيط؟",
    promptEn: "A quiet dinner at home or a simple outing?",
    optionsAr: ["عشاء هادئ في المنزل", "خروج بسيط"],
    optionsEn: ["A quiet dinner at home", "A simple outing"],
    enabled: true,
  },
  {
    id: "rom_tot_talk_silence",
    type: "this_or_that",
    category: "personality",
    intensity: 1,
    promptAr: "حديث طويل أم صمت مريح بجانبي؟",
    promptEn: "A long talk or comfortable silence beside me?",
    optionsAr: ["حديث طويل", "صمت مريح"],
    optionsEn: ["A long talk", "Comfortable silence"],
    enabled: true,
  },
  {
    id: "rom_tot_morning_night",
    type: "this_or_that",
    category: "fun",
    intensity: 1,
    promptAr: "صباح هادئ معًا أم سهرة ليلية؟",
    promptEn: "A quiet morning together or a late-night hangout?",
    optionsAr: ["صباح هادئ معًا", "سهرة ليلية"],
    optionsEn: ["A quiet morning together", "A late-night hangout"],
    enabled: true,
  },

  /* ------------------------------------------------------------- Hot (2) */
  {
    id: "hot_free_night_vibe",
    type: "free_answer",
    category: "fun",
    intensity: 2,
    promptAr: "ما نوع الأجواء التي تجعلك أكثر حماسًا لليلة خاصة؟",
    promptEn: "What atmosphere gets you most excited for a special night?",
    distractorPoolAr: [
      "إضاءة خافتة وموسيقى هادئة",
      "شموع وعطر مميز",
      "مفاجأة غير متوقعة",
      "جو مرح وضحك",
      "هدوء تام بلا مقاطعات",
      "لباس أنيق لكلينا",
    ],
    distractorPoolEn: [
      "Dim lights and soft music",
      "Candles and a favorite scent",
      "An unexpected surprise",
      "A playful, laughing vibe",
      "Total quiet, no interruptions",
      "Both of us dressed up",
    ],
    enabled: true,
  },
  {
    id: "hot_free_flirt_style",
    type: "free_answer",
    category: "private",
    intensity: 2,
    promptAr: "ما الطريقة المفضلة لديك لجذب انتباهي؟",
    promptEn: "What's your favorite way to catch my attention?",
    distractorPoolAr: [
      "نظرة مباشرة وابتسامة",
      "رسالة مغازلة بسيطة",
      "لمسة عابرة",
      "كلمة هامسة في أذني",
      "مفاجأة صغيرة",
      "أن أرتدي شيئًا يعجبك",
    ],
    distractorPoolEn: [
      "A direct look and a smile",
      "A playful text",
      "A brief touch",
      "A whispered word",
      "A small surprise",
      "Wearing something you like",
    ],
    enabled: true,
  },
  {
    id: "hot_free_ideal_gift",
    type: "free_answer",
    category: "private",
    intensity: 2,
    promptAr: "ما أكثر هدية شخصية تتمنى أن أفاجئك بها؟",
    promptEn: "What's the most personal surprise you'd love from me?",
    distractorPoolAr: [
      "رسالة مكتوبة بخط اليد",
      "أمسية خاصة مخطط لها",
      "شيء يذكّرنا بذكرى",
      "وقت كامل بدوني مقاطعات",
      "هدية بسيطة لكنها مدروسة",
      "مفاجأة في مكان نحبه",
    ],
    distractorPoolEn: [
      "A handwritten letter",
      "A planned private evening",
      "Something tied to a memory",
      "Uninterrupted time together",
      "A small but thoughtful gift",
      "A surprise at a place we love",
    ],
    enabled: true,
  },
  {
    id: "hot_free_secret_wish",
    type: "free_answer",
    category: "private",
    intensity: 2,
    promptAr: "ما الشيء الذي تتمنى أن أجرؤ على فعله أكثر؟",
    promptEn: "What do you wish I'd be bolder about?",
    distractorPoolAr: [
      "أن أبادر أكثر",
      "أن أعبّر عن مشاعري بصوت أعلى",
      "أن أخطط لمفاجآت",
      "أن أطلب ما أريده بوضوح",
      "أن أكون عفويًا أكثر",
      "أن أثق بنفسي أكثر أمامك",
    ],
    distractorPoolEn: [
      "Take the first step more",
      "Say my feelings out loud",
      "Plan more surprises",
      "Ask clearly for what I want",
      "Be more spontaneous",
      "Be more confident around you",
    ],
    enabled: true,
  },
  {
    id: "hot_pref_night_start",
    type: "preference_choice",
    category: "private",
    intensity: 2,
    promptAr: "هل تحب أن يبدأ أحدكما الليلة أم تأتي الأمور بشكل عفوي؟",
    promptEn:
      "Do you like one of you to start the night, or let it happen naturally?",
    optionsAr: ["أحدنا يبدأ", "تأتي عفويًا", "حسب المزاج", "نخطط معًا"],
    optionsEn: [
      "One of us starts",
      "It happens naturally",
      "Depends on the mood",
      "We plan together",
    ],
    enabled: true,
  },
  {
    id: "hot_pref_surprise_planned",
    type: "preference_choice",
    category: "fun",
    intensity: 2,
    promptAr: "هل تفضل المفاجآت أم التخطيط؟",
    promptEn: "Do you prefer surprises or planning ahead?",
    optionsAr: [
      "مفاجآت دائمًا",
      "تخطيط دائمًا",
      "مزيج من الاثنين",
      "حسب المناسبة",
    ],
    optionsEn: [
      "Always surprises",
      "Always planned",
      "A mix of both",
      "Depends on the occasion",
    ],
    enabled: true,
  },
  {
    id: "hot_pref_attention_type",
    type: "preference_choice",
    category: "personality",
    intensity: 2,
    promptAr: "أي نوع من الاهتمام يشعرك بالرغبة أكثر؟",
    promptEn: "What kind of attention makes you feel most wanted?",
    optionsAr: ["كلمات مغازلة", "لمسات خفيفة", "نظرات معبّرة", "وقت خاص بيننا"],
    optionsEn: [
      "Flirty words",
      "Light touches",
      "Meaningful looks",
      "Private time together",
    ],
    enabled: true,
  },
  {
    id: "hot_pref_mood_setting",
    type: "preference_choice",
    category: "fun",
    intensity: 2,
    promptAr: "ما الذي يضبط مزاجك لليلة خاصة أكثر؟",
    promptEn: "What sets the mood for a special night the most?",
    optionsAr: ["الموسيقى", "الإضاءة", "الرائحة", "الحديث القريب"],
    optionsEn: ["Music", "Lighting", "Scent", "Close conversation"],
    enabled: true,
  },
  {
    id: "hot_pref_confidence",
    type: "preference_choice",
    category: "personality",
    intensity: 2,
    promptAr: "متى تشعر بأكبر قدر من الثقة معي؟",
    promptEn: "When do you feel most confident with me?",
    optionsAr: [
      "حين أثني عليك",
      "حين أبادر أنا",
      "حين نضحك معًا",
      "حين نكون وحدنا تمامًا",
    ],
    optionsEn: [
      "When I compliment you",
      "When I take the lead",
      "When we laugh together",
      "When we're completely alone",
    ],
    enabled: true,
  },
  {
    id: "hot_tot_lead_follow",
    type: "this_or_that",
    category: "private",
    intensity: 2,
    promptAr: "تحب أن تقود الموقف أم أن تُفاجأ به؟",
    promptEn: "Do you like to lead the moment or be surprised by it?",
    optionsAr: ["أقود أنا", "أُفاجأ به"],
    optionsEn: ["I lead", "I get surprised"],
    enabled: true,
  },
  {
    id: "hot_tot_words_touch",
    type: "this_or_that",
    category: "romance",
    intensity: 2,
    promptAr: "كلمات مغازلة أم لمسة صامتة؟",
    promptEn: "Flirty words or a silent touch?",
    optionsAr: ["كلمات مغازلة", "لمسة صامتة"],
    optionsEn: ["Flirty words", "A silent touch"],
    enabled: true,
  },
  {
    id: "hot_tot_dim_bright",
    type: "this_or_that",
    category: "fun",
    intensity: 2,
    promptAr: "إضاءة خافتة أم أضواء الشموع؟",
    promptEn: "Dim lighting or candlelight?",
    optionsAr: ["إضاءة خافتة", "أضواء الشموع"],
    optionsEn: ["Dim lighting", "Candlelight"],
    enabled: true,
  },

  /* ------------------------------------------------------- After Hours (3) */
  {
    id: "ah_free_decision_style",
    type: "free_answer",
    category: "private",
    intensity: 3,
    promptAr: "من تفضل أن يتخذ القرار الليلة، أنت أم شريكك؟",
    promptEn: "Who do you prefer makes the call tonight — you or your partner?",
    distractorPoolAr: [
      "أنا أقرر",
      "أنت تقرر",
      "نقرر معًا",
      "حسب المزاج",
      "من يبادر أولًا",
      "لا فرق لدي",
    ],
    distractorPoolEn: [
      "I decide",
      "You decide",
      "We decide together",
      "Depends on the mood",
      "Whoever moves first",
      "No preference",
    ],
    enabled: true,
  },
  {
    id: "ah_free_thrill",
    type: "free_answer",
    category: "private",
    intensity: 3,
    promptAr: "أيهما أكثر إثارة بالنسبة لك: المفاجأة أم التوقّع؟",
    promptEn: "Which excites you more: the surprise or the anticipation?",
    distractorPoolAr: [
      "المفاجأة نفسها",
      "لحظة التوقع والانتظار",
      "الاثنان معًا",
      "الغموض قبل المعرفة",
      "لحظة الكشف",
      "التخطيط له سرًا",
    ],
    distractorPoolEn: [
      "The surprise itself",
      "The moment of anticipation",
      "Both equally",
      "The mystery before knowing",
      "The reveal itself",
      "Secretly planning it",
    ],
    enabled: true,
  },
  {
    id: "ah_free_secret_signal",
    type: "free_answer",
    category: "couple",
    intensity: 3,
    promptAr: "ما الإشارة الخاصة التي تتمنى أن نتفق عليها لليالٍ كهذه؟",
    promptEn:
      "What private signal would you love us to agree on for nights like this?",
    distractorPoolAr: [
      "كلمة سرية بيننا",
      "نظرة معينة",
      "رسالة قصيرة متفق عليها",
      "لمسة معينة",
      "طريقة معينة للجلوس",
      "أغنية معينة تُشغّل",
    ],
    distractorPoolEn: [
      "A private code word",
      "A certain look",
      "An agreed short text",
      "A specific touch",
      "A particular way of sitting close",
      "A specific song playing",
    ],
    enabled: true,
  },
  {
    id: "ah_free_dream_night",
    type: "free_answer",
    category: "surprise",
    intensity: 3,
    promptAr: "لو استطعت تصميم ليلتنا المثالية بالكامل، كيف ستكون؟",
    promptEn:
      "If you could design our perfect night completely, what would it look like?",
    distractorPoolAr: [
      "هادئة وحميمية في المنزل",
      "مفاجأة خارج المنزل",
      "بلا خطة، عفوية تمامًا",
      "مخطط لها بالتفصيل",
      "بعيدًا عن كل الإلهاءات",
      "تنتهي بحديث طويل",
    ],
    distractorPoolEn: [
      "Quiet and intimate at home",
      "A surprise outside the house",
      "No plan, completely spontaneous",
      "Planned down to the detail",
      "Away from every distraction",
      "Ending with a long talk",
    ],
    enabled: true,
  },
  {
    id: "ah_pref_room_choice",
    type: "preference_choice",
    category: "private",
    intensity: 3,
    promptAr: "أي مكان في المنزل تفضل أن تكون فيه ليلة خاصة؟",
    promptEn: "Which spot in the house do you prefer for a special night?",
    optionsAr: ["غرفة النوم", "الصالة", "أي مكان هادئ", "لا يهم المكان"],
    optionsEn: [
      "The bedroom",
      "The living room",
      "Any quiet spot",
      "The place doesn't matter",
    ],
    enabled: true,
  },
  {
    id: "ah_pref_pace",
    type: "preference_choice",
    category: "personality",
    intensity: 3,
    promptAr: "أي وتيرة تفضلها لليلة خاصة؟",
    promptEn: "What pace do you prefer for a special night?",
    optionsAr: ["بطيئة وهادئة", "متدرجة", "عفوية وسريعة", "حسب اللحظة"],
    optionsEn: [
      "Slow and calm",
      "Gradual",
      "Spontaneous and quick",
      "Depends on the moment",
    ],
    enabled: true,
  },
  {
    id: "ah_pref_bold_or_calm",
    type: "preference_choice",
    category: "private",
    intensity: 3,
    promptAr: "هل تفضل أن تكون الليلة هادئة أم أكثر جرأة؟",
    promptEn: "Do you prefer the night to be quiet or bolder?",
    optionsAr: ["هادئة تمامًا", "جريئة قليلًا", "جريئة جدًا", "حسب مزاجنا"],
    optionsEn: [
      "Completely quiet",
      "A little bolder",
      "Very bold",
      "Depends on our mood",
    ],
    enabled: true,
  },
  {
    id: "ah_pref_who_decides",
    type: "preference_choice",
    category: "private",
    intensity: 3,
    promptAr: "هل تفضل أن تكون أنت صاحب القرار أم شريكك؟",
    promptEn: "Do you prefer to be the one who decides, or your partner?",
    optionsAr: ["أنا", "شريكي", "بالتناوب", "نقرر معًا"],
    optionsEn: ["Me", "My partner", "We take turns", "We decide together"],
    enabled: true,
  },
  {
    id: "ah_pref_ending",
    type: "preference_choice",
    category: "couple",
    intensity: 3,
    promptAr: "كيف تحب أن تنتهي ليلتنا الخاصة؟",
    promptEn: "How do you like our special night to end?",
    optionsAr: [
      "حديث هادئ قبل النوم",
      "احتضان طويل",
      "نوم مبكر بجانب بعض",
      "لا نريدها أن تنتهي",
    ],
    optionsEn: [
      "A quiet talk before sleep",
      "A long embrace",
      "Falling asleep close together",
      "Not wanting it to end",
    ],
    enabled: true,
  },
  {
    id: "ah_tot_quiet_bold",
    type: "this_or_that",
    category: "private",
    intensity: 3,
    promptAr: "هل تفضل أن تكون الليلة هادئة أم أكثر جرأة؟",
    promptEn: "Would you rather the night be quiet or bolder?",
    optionsAr: ["هادئة", "أكثر جرأة"],
    optionsEn: ["Quiet", "Bolder"],
    enabled: true,
  },
  {
    id: "ah_tot_decide_surprised",
    type: "this_or_that",
    category: "private",
    intensity: 3,
    promptAr: "تفضل أن تقرر أنت أم أن يقرر شريكك؟",
    promptEn: "Would you rather decide, or let your partner decide?",
    optionsAr: ["أقرر أنا", "يقرر شريكي"],
    optionsEn: ["I decide", "My partner decides"],
    enabled: true,
  },
  {
    id: "ah_tot_anticipation_surprise",
    type: "this_or_that",
    category: "surprise",
    intensity: 3,
    promptAr: "المفاجأة أم التوقّع أكثر إثارة بالنسبة لك؟",
    promptEn: "Is the surprise or the anticipation more exciting for you?",
    optionsAr: ["المفاجأة", "التوقّع"],
    optionsEn: ["The surprise", "The anticipation"],
    enabled: true,
  },
];

const QUESTION_TOPICS: {
  ar: string;
  en: string;
  category: QuestionCategory;
  intensity: QuestionIntensity;
}[] = [
  {
    ar: "خروجة مثالية",
    en: "an ideal date",
    category: "romance",
    intensity: 1,
  },
  {
    ar: "ذكرى بتضحّكك",
    en: "a memory that makes you laugh",
    category: "memories",
    intensity: 1,
  },
  {
    ar: "طريقة الاعتذار",
    en: "the best way to apologize",
    category: "personality",
    intensity: 1,
  },
  {
    ar: "هدية بسيطة",
    en: "a small gift",
    category: "preferences",
    intensity: 1,
  },
  {
    ar: "أكلة مفضلة",
    en: "a favorite meal",
    category: "preferences",
    intensity: 1,
  },
  {
    ar: "رحلة نفسنا نعملها",
    en: "a trip we want to take",
    category: "couple",
    intensity: 1,
  },
  {
    ar: "وقت هادي سوا",
    en: "quiet time together",
    category: "couple",
    intensity: 1,
  },
  {
    ar: "مفاجأة حلوة",
    en: "a sweet surprise",
    category: "surprise",
    intensity: 1,
  },
  {
    ar: "حاجة بتطمنك",
    en: "something that reassures you",
    category: "personality",
    intensity: 1,
  },
  {
    ar: "كلمة بتحب تسمعها",
    en: "words you love hearing",
    category: "romance",
    intensity: 1,
  },
  {
    ar: "عادة نفسنا نبدأها",
    en: "a habit we should start",
    category: "couple",
    intensity: 2,
  },
  {
    ar: "حاجة نفسك أفتكرها",
    en: "something you want me to remember",
    category: "memories",
    intensity: 2,
  },
  {
    ar: "أكتر وقت بتحس فيه بقربي",
    en: "when you feel closest to me",
    category: "romance",
    intensity: 2,
  },
  {
    ar: "طريقة نحل بيها خلاف",
    en: "how we should resolve a disagreement",
    category: "couple",
    intensity: 2,
  },
  {
    ar: "صفة بتحبها فيا",
    en: "a quality you love in me",
    category: "personality",
    intensity: 2,
  },
  { ar: "حلم مشترك", en: "a shared dream", category: "couple", intensity: 2 },
  {
    ar: "لحظة حسيت فيها بالفخر بيا",
    en: "a moment you felt proud of me",
    category: "memories",
    intensity: 2,
  },
  {
    ar: "نوع الدلع المفضل",
    en: "your favorite kind of affection",
    category: "private",
    intensity: 2,
  },
  {
    ar: "أجواء رومانسية مفضلة",
    en: "your favorite romantic mood",
    category: "private",
    intensity: 2,
  },
  {
    ar: "حدود مهمة بالنسبالك",
    en: "a boundary that matters to you",
    category: "private",
    intensity: 3,
  },
  {
    ar: "مفاجأة جريئة لكن مريحة",
    en: "a bold but comfortable surprise",
    category: "private",
    intensity: 3,
  },
  {
    ar: "اختيار تحب يكون بإيدك",
    en: "a choice you prefer to control",
    category: "private",
    intensity: 3,
  },
];

const QUESTION_FRAMES = [
  {
    ar: (topic: string) => `لو هنختار ${topic} دلوقتي، تتوقع اختياري يكون إيه؟`,
    en: (topic: string) =>
      `If we chose ${topic} now, what do you think I would pick?`,
  },
  {
    ar: (topic: string) => `إيه أول حاجة بتيجي في بالك لما أقول ${topic}؟`,
    en: (topic: string) => `What first comes to mind when I say ${topic}?`,
  },
  {
    ar: (topic: string) => `تفتكر أنا بفضّل إيه بخصوص ${topic}؟`,
    en: (topic: string) => `What do you think I prefer about ${topic}?`,
  },
  {
    ar: (topic: string) => `مين فينا فاهم التاني أكتر في موضوع ${topic}؟`,
    en: (topic: string) => `Who understands the other better about ${topic}?`,
  },
  {
    ar: (topic: string) =>
      `لو عندنا اختيارين في ${topic}، أميل للهادي ولا المفاجئ؟`,
    en: (topic: string) => `For ${topic}, would I lean calm or surprising?`,
  },
  {
    ar: (topic: string) => `إيه التفاصيل الصغيرة اللي تفرق معايا في ${topic}؟`,
    en: (topic: string) => `Which small detail matters most to me in ${topic}?`,
  },
  {
    ar: (topic: string) => `تقيّمني من 1 لـ10: قد إيه أنا واضح في ${topic}؟`,
    en: (topic: string) => `From 1 to 10, how clear am I about ${topic}?`,
  },
  {
    ar: (topic: string) => `لو هتفاجئني بحاجة تخص ${topic}، تختار إيه؟`,
    en: (topic: string) =>
      `If you surprised me with ${topic}, what would you choose?`,
  },
  {
    ar: (topic: string) => `إيه الاختيار اللي مستحيل أرفضه في ${topic}؟`,
    en: (topic: string) => `What choice would I never refuse about ${topic}?`,
  },
  {
    ar: (topic: string) => `هل ذوقنا قريب ولا مختلف في ${topic}؟`,
    en: (topic: string) =>
      `Are our tastes similar or different about ${topic}?`,
  },
  {
    ar: (topic: string) => `إيه إجابة شريكك المتوقعة عن ${topic}؟`,
    en: (topic: string) =>
      `What answer do you expect from your partner about ${topic}?`,
  },
  {
    ar: (topic: string) => `لو هنغيّر حاجة واحدة تخص ${topic}، تكون إيه؟`,
    en: (topic: string) =>
      `If we changed one thing about ${topic}, what would it be?`,
  },
];

const QUESTION_ANSWER_BANKS: Record<
  QuestionCategory,
  { ar: string[]; en: string[] }
> = {
  romance: {
    ar: [
      "بوسة وحضن",
      "كلام حلو",
      "وقت هادي سوا",
      "مفاجأة بسيطة",
      "اهتمام من غير طلب",
      "قرب ولمسات",
    ],
    en: [
      "A kiss and hug",
      "Sweet words",
      "Quiet time together",
      "A small surprise",
      "Unprompted care",
      "Closeness and touch",
    ],
  },
  memories: {
    ar: [
      "أول خروجة",
      "أول بوسة",
      "رحلة سوا",
      "موقف ضحكنا فيه",
      "لحظة دعم",
      "مفاجأة قديمة",
    ],
    en: [
      "Our first date",
      "Our first kiss",
      "A trip together",
      "A funny moment",
      "A supportive moment",
      "An old surprise",
    ],
  },
  preferences: {
    ar: ["الهادي", "المفاجئ", "في البيت", "برّه البيت", "مخطط له", "عفوي"],
    en: ["Calm", "Surprising", "At home", "Out", "Planned", "Spontaneous"],
  },
  personality: {
    ar: [
      "الكلام المباشر",
      "التصرف العملي",
      "وقت للهدوء",
      "حضن الأول",
      "مناقشة سريعة",
      "مساحة صغيرة",
    ],
    en: [
      "Direct words",
      "Practical action",
      "Quiet time",
      "A hug first",
      "A quick talk",
      "A little space",
    ],
  },
  fun: {
    ar: ["تحدي سريع", "لعبة تخمين", "منافسة", "رقصة", "مفاجأة", "ضحك وهزار"],
    en: [
      "A quick dare",
      "A guessing game",
      "Competition",
      "A dance",
      "A surprise",
      "Joking around",
    ],
  },
  private: {
    ar: [
      "بوسة طويلة",
      "قبلات رقبة",
      "تدليك قريب",
      "همس جريء",
      "لمسة باختيار الشريك",
      "الشريك يقود",
    ],
    en: [
      "A long kiss",
      "Neck kisses",
      "A close massage",
      "A bold whisper",
      "Partner-guided touch",
      "Partner leads",
    ],
  },
  couple: {
    ar: [
      "نتفق سوا",
      "واحد يبدأ",
      "نبدّل الأدوار",
      "نخطط الأول",
      "نجرب مرة",
      "نختار حل وسط",
    ],
    en: [
      "Agree together",
      "One starts",
      "Swap roles",
      "Plan first",
      "Try once",
      "Choose a compromise",
    ],
  },
  surprise: {
    ar: [
      "بوسة فجأة",
      "رسالة خاصة",
      "تدليك قصير",
      "اختيار مخفي",
      "همسة في الودن",
      "مكافأة صغيرة",
    ],
    en: [
      "A surprise kiss",
      "A private note",
      "A short massage",
      "A hidden choice",
      "A whisper",
      "A small reward",
    ],
  },
};

const GENERATED_QUESTIONS: Question[] = Array.from(
  { length: Math.max(0, 300 - BASE_QUESTIONS.length) },
  (_, index) => {
    const topic = QUESTION_TOPICS[index % QUESTION_TOPICS.length]!;
    const frame =
      QUESTION_FRAMES[
        Math.floor(index / QUESTION_TOPICS.length) % QUESTION_FRAMES.length
      ]!;
    const type: QuestionType =
      index % 3 === 0
        ? "this_or_that"
        : index % 3 === 1
          ? "preference_choice"
          : "free_answer";
    const answerBank = QUESTION_ANSWER_BANKS[topic.category];
    return {
      id: `expanded_question_${String(index + 1).padStart(3, "0")}`,
      type,
      category: topic.category,
      intensity: topic.intensity,
      promptAr: frame.ar(topic.ar),
      promptEn: frame.en(topic.en),
      ...(type === "free_answer"
        ? {
            distractorPoolAr: answerBank.ar,
            distractorPoolEn: answerBank.en,
          }
        : {
            optionsAr: answerBank.ar.slice(0, type === "this_or_that" ? 2 : 4),
            optionsEn: answerBank.en.slice(0, type === "this_or_that" ? 2 : 4),
          }),
      enabled: true,
    };
  },
);

const INTIMATE_ANSWER_BANKS: Record<
  IntimateAnswerBank,
  { ar: string[]; en: string[] }
> = {
  kiss: {
    ar: ["ببطء", "بحماس", "مع حضن", "حسب المود"],
    en: ["Slowly", "Passionately", "With a hug", "Follow the mood"],
  },
  touch: {
    ar: ["لمسة خفيفة", "تدليك", "توجيه باليد", "حسب اختيار الشريك"],
    en: ["A light touch", "Massage", "Hand guidance", "Partner chooses"],
  },
  lead: {
    ar: ["الزوج يبدأ", "الزوجة تبدأ", "بالتبادل", "نقرر وقتها"],
    en: ["Husband leads", "Wife leads", "Take turns", "Decide then"],
  },
  mood: {
    ar: ["كلام وهمس", "موسيقى", "إضاءة هادية", "قرب من غير كلام"],
    en: ["Words and whispers", "Music", "Soft lighting", "Quiet closeness"],
  },
  pace: {
    ar: ["قصير وسريع", "بطيء", "وقت محدد", "حسب الإحساس"],
    en: ["Quick", "Slow", "Timed", "Follow the feeling"],
  },
  oral: {
    ar: ["للزوج", "للزوجة", "بالتبادل", "مش الليلة"],
    en: ["For husband", "For wife", "Take turns", "Not tonight"],
  },
  aftercare: {
    ar: ["حضن", "كلام", "مياه وراحة", "هدوء ومساحة"],
    en: ["A hug", "Talking", "Water and rest", "Quiet space"],
  },
  boundary: {
    ar: ["اسأل الأول", "اتفاق عام", "إشارة واضحة", "مش مناسب الليلة"],
    en: ["Ask first", "General agreement", "Clear signal", "Not tonight"],
  },
  fantasy: {
    ar: ["نتكلم عنها فقط", "نجرب جزء بسيط", "نخطط لها", "مش مناسبة"],
    en: ["Talk only", "Try a small part", "Plan it", "Not for us"],
  },
  place: {
    ar: ["السرير", "الكنبة", "مكان جديد", "حسب الخصوصية"],
    en: ["Bed", "Sofa", "Somewhere new", "Where privacy allows"],
  },
};

const INTIMATE_QUESTIONS: Question[] = INTIMATE_QUESTION_SEEDS.map(
  (seed, index) => {
    const answers = INTIMATE_ANSWER_BANKS[seed.bank];
    return {
      id: `intimate_question_${String(index + 1).padStart(3, "0")}`,
      type: "preference_choice",
      category: seed.intensity === 1 ? "romance" : "private",
      intensity: seed.intensity,
      promptAr: seed.ar,
      promptEn: seed.en,
      optionsAr: answers.ar,
      optionsEn: answers.en,
      enabled: true,
    };
  },
);

/** 400 unique playable questions: the original 300 plus 100 intimate prompts. */
export const QUESTIONS: Question[] = [
  ...BASE_QUESTIONS,
  ...GENERATED_QUESTIONS,
  ...INTIMATE_QUESTIONS,
].slice(0, 400);

let managedQuestions: Question[] = [];

/** Replaces the remotely managed extension without mutating the built-in pack. */
export function replaceManagedQuestions(items: Question[]): void {
  managedQuestions = items.filter((item) => item.id.startsWith("managed:"));
}

export function allQuestions(): Question[] {
  return [...QUESTIONS, ...managedQuestions];
}

export function getQuestionById(id: string): Question | undefined {
  return allQuestions().find((q) => q.id === id);
}

/* ------------------------------------------------------------ selection */

export interface SelectQuestionOptions {
  level: GameLevel;
  excludedIds: string[];
  category?: QuestionCategory;
  type?: QuestionType;
}

/**
 * Picks a question that fits the session's intensity ceiling.
 * Excluded (already-used) ids are skipped first; once the eligible pool is
 * exhausted, the exclusion list is dropped so play can continue.
 */
export function selectQuestion(opts: SelectQuestionOptions): Question | null {
  const allowedIntensity = LEVEL_INTENSITY[opts.level];
  const base = allQuestions().filter(
    (q) =>
      q.enabled &&
      allowedIntensity.includes(q.intensity) &&
      (!opts.category || q.category === opts.category) &&
      (!opts.type || q.type === opts.type),
  );
  if (base.length === 0) return null;

  const fresh = base.filter((q) => !opts.excludedIds.includes(q.id));
  const pool = fresh.length > 0 ? fresh : base;
  return pool[randomInt(pool.length)] ?? null;
}

/** Weighted random type pick — roughly free_answer 35%, preference 40%, this_or_that 25%. */
export function pickWeightedType(): QuestionType {
  const roll = randomInt(100);
  if (roll < 35) return "free_answer";
  if (roll < 75) return "preference_choice";
  return "this_or_that";
}

/* --------------------------------------------------------------- helpers */

export function questionPrompt(q: Question, lang: "ar" | "en") {
  return lang === "ar" ? q.promptAr : q.promptEn;
}

export function questionOptions(q: Question, lang: "ar" | "en"): string[] {
  return (lang === "ar" ? q.optionsAr : q.optionsEn) ?? [];
}

/** trim, lowercase (Latin), collapse whitespace, drop punctuation, normalize Arabic alef variants. */
export function normalizeAnswer(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[إأآا]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/[.,!?؟،؛:;"'`ـ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Builds the 4-option guess grid for a free_answer question: the real answer
 * once, plus 3 distractors from the question's pool, shuffled.
 */
export function buildGuessOptions(
  q: Question,
  answer: string,
  lang: "ar" | "en",
): string[] {
  const pool = (lang === "ar" ? q.distractorPoolAr : q.distractorPoolEn) ?? [];
  const normalizedAnswer = normalizeAnswer(answer);

  const seen = new Set<string>([normalizedAnswer]);
  const distractors: string[] = [];
  for (const candidate of shuffle(pool)) {
    const key = normalizeAnswer(candidate);
    if (seen.has(key) || key.length === 0) continue;
    seen.add(key);
    distractors.push(candidate);
    if (distractors.length === 3) break;
  }
  // Extremely small/duplicate pools: pad with generic placeholders so the UI
  // still renders 4 distinct options rather than crashing.
  let filler = 1;
  while (distractors.length < 3) {
    const label =
      lang === "ar" ? `إجابة أخرى ${filler}` : `Another answer ${filler}`;
    if (!seen.has(normalizeAnswer(label))) {
      seen.add(normalizeAnswer(label));
      distractors.push(label);
    }
    filler += 1;
  }

  return shuffle([answer.trim(), ...distractors]);
}
