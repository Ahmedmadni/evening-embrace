export type IntimateAnswerBank =
  | "kiss"
  | "touch"
  | "lead"
  | "mood"
  | "pace"
  | "oral"
  | "aftercare"
  | "boundary"
  | "fantasy"
  | "place";

export interface IntimateQuestionSeed {
  ar: string;
  en: string;
  intensity: 1 | 2 | 3;
  bank: IntimateAnswerBank;
}

/**
 * One hundred individually worded adult-couple prompts. These are deliberately
 * questions, not instructions: a selected answer never represents consent to
 * perform an activity, and every activity still needs a fresh check-in.
 */
export const INTIMATE_QUESTION_SEEDS: IntimateQuestionSeed[] = [
  {
    ar: "إيه نوع البوسة اللي يخليك تحس بقربي أكتر؟",
    en: "What kind of kiss makes you feel closest to me?",
    intensity: 1,
    bank: "kiss",
  },
  {
    ar: "تحب أول بوسة في الليلة تبدأ بهدوء ولا بمفاجأة؟",
    en: "Would you like the first kiss of the night to start gently or as a surprise?",
    intensity: 1,
    bank: "kiss",
  },
  {
    ar: "إيه المكان اللي تحب أقرب منك فيه من غير أي مقاطعة؟",
    en: "Where would you like us to get close without interruptions?",
    intensity: 1,
    bank: "place",
  },
  {
    ar: "تحب الحضن الطويل قبل الكلام ولا بعده؟",
    en: "Do you prefer a long hug before talking or after?",
    intensity: 1,
    bank: "mood",
  },
  {
    ar: "إيه لمسة بسيطة مني بتغيّر مودك بسرعة؟",
    en: "What simple touch from me changes your mood quickly?",
    intensity: 1,
    bank: "touch",
  },
  {
    ar: "تحب القرب بيننا يبدأ بكلام حلو ولا بلمسة؟",
    en: "Would you rather closeness begin with sweet words or a touch?",
    intensity: 1,
    bank: "mood",
  },
  {
    ar: "مين تحب يبدأ الدلع الليلة؟",
    en: "Who would you like to initiate affection tonight?",
    intensity: 1,
    bank: "lead",
  },
  {
    ar: "تحب أبص في عينيك وأنا ببوسك ولا نغمض عينينا؟",
    en: "Do you like eye contact while we kiss, or eyes closed?",
    intensity: 1,
    bank: "kiss",
  },
  {
    ar: "إيه مدة البوسة اللي تحسها مناسبة كبداية؟",
    en: "What kiss length feels right as a beginning?",
    intensity: 1,
    bank: "pace",
  },
  {
    ar: "تحب بوسة على الرقبة ولا همسة في الودن كبداية؟",
    en: "Would you prefer a neck kiss or a whisper as a start?",
    intensity: 1,
    bank: "kiss",
  },
  {
    ar: "إيه نوع المساج اللي يريحك ويدخلك المود؟",
    en: "What kind of massage relaxes you and sets the mood?",
    intensity: 1,
    bank: "touch",
  },
  {
    ar: "تحب ليلة هادية طويلة ولا لحظة قريبة وسريعة؟",
    en: "Would you prefer a long calm night or a quick close moment?",
    intensity: 1,
    bank: "pace",
  },
  {
    ar: "إيه أغنية تحب نسمعها وإحنا قريبين من بعض؟",
    en: "What song would you like while we are close together?",
    intensity: 1,
    bank: "mood",
  },
  {
    ar: "تحب الإضاءة تكون هادية ولا المكان شبه مظلم؟",
    en: "Would you prefer soft lighting or an almost dark room?",
    intensity: 1,
    bank: "mood",
  },
  {
    ar: "إيه كلمة مني تحب تسمعها وقت القرب؟",
    en: "What word from me would you like to hear during a close moment?",
    intensity: 1,
    bank: "mood",
  },
  {
    ar: "تحب المفاجآت الرومانسية ولا الاتفاق قبلها؟",
    en: "Do you prefer romantic surprises or agreeing beforehand?",
    intensity: 1,
    bank: "boundary",
  },
  {
    ar: "تحب نمسك إيدين بعض ولا نحتضن بعض وإحنا بنتكلم؟",
    en: "Would you rather hold hands or hug while we talk?",
    intensity: 1,
    bank: "touch",
  },
  {
    ar: "إيه أكتر حاجة تخليك تحس إنك مرغوب مني؟",
    en: "What makes you feel most desired by me?",
    intensity: 1,
    bank: "mood",
  },
  {
    ar: "بعد لحظة قريبة تحب حضن ولا كلام ولا هدوء؟",
    en: "After a close moment, would you like a hug, words, or quiet?",
    intensity: 1,
    bank: "aftercare",
  },
  {
    ar: "تحب نحدد إشارة واضحة للتوقف أو التهدية؟",
    en: "Would you like us to choose a clear stop or slow-down signal?",
    intensity: 1,
    bank: "boundary",
  },

  {
    ar: "تحب قبلات الرقبة تكون بطيئة ولا متقطعة؟",
    en: "Do you prefer neck kisses slow or teasingly spaced?",
    intensity: 2,
    bank: "kiss",
  },
  {
    ar: "إيه مكان في جسمك تحب أبدأ منه التدليك؟",
    en: "Where on your body would you like me to begin a massage?",
    intensity: 2,
    bank: "touch",
  },
  {
    ar: "تحب تقود اللمسات ولا تسيبني أقود؟",
    en: "Would you like to guide the touch or let me lead?",
    intensity: 2,
    bank: "lead",
  },
  {
    ar: "هل تحب أطلب منك المكان قبل كل لمسة جريئة؟",
    en: "Would you like me to ask before each bolder touch?",
    intensity: 2,
    bank: "boundary",
  },
  {
    ar: "تحب البوسة من غير استخدام الإيدين ولا مع حضن قريب؟",
    en: "Would you prefer a no-hands kiss or a kiss with a close embrace?",
    intensity: 2,
    bank: "kiss",
  },
  {
    ar: "إيه نوع الهمس اللي يثير فضولك من غير ما يضغطك؟",
    en: "What kind of whisper excites your curiosity without pressure?",
    intensity: 2,
    bank: "mood",
  },
  {
    ar: "تحب لمسات خفيفة طويلة ولا لمسات أوضح وأقصر؟",
    en: "Do you prefer long light touches or shorter firmer ones?",
    intensity: 2,
    bank: "touch",
  },
  {
    ar: "تحب التدليك بالزيت ولا من غير زيت؟",
    en: "Would you prefer a massage with oil or without it?",
    intensity: 2,
    bank: "touch",
  },
  {
    ar: "إيه المكان اللي تحب تتلقى فيه قبلات أكتر الليلة؟",
    en: "Where would you like to receive more kisses tonight?",
    intensity: 2,
    bank: "kiss",
  },
  {
    ar: "تحب تبادل الأدوار بسرعة ولا كل طرف ياخد وقته؟",
    en: "Would you rather switch roles quickly or let each partner take their time?",
    intensity: 2,
    bank: "pace",
  },
  {
    ar: "هل تحب نجرب تغطية العينين مع بقاء حق التوقف فوريًا؟",
    en: "Would you like to try a blindfold with an immediate stop option?",
    intensity: 2,
    bank: "fantasy",
  },
  {
    ar: "تحب أقول لك اللي هعمله قبلها ولا تفضل عنصر المفاجأة؟",
    en: "Would you like me to say what I will do first, or keep some surprise?",
    intensity: 2,
    bank: "boundary",
  },
  {
    ar: "إيه سرعة القرب المريحة لك في بداية الليلة؟",
    en: "What pace of closeness feels comfortable at the start of the night?",
    intensity: 2,
    bank: "pace",
  },
  {
    ar: "تحب أبدأ بكتفيك ولا ظهرك ولا فخذيك في المساج؟",
    en: "Would you like the massage to begin at your shoulders, back, or thighs?",
    intensity: 2,
    bank: "touch",
  },
  {
    ar: "إيه وضع الجلوس اللي يخليك مرتاح وإحنا قريبين؟",
    en: "What sitting position makes you comfortable while we are close?",
    intensity: 2,
    bank: "place",
  },
  {
    ar: "تحب رقصة قريبة قبل البوس ولا بعدها؟",
    en: "Would you like a close dance before kissing or after?",
    intensity: 2,
    bank: "mood",
  },
  {
    ar: "هل تفضل لمسة واحدة مركزة ولا التنقل بين أماكن مختلفة؟",
    en: "Would you prefer one focused touch or moving between different areas?",
    intensity: 2,
    bank: "touch",
  },
  {
    ar: "تحب أنا أحدد مدة المداعبة ولا أنت تحددها؟",
    en: "Would you like me to choose the teasing time, or would you?",
    intensity: 2,
    bank: "lead",
  },
  {
    ar: "إيه نوع المداعبة اللي تحب نبطّأ فيها أكتر؟",
    en: "What kind of teasing would you like us to slow down most?",
    intensity: 2,
    bank: "pace",
  },
  {
    ar: "تحب تسمع مجاملة عن جسمك ولا عن طريقتك؟",
    en: "Would you rather hear a compliment about your body or your style?",
    intensity: 2,
    bank: "mood",
  },
  {
    ar: "هل في منطقة تحب تبقى خارج اختيارات الليلة؟",
    en: "Is there an area you would like kept off tonight's menu?",
    intensity: 2,
    bank: "boundary",
  },
  {
    ar: "تحب أسألك أثناء المداعبة ولا تعتمد على إشاراتك؟",
    en: "Would you like verbal check-ins during teasing, or should I follow your signals?",
    intensity: 2,
    bank: "boundary",
  },
  {
    ar: "إيه أقرب لك: بوسة طويلة ولا تدليك الفخذين؟",
    en: "Which feels better tonight: a long kiss or a thigh massage?",
    intensity: 2,
    bank: "touch",
  },
  {
    ar: "تحب اللمس فوق الملابس في البداية ولا القرب المباشر؟",
    en: "Would you prefer touch over clothes at first or more direct closeness?",
    intensity: 2,
    bank: "boundary",
  },
  {
    ar: "هل تحب نجرب قطعة ثلج في مكان تختاره أنت؟",
    en: "Would you like to try an ice cube on a place you choose?",
    intensity: 2,
    bank: "fantasy",
  },
  {
    ar: "تحب أنفاسي وقبلاتي تبدأ من ودنك ولا رقبتك؟",
    en: "Would you like my breath and kisses to begin at your ear or neck?",
    intensity: 2,
    bank: "kiss",
  },
  {
    ar: "إيه اللي يخليك تطلب تغيير السرعة بسهولة؟",
    en: "What would make it easy for you to ask for a pace change?",
    intensity: 2,
    bank: "boundary",
  },
  {
    ar: "تحب مكافأة سريعة في نص اللعب ولا بعد نهاية الجولة؟",
    en: "Would you prefer a quick reward mid-game or after the round?",
    intensity: 2,
    bank: "pace",
  },
  {
    ar: "مين فينا تحب يكون صاحب أول اختيار جريء؟",
    en: "Who would you like to make the first bold choice?",
    intensity: 2,
    bank: "lead",
  },
  {
    ar: "تحب أوجّه إيدك ولا توجّه إيدي للمكان المفضل؟",
    en: "Would you like me to guide your hand, or would you guide mine?",
    intensity: 2,
    bank: "lead",
  },
  {
    ar: "إيه نوع ملابس تحب تشوفني بيها في ليلة خاصة؟",
    en: "What kind of outfit would you like to see me wear on a private night?",
    intensity: 2,
    bank: "fantasy",
  },
  {
    ar: "تحب نحدد مؤقت للمداعبة ولا نسيبها حسب المود؟",
    en: "Would you rather time the teasing or let the mood decide?",
    intensity: 2,
    bank: "pace",
  },
  {
    ar: "إيه أكتر: لمسة مفاجئة ولا طلب مباشر؟",
    en: "What appeals more: a surprise touch or a direct request?",
    intensity: 2,
    bank: "boundary",
  },
  {
    ar: "تحب المداعبة تكون متبادلة ولا كل طرف له دور منفصل؟",
    en: "Would you prefer mutual teasing or separate turns?",
    intensity: 2,
    bank: "lead",
  },
  {
    ar: "هل تفضل البوس في السرير ولا على الكنبة؟",
    en: "Would you prefer kissing in bed or on the sofa?",
    intensity: 2,
    bank: "place",
  },
  {
    ar: "تحب نبدأ القرب قبل الموسيقى ولا نخلي الأغنية تضبط المود؟",
    en: "Would you like closeness before the music, or let a song set the mood?",
    intensity: 2,
    bank: "mood",
  },
  {
    ar: "إيه نوع تواصل يخليك مطمئن أثناء تجربة جديدة؟",
    en: "What kind of communication reassures you during something new?",
    intensity: 2,
    bank: "boundary",
  },
  {
    ar: "تحب قبلات الصدر تكون جزء من البداية ولا المكافأة؟",
    en: "Would you like chest kisses as part of the beginning or as a reward?",
    intensity: 2,
    bank: "kiss",
  },
  {
    ar: "إيه حاجة جريئة بسيطة تحب تطلبها مني بصراحة؟",
    en: "What simple bold thing would you like to ask me for openly?",
    intensity: 2,
    bank: "fantasy",
  },
  {
    ar: "بعد المداعبة تحب حضن قريب ولا مساحة هادية؟",
    en: "After teasing, would you prefer a close hug or quiet space?",
    intensity: 2,
    bank: "aftercare",
  },

  {
    ar: "هل تحب المداعبة بالفم تكون لك ولا لي ولا بالتبادل؟",
    en: "Would you prefer oral pleasure for you, for me, or mutually?",
    intensity: 3,
    bank: "oral",
  },
  {
    ar: "تحب المداعبة بالفم تبدأ ببطء ولا بإيقاع أوضح؟",
    en: "Would you like oral pleasure to begin slowly or with a firmer rhythm?",
    intensity: 3,
    bank: "oral",
  },
  {
    ar: "هل تحب توجّهني بالكلام أثناء المداعبة بالفم؟",
    en: "Would you like to guide me verbally during oral pleasure?",
    intensity: 3,
    bank: "oral",
  },
  {
    ar: "تحب أستخدم إيدي مع المداعبة بالفم ولا الفم فقط؟",
    en: "Would you like hands used with oral pleasure, or mouth only?",
    intensity: 3,
    bank: "oral",
  },
  {
    ar: "تحب مداعبة الصدر بالفم تكون بطيئة ولا متنوعة؟",
    en: "Would you like oral chest play to be slow or varied?",
    intensity: 3,
    bank: "oral",
  },
  {
    ar: "إيه أكتر يثيرك: مداعبة الصدر ولا الفخذين؟",
    en: "What excites you more: chest play or thigh play?",
    intensity: 3,
    bank: "touch",
  },
  {
    ar: "تحب المداعبة باليد تكون بإرشادك خطوة بخطوة؟",
    en: "Would you like hand stimulation guided by you step by step?",
    intensity: 3,
    bank: "touch",
  },
  {
    ar: "تحب كل طرف يركز على متعة التاني ولا المداعبة تكون متبادلة؟",
    en: "Would you prefer taking turns focusing on each other or mutual pleasure?",
    intensity: 3,
    bank: "lead",
  },
  {
    ar: "هل تفضل وضعًا مريحًا ثابتًا ولا تغيير الوضع أثناء المداعبة؟",
    en: "Would you prefer one comfortable position or changing positions during foreplay?",
    intensity: 3,
    bank: "place",
  },
  {
    ar: "تحب تكون أنت المتحكم في السرعة ولا تسلّم القيادة لي؟",
    en: "Would you like to control the pace or hand the lead to me?",
    intensity: 3,
    bank: "lead",
  },
  {
    ar: "إيه الحد الأقصى للوقت اللي تحبه لمكافأة فموية سريعة؟",
    en: "What maximum time feels right for a quick oral reward?",
    intensity: 3,
    bank: "pace",
  },
  {
    ar: "هل تحب المداعبة تستمر لحد ما تطلب التوقف ولا بوقت محدد؟",
    en: "Would you like teasing to continue until you say stop, or for a set time?",
    intensity: 3,
    bank: "boundary",
  },
  {
    ar: "تحب تجربة المداعبة المتبادلة بالفم ولا تفضل التبادل بالدور؟",
    en: "Would you like mutual oral play or prefer taking turns?",
    intensity: 3,
    bank: "oral",
  },
  {
    ar: "إيه وضع المداعبة بالفم الأكثر راحة لك؟",
    en: "Which oral-play position feels most comfortable to you?",
    intensity: 3,
    bank: "place",
  },
  {
    ar: "تحب تشوفني وأنا بداعبك ولا تفضل تغمض عينيك؟",
    en: "Would you like to watch me pleasure you or keep your eyes closed?",
    intensity: 3,
    bank: "mood",
  },
  {
    ar: "هل تحب تغطية عينيك أثناء المداعبة الخاصة؟",
    en: "Would you like a blindfold during private play?",
    intensity: 3,
    bank: "fantasy",
  },
  {
    ar: "تحب أقول لك رغباتي بصراحة قبل ما نبدأ؟",
    en: "Would you like me to state my desires openly before we begin?",
    intensity: 3,
    bank: "boundary",
  },
  {
    ar: "إيه كلمة توقف تحب نعتمدها لأي مداعبة خاصة؟",
    en: "What stop word would you like us to use for any private play?",
    intensity: 3,
    bank: "boundary",
  },
  {
    ar: "إيه إشارة معناها كمّل بنفس السرعة بالنسبة لك؟",
    en: "What signal means keep the same pace for you?",
    intensity: 3,
    bank: "boundary",
  },
  {
    ar: "إيه إشارة معناها أبطأ من غير ما نقطع المود؟",
    en: "What signal means slow down without breaking the mood?",
    intensity: 3,
    bank: "boundary",
  },
  {
    ar: "تحب نجرب إثارة ثم توقف قصير ولا تفضل الاستمرار؟",
    en: "Would you like teasing with a short pause, or continuous stimulation?",
    intensity: 3,
    bank: "pace",
  },
  {
    ar: "تحب تكون مكافأة الفائز مداعبة باليد ولا بالفم؟",
    en: "Would you prefer the winner's reward to be by hand or orally?",
    intensity: 3,
    bank: "oral",
  },
  {
    ar: "هل تحب الفائز يختار المكان ولا الطرف الآخر يختاره؟",
    en: "Should the winner choose the place, or should the other partner choose?",
    intensity: 3,
    bank: "lead",
  },
  {
    ar: "تحب المداعبة الخاصة تكون في ضوء هادي ولا ظلام؟",
    en: "Would you prefer private play in soft light or darkness?",
    intensity: 3,
    bank: "mood",
  },
  {
    ar: "إيه أكتر حاجة تحب أعملها بإيدي لإثارتك؟",
    en: "What would you most like me to do with my hands to excite you?",
    intensity: 3,
    bank: "touch",
  },
  {
    ar: "إيه أكتر حاجة تحب أعملها بفمي لإمتاعك؟",
    en: "What would you most like me to do orally for your pleasure?",
    intensity: 3,
    bank: "oral",
  },
  {
    ar: "تحب أركز على مكان واحد ولا أتنقل بين أماكن الإثارة؟",
    en: "Would you like me to focus on one area or move between pleasure spots?",
    intensity: 3,
    bank: "touch",
  },
  {
    ar: "هل تحب توصف لي بالتحديد اللمسة اللي تناسبك؟",
    en: "Would you like to describe the exact touch that suits you?",
    intensity: 3,
    bank: "boundary",
  },
  {
    ar: "تحب نجرب لعبة أدوار بسيطة ولا نفضل القرب الطبيعي؟",
    en: "Would you like simple role-play or natural closeness?",
    intensity: 3,
    bank: "fantasy",
  },
  {
    ar: "تحب تكون الأوامر مباشرة ولا في شكل اقتراحات؟",
    en: "Would you like requests to be direct or phrased as suggestions?",
    intensity: 3,
    bank: "boundary",
  },
  {
    ar: "هل تحب تصوير خيالنا بالكلام فقط ولا تنفيذ جزء متفق عليه؟",
    en: "Would you rather describe a fantasy only, or try an agreed part of it?",
    intensity: 3,
    bank: "fantasy",
  },
  {
    ar: "إيه خيال حميمي تحب نتكلم عنه من غير التزام بتنفيذه؟",
    en: "What intimate fantasy would you like to discuss with no obligation to do it?",
    intensity: 3,
    bank: "fantasy",
  },
  {
    ar: "تحب المبادرة الخاصة تبدأ بطلب واضح ولا بقبلة طويلة؟",
    en: "Would you like private play to begin with a clear request or a long kiss?",
    intensity: 3,
    bank: "lead",
  },
  {
    ar: "هل تفضل مكافأة واحدة طويلة ولا ثلاث مكافآت قصيرة؟",
    en: "Would you prefer one long reward or three short rewards?",
    intensity: 3,
    bank: "pace",
  },
  {
    ar: "تحب نتبادل المداعبة في نفس الوقت ولا واحد بعد التاني؟",
    en: "Would you like mutual pleasure at the same time or one after the other?",
    intensity: 3,
    bank: "lead",
  },
  {
    ar: "إيه المكان الأنسب في البيت للحظة خاصة ومريحة؟",
    en: "Which place at home feels best for a comfortable private moment?",
    intensity: 3,
    bank: "place",
  },
  {
    ar: "تحب نجرب وضعية جديدة الليلة ولا نختار المفضلة؟",
    en: "Would you like a new position tonight or a familiar favorite?",
    intensity: 3,
    bank: "fantasy",
  },
  {
    ar: "هل تحب تختار من ثلاث وضعيات ولا تسيب الاختيار لي؟",
    en: "Would you like to choose from three positions or let me choose?",
    intensity: 3,
    bank: "lead",
  },
  {
    ar: "تحب المداعبة الخاصة قبل اللعبة ولا كمكافأة بعدها؟",
    en: "Would you prefer private play before the game or as a reward after it?",
    intensity: 3,
    bank: "pace",
  },
  {
    ar: "إيه نوع عناية تحبه مباشرة بعد الوصول للنشوة؟",
    en: "What kind of care do you like immediately after orgasm?",
    intensity: 3,
    bank: "aftercare",
  },
];

if (INTIMATE_QUESTION_SEEDS.length !== 100) {
  throw new Error(
    `Expected 100 intimate questions, got ${INTIMATE_QUESTION_SEEDS.length}`,
  );
}
