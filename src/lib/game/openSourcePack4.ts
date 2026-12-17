import type { DareCard, DareCategory, DareIntensity } from "./dares";
import type { TruthCategory, TruthIntensity, TruthQuestion } from "./truth";

/**
 * OPEN-SOURCE CONTENT PACK 4 — remaining-source sweep, adapted 2026-12-17.
 *
 * A full inventory of the previously examined sources showed most of
 * their content had only been sampled (themes), not added. This pack
 * adapts further suitable material from the unused parts, in original
 * Egyptian-Arabic/English wording written for AFTER HOURS:
 *  - qiaeru/couplecards (MIT) — outdoor activity pile (78 cards; pack 2
 *    used at-home ideas only)
 *  - Chrisbetheking/couple-stark (MIT) — scenes/tools/dice/wheel/
 *    boundary formats and higher-level card themes not in pack 1
 *  - Hiberius/couples-card-game "SPICE" (MIT) — level-3 themes, filtered
 *    (no MEAN/jealousy-pressure or alcohol content)
 *  - davenport22/deep-talk-couples (MIT) — category themes beyond pack 1
 *  - DeepShift-Dev/busybar-table-talk-spicy (MIT) — party prompts
 *    reworked for two, plus forfeit ideas
 *  - dekadem/questions-for-couples (CC0) — remaining conversation themes
 * Full inventory, counts and licence record: docs/open-source-content.md.
 */

const REWARD: Record<DareIntensity, number> = { 1: 15, 2: 25, 3: 40 };

function dare(
  id: string,
  category: DareCategory,
  intensity: DareIntensity,
  textAr: string,
  textEn: string,
): DareCard {
  return {
    id: `os4_${id}`,
    category,
    intensity,
    textAr,
    textEn,
    rewardPoints: REWARD[intensity],
    enabled: true,
  };
}
function truth(
  id: string,
  category: TruthCategory,
  intensity: TruthIntensity,
  textAr: string,
  textEn: string,
): TruthQuestion {
  return { id: `os4_${id}`, category, intensity, textAr, textEn, enabled: true };
}

export const OPEN_SOURCE_PACK4_DARES: DareCard[] = [
  /* qiaeru outdoor pile ideas (MIT, adapted) */
  dare("out_picnic", "fun", 1, "بيكنيك صغير في أقرب مكان مفتوح: بطانية واتنين مشروب وحاجة حلوة، والموبايلات في الشنطة.", "A small picnic in the nearest open spot: blanket, two drinks, something sweet, phones in the bag."),
  dare("out_sunset", "romance", 1, "اتفرجوا على الغروب من غير ما تتكلموا لحد ما الشمس تختفي، وبعدين كل واحد يقول أمنية.", "Watch the sunset in silence until the sun is gone, then each shares a wish."),
  dare("out_walk_hands", "connection", 1, "مشوار مشي عشرين دقيقة وإيديكم في إيدين بعض طول الطريق.", "A twenty-minute walk, hands held the whole way."),
  dare("out_market", "fun", 1, "انزلوا سوق أو شارع حيوي وكل واحد يختار للتاني حاجة صغيرة بعشرة جنيه.", "Hit a market or lively street; each picks the other a tiny treat on a small budget."),
  dare("out_photo_walk", "surprise", 1, "جولة تصوير: كل واحد يصوّر خمس حاجات شبه التاني ويشرح ليه.", "Photo walk: each photographs five things that resemble the other and explains why."),
  dare("out_rooftop", "romance", 2, "قعدة سطح أو بلكونة بمشروب سخن وحكاية واحدة عمركم ما حكيتوها لبعض.", "Rooftop or balcony, a hot drink, and one story you have never told each other."),
  dare("out_bike", "fun", 1, "ركوب عجل أو سكوتر أو حتى مشي سريع، واللي يتعب الأول يختار مكان الاستراحة.", "Bikes, scooters, or a brisk walk; whoever tires first picks the rest stop."),
  dare("out_stars", "romance", 1, "اطفوا الأنوار ودوّروا على ثلاث نجوم أو أضواء بعيدة وسمّوها على مزاجكم.", "Lights off; find three stars or distant lights and name them as you like."),
  dare("out_icecream", "fun", 1, "آيس كريم بنكهة عمركم ما جربتوها، وتتبادلوا أول معلقة.", "Ice cream in a flavor you have never tried; swap the first spoonful."),
  dare("out_bench", "connection", 1, "اقعدوا على بنش واتفرجوا على الناس عشر دقايق واخترعوا حكاياتهم.", "Sit on a bench, people-watch for ten minutes, and invent their stories."),
  /* couple-stark formats: scenes, tools, dice, wheel, boundaries (MIT themes) */
  dare("stark_scene", "surprise", 2, "اختاروا مشهد الليلة: أول مقابلة، لقاء بعد سفر، أو غرباء في مكان هادي، والعبوه عشر دقايق.", "Pick tonight's scene — first meeting, reunion after travel, or strangers somewhere quiet — and play it for ten minutes."),
  dare("stark_dice", "fun", 2, "ارموا نردين: الأول يحدد المكان في الأوضة، والتاني يحدد عدد الدقايق، ونفّذوا قرب هادي.", "Roll two dice: one picks the spot in the room, the other the minutes; spend them in quiet closeness."),
  dare("stark_wheel", "command", 2, "اعملوا عجلة من ست اختيارات على ورقة، لفّوها، واللي تقف عليه يتنفذ فورًا بموافقة الطرفين.", "Make a six-option paper wheel, spin it, and do what it lands on — with both partners agreeing."),
  dare("stark_boundary", "connection", 1, "كل واحد يقول حد واحد الليلة وطلب واحد، والتاني يرد بـ«سمعتك» قبل أي نقاش.", "Each states one boundary and one request for tonight; the other replies 'I hear you' before any discussion."),
  dare("stark_tool", "private", 2, "اختاروا أداة واحدة متفق عليها من البيت — إيشارب، مكعب تلج، ريشة — وجرّبوها دقيقتين بالتناوب.", "Pick one agreed household prop — scarf, ice cube, feather — and take turns for two minutes each."),
  dare("stark_pace", "private", 3, "إيقاع الليلة: خمس دقايق قرب، دقيقة توقف وهمس، وكرروا ثلاث مرات بموافقة واضحة كل مرة.", "Tonight's pace: five minutes close, one minute pause and whisper, repeat three times with clear consent each round."),
  dare("stark_aftercare", "connection", 2, "عشر دقايق عناية بعد القرب: مية، حضن، وكل واحد يقول أحلى لحظة في الليلة.", "Ten minutes of aftercare: water, a hug, and each names the best moment of the night."),
  dare("stark_tease_pause", "private", 3, "اقربوا لحد آخر لحظة وبعدين وقّفوا واتكلموا دقيقة… وكرروا مرتين.", "Get as close as possible, then stop and talk for a minute — twice."),
  /* SPICE level-3 filtered themes (MIT, adapted) */
  dare("spice3_choose_place", "private", 3, "شريكك يختار مكان القرب الليلة من ثلاث أماكن تقترحها، وانت تنفّذ الإيقاع.", "Your partner picks tonight's place from three you propose; you set the pace."),
  dare("spice3_slow_undress", "private", 3, "تخفيف ملابس ببطء شديد، قطعة كل دقيقة، مع تعليق همس من الطرف التاني.", "Slow undressing, one item a minute, with whispered commentary from the other."),
  dare("spice3_command_minute", "command", 3, "دقيقة أوامر: واحد يطلب والتاني ينفّذ في حدود المتفق عليه، وبعدين تتبدلوا.", "One minute of commands within agreed limits, then swap roles."),
  dare("spice3_blind_touch", "private", 3, "غمّي عين شريكك وخليه يخمّن كل لمسة جاية منين قبل ما تحصل.", "Blindfold your partner and let them guess where each touch will land before it does."),
  /* busybar forfeits reworked for two (MIT themes) */
  dare("ds_forfeit_serenade", "fun", 1, "عقوبة لطيفة: غنّي اسم شريكك على لحن أغنية مشهورة.", "Gentle forfeit: sing your partner's name to a famous tune."),
  dare("ds_forfeit_statue", "fun", 1, "اتجمّد في وضع مضحك لحد ما شريكك يضحك أو تعدي دقيقة.", "Freeze in a silly pose until your partner laughs or a minute passes."),
  dare("ds_forfeit_accent", "fun", 1, "اتكلم بلهجة مختلفة ثلاث جمل غزل كاملة.", "Deliver three full flirty sentences in a different accent."),
  dare("ds_forfeit_dance", "fun", 2, "رقصة ثلاثين ثانية من غير موسيقى، وشريكك يصفّق الإيقاع.", "Thirty seconds of dancing with no music while your partner claps the beat."),
  /* original-format dares from remaining themes */
  dare("mix_letter_future", "romance", 1, "اكتبوا رسالة لبعضكم بعد سنة، واقفلوها في ظرف واتفقوا على يوم فتحها.", "Write each other a letter for one year from now, seal it, and agree on the opening day."),
  dare("mix_swap_playlist", "fun", 1, "كل واحد يعمل بلاي ليست ثلاث أغاني للتاني ويشرح اختيار كل أغنية.", "Each builds a three-song playlist for the other and explains every pick."),
  dare("mix_cook_challenge", "fun", 2, "تحدي طبخ: نفس المكونات، وكل واحد يطلع طبق مختلف، والتذوق أعمى.", "Cooking challenge: same ingredients, two different dishes, blind tasting."),
  dare("mix_memory_map", "connection", 1, "ارسموا خريطة لأماكن ذكرياتكم وعلّموا على مكان نفسكم ترجعوله.", "Draw a map of your memory places and mark one you want to revisit."),
  dare("mix_compliment_chain", "romance", 1, "سلسلة مجاملات: كل مجاملة لازم تبدأ بآخر كلمة في اللي قبلها.", "Compliment chain: each compliment must start with the last word of the previous one."),
  dare("mix_silent_date", "connection", 2, "عشر دقايق تواصل من غير كلام: إشارات وكتابة ولمس بس.", "Ten minutes communicating without speech: gestures, writing, and touch only."),
  dare("mix_role_reverse", "surprise", 2, "بدّلوا الأدوار المعتادة في البيت ساعة كاملة، بجدية مضحكة.", "Swap your usual household roles for a full hour, played seriously-funny."),
  dare("mix_wish_list", "romance", 1, "كل واحد يكتب خمس أمنيات صغيرة، واختاروا واحدة تتحقق الأسبوع ده.", "Each writes five small wishes; pick one to make real this week."),
  dare("mix_story_build", "fun", 1, "ابنوا حكاية بالتناوب، جملة وجملة، لحد ما توصلوا لنهاية رومانسية.", "Build a story turn by turn, sentence by sentence, to a romantic ending."),
  dare("mix_gratitude", "connection", 1, "ثلاث شكرات محددة من الأسبوع ده، من غير كلمة «شكرًا» العامة.", "Three specific gratitudes from this week — no generic 'thanks'."),
];

export const OPEN_SOURCE_PACK4_TRUTH_QUESTIONS: TruthQuestion[] = [
  /* deep-talk remaining category themes (MIT, adapted) */
  truth("deep_about", "connection", 1, "إيه حاجة الناس بتفهمها غلط عنك دايمًا؟", "What do people always misunderstand about you?"),
  truth("deep_past", "memories", 2, "إيه لحظة من ماضيك لسه بتأثر على قراراتك؟", "Which moment from your past still shapes your decisions?"),
  truth("deep_rel", "connection", 2, "إيه أكتر حاجة اتعلمتها عن نفسك من علاقتنا؟", "What have you learned about yourself from our relationship?"),
  truth("deep_pillow", "desire", 3, "إيه همسة نفسك تسمعها قبل النوم؟", "What whisper do you want to hear before sleep?"),
  truth("deep_spec", "future", 1, "لو حياتنا فيلم، إيه اسم الفصل اللي احنا فيه؟", "If our life were a film, what is this chapter called?"),
  truth("deep_flirt", "desire", 2, "إيه حركة صغيرة مني بتولّعك فورًا؟", "What small move of mine sparks you instantly?"),
  truth("deep_conf", "boundaries", 3, "اعترف بحاجة خجلان تقولها من زمان.", "Confess something you have been shy to say for a long time."),
  truth("deep_rnd", "connection", 1, "إيه أغرب حاجة حصلتلك ولسه مش مصدقها؟", "What is the strangest thing that ever happened to you?"),
  truth("deep_nice", "memories", 1, "إيه ألطف حاجة حد عملهالك من غير سبب؟", "The kindest thing anyone did for you for no reason?"),
  truth("deep_ask", "future", 2, "لو تقدر تسأل نفسك بعد عشر سنين سؤال واحد، هيكون إيه؟", "One question for yourself in ten years — what would it be?"),
  /* SPICE level-3 filtered themes (MIT, adapted) */
  truth("spice3_want_more", "desire", 3, "إيه حاجة نفسك نعملها أكتر ومش بنعملها كفاية؟", "What do you want us to do more of that we rarely do?"),
  truth("spice3_fantasy_safe", "desire", 3, "قول خيال آمن نفسك نجربه في حدودنا المتفق عليها.", "Share a safe fantasy you would like to try within our agreed limits."),
  truth("spice3_turnoff", "boundaries", 2, "إيه حاجة بتطفيك فورًا ولازم أعرفها؟", "What switches you off instantly that I should know?"),
  truth("spice3_best_night", "memories", 3, "اوصف أحلى ليلة بينا من وجهة نظرك، بالتفاصيل اللي فاكرها.", "Describe our best night from your side, with the details you remember."),
  truth("spice3_body", "desire", 2, "إيه جزء في جسمك بتحب أركز عليه أكتر؟", "Where on your body do you want more of my attention?"),
  truth("spice3_limit_check", "boundaries", 2, "في حد اتغير عندك مؤخرًا ولازم نراجعه سوا؟", "Has any boundary of yours shifted lately that we should revisit together?"),
  /* busybar party prompts reworked for two (MIT themes) */
  truth("ds_wingman", "connection", 1, "لو هتعرّفني على حد من أول وجديد، هتقول عني إيه؟", "If you introduced me from scratch, what would you say about me?"),
  truth("ds_secret_type_q", "desire", 2, "إيه نوعك السري، وأنا قريب منه قد إيه بصراحة؟", "What is your secret type, and honestly how close am I?"),
  truth("ds_green_flag_q", "connection", 1, "إيه علامة خضرا بتكسبك فورًا في أي حد؟", "What green flag wins you over instantly in anyone?"),
  truth("ds_fake_hobby", "memories", 1, "عمرك مثّلت إنك بتحب هواية عشان تعجب حد؟", "Have you ever faked liking a hobby to impress someone?"),
  truth("ds_cute_hot", "desire", 1, "تفضل يتقالك حلو ولا جذاب؟ وليه؟", "Would you rather be called cute or hot? Why?"),
  truth("ds_confidence", "connection", 1, "الثقة ولا الشكل؟ دافع عن اختيارك.", "Confidence or looks? Defend your pick."),
  truth("ds_useless_talent", "connection", 1, "إيه أتفه موهبة غزل عندك؟", "What is your most useless flirting talent?"),
  truth("ds_blush", "desire", 1, "إيه مجاملة بتخليك تتكسف كل مرة؟", "What compliment makes you blush every time?"),
  /* dekadem remaining conversation themes (CC0, adapted) */
  truth("dek_morning", "connection", 1, "إيه أول حاجة بتعملها الصبح وبتظبط يومك؟", "What is the first thing you do in the morning that sets your day?"),
  truth("dek_travel", "future", 1, "لو نسافر بكرة من غير تخطيط، هنروح فين؟", "If we traveled tomorrow with no plan, where would we go?"),
  truth("dek_food", "memories", 1, "إيه أكلة مرتبطة عندك بذكرى حلوة؟", "Which dish is tied to a happy memory for you?"),
  truth("dek_dream_job", "future", 1, "لو الفلوس مش مشكلة، هتشتغل إيه؟", "If money were no issue, what work would you do?"),
  truth("dek_childhood", "memories", 1, "إيه لعبة طفولة نفسك نلعبها سوا دلوقتي؟", "Which childhood game do you want us to play now?"),
  truth("dek_fear", "boundaries", 2, "إيه خوف صغير نفسك تتغلب عليه معايا؟", "What small fear do you want to overcome with me?"),
  truth("dek_proud", "connection", 1, "إيه إنجاز صغير فخور بيه ومحدش يعرفه؟", "A small achievement you are proud of that nobody knows?"),
  truth("dek_home", "future", 1, "بيت أحلامك شكله إيه بالتفصيل؟", "Describe your dream home in detail."),
  /* Free Couple Games remaining set themes (CC BY 4.0, adapted) */
  truth("fcg_checkin", "connection", 1, "من واحد لعشرة، طاقتك في العلاقة النهاردة كام؟ وليه؟", "One to ten, your relationship energy today? Why?"),
  truth("fcg_still_love", "desire", 2, "هتفضل تحبني لو بقيت أغني في الحمام كل يوم؟", "Would you still love me if I sang in the shower daily?"),
  truth("fcg_newlywed", "memories", 1, "إيه أكتر حاجة فاجأتك فيّا بعد ما قربنا؟", "What surprised you most about me after we got close?"),
  truth("fcg_longdistance", "connection", 2, "لو بعدنا فترة، إيه طقس صغير هيخلينا قريبين؟", "If we were apart a while, what small ritual would keep us close?"),
  truth("fcg_21q", "future", 1, "سؤال واحد نفسك تسألهولي من زمان ولسه ما سألتوش؟", "One question you have wanted to ask me for ages?"),
  truth("fcg_quiz", "connection", 1, "خمّن: إيه أكتر حاجة بتضحكني من غير ما تفكر؟", "Guess: what makes me laugh hardest, no thinking?"),
];
