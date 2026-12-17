import type { DareCard, DareCategory, DareIntensity } from "./dares";
import type { TruthCategory, TruthIntensity, TruthQuestion } from "./truth";

/**
 * ORIGINAL CONTENT PACK 3 — written for AFTER HOURS on 2026-12-17.
 * Every card below is original Arabic/English wording created for this app
 * (generic game ideas only; no third-party text or artwork copied), so no
 * external licence is required. See docs/open-source-content.md.
 */

const REWARD: Record<DareIntensity, number> = { 1: 15, 2: 25, 3: 40 };

function dare(id: string, category: DareCategory, intensity: DareIntensity, textAr: string, textEn: string): DareCard {
  return { id: `orig3_${id}`, category, intensity, textAr, textEn, rewardPoints: REWARD[intensity], enabled: true };
}
function truth(id: string, category: TruthCategory, intensity: TruthIntensity, textAr: string, textEn: string): TruthQuestion {
  return { id: `orig3_${id}`, category, intensity, textAr, textEn, enabled: true };
}

export const ORIGINAL_PACK3_DARES: DareCard[] = [
  dare("timer_hug", "romance", 1, "حضن بمؤقّت دقيقتين، وممنوع الكلام لحد ما يخلص.", "A two-minute timed hug, no talking until it ends."),
  dare("swap_seats", "fun", 1, "بدّلوا أماكنكم وكل واحد يقلّد التاني دقيقة.", "Swap seats and imitate each other for a minute."),
  dare("slow_walk", "romance", 1, "امشوا في الشقة ببطء شديد وإيديكم في إيدين بعض، لفة كاملة.", "Walk slowly around the home holding hands, one full lap."),
  dare("three_senses", "connection", 2, "اختار ثلاث حواس ودلّع شريكك بكل واحدة دقيقة.", "Pick three senses and pamper your partner with each for a minute."),
  dare("blind_taste", "surprise", 1, "غمّي عين شريكك ودوّقه ثلاث حاجات من المطبخ يخمّنها.", "Blindfold your partner and let them guess three tastes from the kitchen."),
  dare("shoulder", "connection", 1, "مساج كتفين خمس دقايق وانتوا بتتكلموا عن أحلى حاجة في يومكم.", "Five-minute shoulder massage while sharing the best part of your day."),
  dare("mirror_smile", "fun", 1, "قفوا قدام المراية وتنافسوا مين يفضل مبتسم أطول من غير ضحك.", "Face the mirror and compete for the longest smile without laughing."),
  dare("one_song", "romance", 2, "أغنية واحدة كاملة: قرب وحضن وتأرجح، وممنوع تقعدوا.", "One full song of closeness, hugging and swaying; no sitting down."),
  dare("whisper_chain", "surprise", 2, "وشوشة متسلسلة: كل واحد يضيف كلمة لحد ما تبقى جملة كاملة.", "Whisper chain: alternate adding one word until it becomes a full sentence."),
  dare("pillow_fort", "fun", 1, "ابنوا حصن مخدات واقعدوا جواه عشر دقايق.", "Build a pillow fort and sit inside it for ten minutes."),
  dare("hand_map", "connection", 2, "ارسم على كف شريكك بإصبعك شكل، وهو يخمّن إيه هو.", "Trace a shape on your partner's palm; they guess what it is."),
  dare("staring_flirt", "surprise", 2, "نظرة غزل صامتة ٤٥ ثانية، واللي يرمش الأول يقول مجاملة.", "A silent flirty stare for 45 seconds; first to blink gives a compliment."),
  dare("choose_outfit", "private", 2, "اختار لشريكك حاجة يلبسها الليلة من دولابه، وهو يختارلك.", "Pick something from your partner's wardrobe for tonight; they pick for you."),
  dare("slow_undress_talk", "private", 3, "اوصف ببطء إيه اللي نفسك يحصل الليلة، من غير أي لمس.", "Slowly describe what you want to happen tonight, with no touching at all."),
  dare("lap_story", "romance", 2, "اقعد قريب واحكي ذكرى حلوة بينكم بصوت هادي.", "Sit close and retell a sweet memory of you two in a soft voice."),
  dare("ice_trail", "private", 3, "مكعب تلج واحد ومسار بطيء على الدراع والرقبة، بموافقة واضحة.", "One ice cube, a slow trail along arm and neck, with clear consent."),
  dare("dance_switch", "fun", 2, "رقصة وكل ٣٠ ثانية بدّلوا مين اللي بيقود.", "Dance and swap who leads every 30 seconds."),
  dare("compliment_three", "romance", 1, "ثلاث مجاملات محددة: شكل، شخصية، وحاجة عملها مؤخرًا.", "Three specific compliments: looks, character, and something recent."),
  dare("future_postcard", "connection", 1, "اكتبوا بطاقة بريدية لنفسكم بعد سنة وخبّوها في درج.", "Write a postcard to yourselves one year from now and hide it in a drawer."),
  dare("silent_movie", "fun", 1, "مثّلوا مشهد فيلم صامت دقيقة، والتاني يخمّن الفيلم.", "Act a silent movie scene for a minute; the other guesses the film."),
  dare("necklace_kiss", "private", 2, "قبلات خفيفة حوالين الرقبة كأنها عقد، ببطء.", "Light kisses around the neck like a necklace, slowly."),
  dare("choose_three", "command", 2, "اعرض ثلاث اختيارات لآخر الليلة وخلي شريكك يحسم.", "Offer three ways to end the night and let your partner decide."),
  dare("breath_sync", "connection", 1, "اقعدوا ضهر لضهر وتنفسوا مع بعض دقيقتين.", "Sit back to back and breathe together for two minutes."),
  dare("secret_handshake", "fun", 1, "اخترعوا سلام سري خاص بيكم وكرروه ثلاث مرات.", "Invent your own secret handshake and repeat it three times."),
];

export const ORIGINAL_PACK3_TRUTH_QUESTIONS: TruthQuestion[] = [
  truth("proud_us", "connection", 1, "إيه أكتر حاجة فخور بيها فينا كزوجين؟", "What are you proudest of about us as a couple?"),
  truth("small_ritual", "future", 1, "إيه طقس صغير نفسك نبدأه كل أسبوع؟", "What small ritual would you like us to start weekly?"),
  truth("laugh_memory", "memories", 1, "إيه أكتر مرة ضحكنا فيها لحد ما تعبنا؟", "When did we laugh the hardest together?"),
  truth("feel_chosen", "connection", 1, "إمتى بتحس إني بختارك كل يوم؟", "When do you feel chosen by me every day?"),
  truth("dream_home", "future", 1, "اوصف بيت أحلامك في ثلاث كلمات.", "Describe your dream home in three words."),
  truth("learn_together", "future", 1, "إيه مهارة نفسك نتعلمها مع بعض؟", "What skill would you love us to learn together?"),
  truth("comfort_food", "memories", 1, "إيه أكلة بترجعك لذكرى حلوة؟", "Which dish takes you back to a sweet memory?"),
  truth("proud_self", "connection", 1, "إيه إنجاز صغير عملته مؤخرًا ومحتاج احتفال؟", "What small recent win deserves a celebration?"),
  truth("kindness", "connection", 1, "إيه ألطف حاجة حد عملها لك ولسه فاكرها؟", "What's the kindest thing anyone did for you that you still remember?"),
  truth("weekend_ideal", "future", 1, "ويك إند مثالي: خطة مليانة ولا فراغ تام؟", "Ideal weekend: fully planned or completely empty?"),
  truth("song_us", "memories", 1, "لو حياتنا فيلم، أغنية المشهد الرومانسي تبقى إيه؟", "If our life were a film, what plays in the romantic scene?"),
  truth("grateful_body", "connection", 2, "إيه حاجة في جسمك ممتن ليها النهاردة؟", "What about your body are you grateful for today?"),
  truth("flirt_style", "desire", 2, "أسلوب غزلك: كلام، نظرات، ولا لمس خفيف؟", "Your flirting style: words, looks, or light touch?"),
  truth("kiss_rank", "desire", 2, "رتّب: قبلة صباح، قبلة وداع، قبلة مفاجأة.", "Rank them: morning kiss, goodbye kiss, surprise kiss."),
  truth("close_space", "desire", 2, "إيه أقرب مسافة مريحة ليك واحنا قاعدين؟", "What's your most comfortable sitting distance from me?"),
  truth("voice_effect", "desire", 2, "إيه نبرة صوت مني بتأثر فيك أكتر؟", "Which tone of my voice affects you most?"),
  truth("slow_fast", "desire", 3, "ليلة مثالية عندك تبدأ إزاي وتنتهي إزاي؟", "How does your ideal night begin and end?"),
  truth("new_try", "desire", 3, "إيه تجربة جديدة صغيرة نفسك نجربها قريب؟", "What small new experience would you like us to try soon?"),
  truth("favorite_touch", "desire", 2, "إيه لمسة بسيطة بتغيّر مودك فورًا؟", "What simple touch changes your mood instantly?"),
  truth("boundary_clear", "boundaries", 2, "إيه حدّ واضح عندك تحب أفضل فاكره دايمًا؟", "Which clear boundary of yours should I always remember?"),
  truth("safe_word_feel", "boundaries", 1, "كلمة الأمان عندك معناها إيه عمليًا؟", "What does the safe word mean to you in practice?"),
  truth("after_talk", "connection", 1, "بعد لحظة قرب، بتحب نتكلم عن إيه؟", "After a close moment, what do you like talking about?"),
  truth("morning_after", "future", 1, "صباح مثالي بعد ليلة حلوة شكله إيه؟", "What does the perfect morning after a good night look like?"),
  truth("jealousy_learn", "boundaries", 2, "الغيرة علّمتك إيه عن نفسك؟", "What has jealousy taught you about yourself?"),
];
