import type { DareCard, DareCategory, DareIntensity } from "./dares";
import type { TruthCategory, TruthIntensity, TruthQuestion } from "./truth";

/**
 * OPEN-SOURCE CONTENT PACK 2 — adapted 2026-12-17.
 *
 * Themes/prompts below were translated into Egyptian Arabic and adapted to
 * AFTER HOURS card shapes from licence-verified sources (full record with
 * commit pins and attribution duties: docs/open-source-content.md):
 *  - Hiberius/couples-card-game "SPICE" (MIT, Copyright (c) 2026 Hiberius)
 *  - lvheguo5-hub/couple-questions by Free Couple Games (CC BY 4.0,
 *    https://freecouplegames.com) — attribution kept in docs + credits UI
 *  - DeepShift-Dev/busybar-table-talk-spicy (MIT, Copyright (c) 2026 DeepShift-Dev)
 *  - qiaeru/couplecards (MIT, Copyright (c) 2026 Qiaeru) — activity ideas
 *  - dekadem/questions-for-couples (CC0)
 * No third-party images were copied.
 */

export const OPEN_SOURCE_PACK2_SOURCES = [
  { name: "Hiberius/couples-card-game (SPICE)", url: "https://github.com/Hiberius/couples-card-game", licence: "MIT", usedFor: "truth/dare prompt themes across three heat levels, translated and adapted" },
  { name: "Free Couple Games — couple-questions", url: "https://freecouplegames.com", licence: "CC BY 4.0", usedFor: "pillow-talk, deep, would-you-rather and fantasy prompt themes, translated and adapted" },
  { name: "DeepShift-Dev/busybar-table-talk-spicy", url: "https://github.com/DeepShift-Dev/busybar-table-talk-spicy", licence: "MIT", usedFor: "date-night confession/flirt prompt themes, translated and adapted" },
  { name: "qiaeru/couplecards", url: "https://github.com/qiaeru/couplecards", licence: "MIT", usedFor: "at-home activity card ideas, translated and adapted" },
  { name: "dekadem/questions-for-couples", url: "https://github.com/dekadem/questions-for-couples", licence: "CC0", usedFor: "couple conversation questions, translated and adapted" },
] as const;

const REWARD: Record<DareIntensity, number> = { 1: 15, 2: 25, 3: 40 };

function dare(id: string, category: DareCategory, intensity: DareIntensity, textAr: string, textEn: string): DareCard {
  return { id: `os2_${id}`, category, intensity, textAr, textEn, rewardPoints: REWARD[intensity], enabled: true };
}
function truth(id: string, category: TruthCategory, intensity: TruthIntensity, textAr: string, textEn: string): TruthQuestion {
  return { id: `os2_${id}`, category, intensity, textAr, textEn, enabled: true };
}

export const OPEN_SOURCE_PACK2_DARES: DareCard[] = [
  /* SPICE-style timed/consent dares (MIT themes, adapted) */
  dare("spice_hand", "connection", 1, "امسك إيد شريكك واوصف إحساسك بالتفصيل، وكلمة «حلو» ممنوعة.", "Hold your partner's hand and describe exactly what you feel; the word 'nice' is banned."),
  dare("spice_compliment", "romance", 1, "قول مجاملة عمرك ما قلتها بصوت عالي، وقولها على مهلك.", "Give a compliment you have never said out loud, slowly."),
  dare("spice_neck", "private", 2, "قبّل رقبة شريكك عشر ثواني وهو بيعد بصوت عالي.", "Kiss your partner's neck for ten seconds while they count out loud."),
  dare("spice_undo", "private", 2, "فك زرار أو قطعة لبس واحدة من اختيارك… وبعدين وقّف.", "Undo one item of your partner's clothing, your choice — then stop."),
  dare("spice_stare", "connection", 1, "بصوا في عينين بعض دقيقة كاملة من غير كلام، واللي يضحك الأول يقول سر صغير.", "Hold eye contact for a full minute in silence; whoever laughs first shares a small secret."),
  dare("spice_whisper", "surprise", 2, "وشوش شريكك بحاجة نفسك تعملوها الليلة، من غير ما تلمسه.", "Whisper one thing you want to do tonight, without touching."),
  dare("spice_slow", "private", 3, "دقيقتين قرب شديد ببطء مقصود، وكل خطوة بموافقة واضحة.", "Two minutes of deliberately slow closeness, every step with clear consent."),
  dare("spice_choose", "command", 2, "اعرض ثلاث حركات على شريكك وخليه يختار واحدة تنفذها فورًا.", "Offer three moves and let your partner pick the one you do right now."),
  dare("spice_mirror_talk", "surprise", 2, "قفوا قدام المراية وكل واحد يوصف اللي شايفه في التاني بجملة واحدة جريئة.", "Stand at the mirror; each describes what they see in the other in one bold sentence."),
  dare("spice_timer_kiss", "romance", 2, "قبلة بمؤقّت: ابدأوا خفيف وكل ١٥ ثانية زوّدوا القرب، لحد دقيقة.", "Timed kiss: start light and deepen every 15 seconds, up to a minute."),
  /* qiaeru at-home activities (MIT ideas, adapted) */
  dare("act_candles", "romance", 1, "ليلة شموع: اطفوا النور، ولّعوا شمعة، واتكلموا بهدوء عشر دقايق من غير موبايلات.", "Candle night: lights off, one candle, ten quiet minutes of talk, no phones."),
  dare("act_game_night", "fun", 1, "مباراة لعبة لوحية أو ورق، والخسران عليه خدمة صغيرة يختارها الكسبان.", "A board or card game duel; the loser owes a small favor the winner picks."),
  dare("act_massage", "connection", 2, "مساج عشر دقايق من غير خطة، واللي بيتلقى يوجه بكلمات بس.", "Ten-minute massage with no script; the receiver guides with words only."),
  dare("act_film", "fun", 2, "اختاروا فيلم رومانسي، وكل مشهد قبلة فيه قبلة حقيقية بينكم.", "Pick a romantic film; every on-screen kiss earns a real one."),
  dare("act_cook", "fun", 1, "اطبخوا حاجة حلوة مع بعض وكلوها من طبق واحد.", "Cook something sweet together and eat it from one plate."),
  dare("act_dance_kitchen", "romance", 1, "رقصة في المطبخ على أغنية من اختيار شريكك، لحد ما تخلص.", "A kitchen dance to a song your partner picks, until it ends."),
  dare("act_photo", "surprise", 1, "صوّروا بعض ثلاث صور مرحة واختاروا واحدة تبقى خلفية الليلة.", "Take three playful photos of each other and pick tonight's wallpaper."),
  dare("act_stargaze", "romance", 1, "اقعدوا في البلكونة أو جنب شباك وسمّوا ثلاث أمنيات لبعض.", "Sit on the balcony or by a window and name three wishes for each other."),
  dare("act_letter", "connection", 1, "كل واحد يكتب ثلاث سطور حب ويقراهم بصوت عالي.", "Each writes three lines of love and reads them aloud."),
  dare("act_breakfast", "surprise", 1, "جهّز فطار أو مشروب شريكك المفضل وقدمه كأنه في فندق.", "Prepare your partner's favorite drink or breakfast and serve it hotel-style."),
  /* DeepShift date-night forfeits (MIT themes, adapted) */
  dare("ds_flirt_line", "fun", 1, "قول أسوأ جملة غزل سمعتها، وبعدين حوّلها لأحلى نسخة منها.", "Say the worst pickup line you ever heard, then turn it into its best version."),
  dare("ds_compliment_battle", "fun", 1, "معركة مجاملات: بالتناوب لحد ما حد يعجز، والخسران يحضن الكسبان دقيقة.", "Compliment battle, alternating until someone runs dry; loser hugs winner for a minute."),
  dare("ds_serenade", "fun", 1, "غنّي سطرين من أغنية حب بصوتك الحقيقي، مهما كان.", "Sing two lines of a love song in your real voice, however it sounds."),
  dare("ds_secret_type", "surprise", 2, "اعترف بنوعك السري في الجاذبية، وشريكك يقيّم مدى قربه منه من عشرة.", "Confess your secret type; your partner rates how close they are out of ten."),
  dare("ds_green_flag", "connection", 1, "قول علامة خضرا في شريكك بتكسبك فورًا، واديله مثال حي.", "Name a green flag in your partner that wins you instantly, with a live example."),
  dare("ds_first_crush", "fun", 1, "احكي عن أول إعجاب في حياتك في دقيقة، من غير ما تخجل.", "Tell the story of your first crush in one minute, no embarrassment."),
];

export const OPEN_SOURCE_PACK2_TRUTH_QUESTIONS: TruthQuestion[] = [
  /* SPICE level 1 themes (MIT, adapted) */
  truth("spice_stay", "memories", 1, "إيه اللي عملته في أول أسبوع وخلاك تفضل؟", "What did I do in the first week that made you stay?"),
  truth("spice_first_notice", "desire", 1, "إيه أول حاجة لاحظتها فيّا؟ مش الإجابة المهذبة.", "What did you notice about me first? Not the polite answer."),
  truth("spice_face", "desire", 1, "إيه جزء في وشي بتبصله وأنا بتكلم؟", "What part of my face do you look at while I'm talking?"),
  truth("spice_first_kiss", "memories", 1, "إيه اللي كان في دماغك أول مرة قبّلتني؟", "What was going through your head the first time I kissed you?"),
  truth("spice_never_done", "boundaries", 1, "إيه حاجة كل اللي في سننا عملوها وانت لسه؟", "What's something everyone our age has done that you never have?"),
  truth("spice_grey", "future", 1, "إيه حاجة نفسك نفضل نعملها واحنا شعرنا أبيض؟", "What's one thing you want us still doing when we're both grey?"),
  truth("spice_about_me", "connection", 1, "بتقول عني إيه وأنا مش موجود؟", "What do you say about me when I'm not in the room?"),
  truth("spice_first_ten", "memories", 1, "إيه رأيك الحقيقي فيّا في أول عشر دقايق؟", "What did you actually think of me in the first ten minutes?"),
  truth("spice_when_want", "desire", 2, "إمتى أول مرة اشتهيتني؟ عايز اللحظة مش الأسبوع.", "When did you first want me? I want the moment, not the week."),
  truth("spice_voice", "connection", 1, "اوصف صوتي لحد عمره ما سمعه.", "Describe my voice to someone who's never heard it."),
  truth("spice_rule", "boundaries", 1, "قول قاعدة عمرك ما كسرتها، وليه لسه ثابتة؟", "Name a rule you've never broken. Why does it still hold?"),
  truth("spice_habit_keep", "future", 1, "إيه عادة عندي تتمنى ما أفقدهاش أبدًا؟", "What habit of mine do you hope I never lose?"),
  truth("spice_screenshot", "memories", 1, "إيه رسالة مني أخدتلها سكرين شوت ورجعت قريتها؟", "Which message of mine did you screenshot and reread?"),
  truth("spice_messages_thoughts", "boundaries", 1, "تفضّل تقرا رسايلي يوم ولا أفكاري ساعة؟", "Would you rather read my messages for a day, or my thoughts for an hour?"),
  truth("spice_crowd", "desire", 1, "إيه أول حاجة تميزني بيها في زحمة؟", "What's the first thing you'd pick me out by in a crowd?"),
  truth("spice_before_bed", "desire", 2, "إيه اللي بعمله دايمًا قبل ما ننتهي في السرير؟", "What do I always do right before we end up in bed?"),
  /* SPICE level 2 themes (MIT, adapted, consent-framed) */
  truth("spice_imagined", "desire", 3, "اعترف: إيه اللي تخيلت تعمله معايا وعمرك ما ذكرته؟", "Confess: what have you imagined doing with me that you've never mentioned?"),
  truth("spice_not_looking", "desire", 2, "بتبص على إيه لما تفتكر إني مش شايفك؟", "What do you look at when you think I'm not looking?"),
  truth("spice_never_admit", "desire", 3, "إيه اللي بعمله في السرير وبيعجبك ومش هتعترف بيه بسهولة؟", "What do I do in bed that turns you on and you'd never easily admit?"),
  truth("spice_tame", "boundaries", 2, "إيه أبسط حاجة بتولّعك وبتحرجك شوية؟", "What's the tamest thing that turns you on and slightly embarrasses you?"),
  truth("spice_wear", "desire", 2, "إيه اللي بلبسه وتتمنى محدش غيرك يشوفني بيه؟", "What do I wear that you'd rather nobody else got to see?"),
  truth("spice_seventy", "future", 2, "نفسك أفضل أعملك إيه وانت عندك سبعين سنة؟", "What do you want me still doing for you at seventy?"),
  truth("spice_months", "desire", 3, "قول الحاجة اللي نفسك فيها من شهور وعمرك ما طلبتها.", "Name the thing you've wanted for months and never asked me for."),
  truth("spice_fantasy_confess", "desire", 3, "اعترف بخيال عني عمرك ما قلته بصوت عالي.", "Confess a fantasy about me you've never said out loud."),
  truth("spice_busy_life", "future", 2, "خايف نبطل نعمل إيه لما الحياة تزدحم؟", "What are you afraid we'll stop doing once life gets busy?"),
  truth("spice_tease_take", "desire", 3, "تفضّل تتدلّع ثلاث ساعات ولا تتحسم في ثلاث دقايق؟", "Would you rather be teased for three hours, or taken in three minutes?"),
  truth("spice_better_louder", "desire", 3, "احنا أحسن في السرير دلوقتي ولا بس أعلى صوتًا؟", "Are we better in bed now, or just louder?"),
  truth("spice_leave_party", "desire", 2, "إيه اللي بلبسه وبيخليك عايز نمشي من أي مناسبة بدري؟", "What do I wear that makes you want to leave any gathering early?"),
  /* Free Couple Games themes (CC BY 4.0, adapted) */
  truth("fcg_keep_today", "connection", 1, "إيه جزء صغير من النهاردة نفسك تحتفظ بيه شوية أطول؟", "What small part of today would you like to keep a little longer?"),
  truth("fcg_at_ease", "connection", 1, "إمتى بتحس براحة كاملة جنبي؟", "When do you feel most at ease beside me?"),
  truth("fcg_goodnight", "connection", 1, "إيه نوع تصبح على خير بيحسسك إنك متدلّع بجد؟", "What kind of goodnight makes you feel especially cared for?"),
  truth("fcg_home_sound", "memories", 1, "إيه صوت عادي بيخلي أي مكان يحسسك إنه بيت؟", "Which ordinary sound makes a place feel like home?"),
  truth("fcg_worry_down", "boundaries", 1, "إيه همّ واحد تحب تسيبه لبكرة وترتاح الليلة؟", "Which worry would you happily set down until tomorrow?"),
  truth("fcg_routine", "memories", 1, "إيه روتين مشترك بقى له معنى أكتر ما كنت متوقع؟", "Which shared routine became more meaningful than you expected?"),
  truth("fcg_weekend", "future", 1, "إيه مغامرة هادية تناسبنا الويك إند ده؟", "What gentle adventure would suit us this weekend?"),
  truth("fcg_noticed", "connection", 1, "إيه اللي لاحظته فيّا مؤخرًا ونسيت تقوله؟", "What did you notice about me recently but forget to mention?"),
  truth("fcg_support", "connection", 1, "إيه نوع دعم بيحسسك إنك قادر مش محتاج إنقاذ؟", "What kind of support helps you feel capable rather than rescued?"),
  truth("fcg_belief_changed", "future", 1, "إيه معتقد عن العلاقات اتغير عندك من ساعة ما بقينا مع بعض؟", "Which belief about relationships changed since we became a couple?"),
  truth("fcg_repair", "boundaries", 2, "إيه شكل الإصلاح الصادق بعد ما حد فينا يوجع التاني؟", "What does a sincere repair look like after one of us causes hurt?"),
  truth("fcg_own_dream", "future", 1, "إيه حلم شخصي محتاج يفضل بتاعك حتى جوه مستقبلنا المشترك؟", "Which personal dream needs to remain yours inside our shared future?"),
  truth("fcg_trusted", "connection", 1, "إمتى حسيت إني واثق فيك على الآخر؟", "When have you felt most trusted by me?"),
  truth("fcg_sunrise_midnight", "future", 1, "تختار فطار على الشروق ولا مشوار مدينة نص الليل؟", "Sunrise picnic or a midnight city walk — which date wins?"),
  truth("fcg_superpower", "connection", 1, "قوة خارقة للزوجين: تعرف إمتى التاني محتاج حضن، ولا تشاركوا نفس الأحلام؟", "Couple superpower: always know when the other needs a hug, or share the same dreams?"),
  truth("fcg_glass_cabin", "future", 1, "هروب ليلة واحدة: كوخ إزاز تحت مطر شهب ولا مركب فوانيس على بحيرة هادية؟", "One-night escape: a glass cabin under a meteor shower, or a lantern boat on a silent lake?"),
  truth("fcg_rooftop", "desire", 1, "موعد سري: عشا على سطح مخفي ولا نزهة شموع في صوبة قديمة؟", "Secret date: a hidden rooftop dinner, or a candlelit picnic in an old greenhouse?"),
  truth("fcg_slow_morning", "future", 1, "صباح بطيء مثالي: فطار على بلكونة جبل ولا قهوة جنب شباك ممطر؟", "Perfect slow morning: breakfast on a mountain balcony, or coffee by a rain-covered window?"),
  /* dekadem CC0 themes (adapted) */
  truth("dk_first_months", "memories", 1, "إيه لحظة من أول شهورنا لسه بتفكر فيها؟", "What moment from our first months do you still think about?"),
  truth("dk_smile_habit", "connection", 1, "إيه عادة عندي بتخليك تبتسم في السر؟", "Which of my habits secretly makes you smile?"),
  truth("dk_yourself", "connection", 1, "إمتى بتحس إنك نفسك على طبيعتك جنبي؟", "When do you feel most like yourself around me?"),
  truth("dk_loved_small", "connection", 1, "إيه حاجة صغيرة بعملها وبتحسسك إنك محبوب؟", "What small thing do I do that makes you feel loved?"),
  truth("dk_song", "memories", 1, "إيه أغنية بتفكرك بينا؟", "Which song reminds you of us?"),
  truth("dk_ten_years", "future", 1, "نفسك نعيش فين بعد عشر سنين؟", "Where would you love us to live in ten years?"),
  truth("dk_tuesday", "future", 1, "إيه شكل يوم تلات عادي مثالي لينا؟", "What does a perfect ordinary Tuesday look like for us?"),
  truth("dk_tradition", "future", 1, "إيه تقليد نفسك نبدأه مع بعض؟", "Which tradition do you want us to start?"),
  truth("dk_safe", "boundaries", 1, "يعني إيه تحس بالأمان في علاقة؟", "What does feeling safe in a relationship mean to you?"),
  truth("dk_comforted", "connection", 1, "بتحب تتواسى إزاي وانت متوتر؟", "How do you like to be comforted when you're stressed?"),
  truth("dk_team", "connection", 1, "إيه حاجة بنعملها كويس أوي كفريق؟", "What do we do really well as a team?"),
  truth("dk_reality_show", "memories", 1, "لو عندنا برنامج واقعي، اسمه هيبقى إيه؟", "If we had a reality show, what would it be called?"),
  /* DeepShift date-night themes (MIT, adapted) */
  truth("ds_cute_hot", "desire", 1, "تفضّل يتقالك كيوت ولا جذاب؟", "Would you rather be called cute or hot?"),
  truth("ds_confidence", "connection", 1, "دافع عن دي: الثقة بتكسب الجمال.", "Defend this: confidence beats good looks."),
  truth("ds_flirt_talent", "connection", 1, "إيه موهبتك عديمة الفايدة في المغازلة؟", "What is your most useless flirting talent?"),
  truth("ds_first_move", "memories", 1, "مين فينا عمل أول خطوة، وحصل إيه بالظبط؟", "Who made the first move, and what exactly happened?"),
  truth("ds_attractive", "desire", 1, "إيه اللي بيجذبك في الناس ومش بيجذب أغلب الناس؟", "What do you find attractive that most people do not?"),
  truth("ds_worst_date", "memories", 1, "إيه أسوأ أول موعد مر عليك؟", "What was the worst first date you ever had?"),
  truth("ds_rule_break", "boundaries", 1, "إيه قاعدة مواعدة بتكسرها دايمًا؟", "Which dating rule do you always break?"),
  truth("ds_wingman", "connection", 1, "مين تثق فيه يرتبلك موعد أعمى؟", "Who would you trust to set you up on a blind date?"),
  truth("ds_text_first", "connection", 1, "مين بيبعت الأول عادة، وده بيقول إيه عنا؟", "Who texts first usually, and what does that say about us?"),
  truth("ds_boldest", "desire", 2, "إيه أجرأ حاجة عملتها عشان حد عجبك؟", "What is the boldest thing you have done for a crush?"),
  truth("ds_laugh_flirt", "connection", 1, "اعترف: ضحكت قبل كده على نكتة وحشة عشان تغازل؟", "Admit it: have you ever laughed at a bad joke just to flirt?"),
  truth("ds_perfect_date", "future", 1, "إيه شكل أول موعد مثالي في نظرك دلوقتي؟", "What would your perfect first date look like now?"),
];
