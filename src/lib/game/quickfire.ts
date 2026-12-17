/**
 * QUICKFIRE COUPLES — game modes adapted 2026-12-17 from the unused
 * Free Couple Games question sets (lvheguo5-hub/couple-questions,
 * CC BY 4.0, https://freecouplegames.com — attribution in
 * docs/open-source-content.md and in-app credits; changes: translated
 * into Egyptian Arabic and adapted to AFTER HOURS shapes), with prompt
 * themes also informed by DeepShift-Dev/busybar-table-talk-spicy (MIT)
 * and Hiberius/couples-card-game (MIT). All wording below is original
 * Arabic/English written for this app around generic game formats.
 */

export interface QuickfirePrompt {
  id: string;
  ar: string;
  en: string;
}

export interface QuickfireMode {
  id: string;
  titleAr: string;
  titleEn: string;
  howAr: string;
  howEn: string;
  prompts: QuickfirePrompt[];
}

function mode(
  id: string,
  titleAr: string,
  titleEn: string,
  howAr: string,
  howEn: string,
  rows: Array<[string, string]>,
): QuickfireMode {
  return {
    id,
    titleAr,
    titleEn,
    howAr,
    howEn,
    prompts: rows.map(([ar, en], i) => ({ id: `${id}_${i + 1}`, ar, en })),
  };
}

export const QUICKFIRE_MODES: QuickfireMode[] = [
  mode(
    "never",
    "عمري ما عملتها",
    "Never Have I Ever",
    "اقرأ الجملة، واللي عملها قبل كده يعترف ويحكي في سطر. التخطي دايمًا من غير عقوبة.",
    "Read the line; whoever has done it confesses in one line. Passing is always penalty-free.",
    [
      ["عمري ما رديت على سلام مش ليا أصلًا.", "Never have I ever waved back at someone greeting a different person."],
      ["عمري ما نسيت أهم حاجة في شنطة سفر.", "Never have I ever packed for a trip and forgotten the one item I needed most."],
      ["عمري ما بعت رسالة للشات الغلط.", "Never have I ever sent a message to the wrong chat."],
      ["عمري ما نمت قبل نهاية فيلم أنا اللي اخترته.", "Never have I ever fallen asleep before the end of a film I chose."],
      ["عمري ما حاولت أطبخ أكلة مطعم في البيت وفشلت.", "Never have I ever tried to recreate a restaurant dish at home and failed."],
      ["عمري ما اتكلمت مع حيوان كأنه فاهمني.", "Never have I ever talked to a pet like it understood every word."],
      ["عمري ما رقصت لوحدي قدام المراية.", "Never have I ever danced alone in front of a mirror."],
      ["عمري ما أكلت آخر حتة حلو وسكت.", "Never have I ever eaten the last sweet and said nothing."],
      ["عمري ما مثّلت إني فاهم وأنا تايه تمامًا.", "Never have I ever pretended to understand while completely lost."],
      ["عمري ما غنيت في العربية بصوت عالي عند إشارة.", "Never have I ever sung loudly in the car at a red light."],
      ["عمري ما اشتريت حاجة بس عشان شكلها عجبني.", "Never have I ever bought something only because it looked cute."],
      ["عمري ما صحيت من النوم وأنا مش عارف أنا فين.", "Never have I ever woken up not knowing where I was."],
    ],
  ),
  mode(
    "likely",
    "مين الأقرب؟",
    "Most Likely To",
    "عدّوا لتلاتة واشاوروا على اللي ينطبق عليه الكلام، وبعدين قولوا ليه.",
    "Count to three and point at whoever fits, then say why.",
    [
      ["مين الأقرب يخطط لخروجة مفاجأة؟", "Who is most likely to plan a surprise day out?"],
      ["مين الأقرب يفتكر تفصيلة صغيرة من سنين؟", "Who is most likely to remember a tiny detail from years ago?"],
      ["مين الأقرب يرقص وهو بيطبخ؟", "Who is most likely to start dancing while cooking?"],
      ["مين الأقرب يجيب أكل زيادة عن اللزوم لمشوار قصير؟", "Who is most likely to bring too many snacks for a short trip?"],
      ["مين الأقرب يصاحب كلب حد غريب؟", "Who is most likely to befriend a stranger's dog?"],
      ["مين الأقرب ينام في نص الفيلم؟", "Who is most likely to fall asleep mid-film?"],
      ["مين الأقرب ينسى هو دخل الأوضة ليه؟", "Who is most likely to forget why they walked into a room?"],
      ["مين الأقرب يكسب أي نقاش بالهدوء؟", "Who is most likely to win any argument by staying calm?"],
      ["مين الأقرب يحوّل مشوار عادي لمغامرة؟", "Who is most likely to turn an ordinary errand into an adventure?"],
      ["مين الأقرب يحتفظ بحاجة قديمة عشان الذكرى؟", "Who is most likely to keep an old thing for the memory?"],
      ["مين الأقرب يضحك في وقت غلط؟", "Who is most likely to laugh at the wrong moment?"],
      ["مين الأقرب يجهّز شنطته قبل السفر بأسبوع؟", "Who is most likely to pack a week before a trip?"],
    ],
  ),
  mode(
    "either",
    "دي ولا دي؟",
    "This or That",
    "كل واحد يختار بسرعة من غير تفكير طويل، وبعدين قارنوا اختياراتكم.",
    "Each picks fast without overthinking, then compare choices.",
    [
      ["فطار بدري ولا برانش متأخر؟", "Early breakfast or late brunch?"],
      ["فيلم دافي في البيت ولا مشي بالليل؟", "Cozy movie at home or an evening walk?"],
      ["حاجة حلوة ولا حاجة مالحة؟", "Something sweet or something salty?"],
      ["صباح على البحر ولا عصر في الجبل؟", "Beach morning or mountain afternoon?"],
      ["نخطط بدري ولا نقرر على طول؟", "Plan it early or decide spontaneously?"],
      ["قهوة ولا شاي بالنعناع؟", "Coffee or mint tea?"],
      ["سفرة طويلة بالعربية ولا طيارة قصيرة؟", "Long road trip or short flight?"],
      ["نوم بدري ولا سهرة طويلة؟", "Early night or long late night?"],
      ["هدية مفاجأة ولا هدية من اختيارك؟", "Surprise gift or one you chose yourself?"],
      ["بيت هادي ولا مدينة صاحية؟", "Quiet house or lively city?"],
      ["أغنية قديمة ولا أغنية جديدة؟", "Old song or new song?"],
      ["حضن طويل ولا قبلة سريعة؟", "Long hug or quick kiss?"],
    ],
  ),
  mode(
    "twotruths",
    "حقيقتين وكدبة",
    "Two Truths, One Lie",
    "ابنِ ثلاث جمل حوالين الموضوع: اتنين صح وواحدة كدب، وشريكك يخمّن.",
    "Build three statements around the topic: two true, one lie; your partner guesses.",
    [
      ["ثلاث جمل عن قاعدة طفولة اتبعتها أو كسرتها.", "Three statements about a childhood rule you followed or broke."],
      ["ثلاث جمل عن أكلة حبيتها أو بوّظتها أو تجنبتها.", "Three statements about a meal you loved, ruined, or avoided."],
      ["ثلاث جمل عن مهارة حاولت تتعلمها قبل ما نتقابل.", "Three statements about a skill you tried to learn before we met."],
      ["ثلاث جمل عن لحظة حسيت فيها بشجاعة مفاجئة.", "Three statements about a moment you felt unexpectedly brave."],
      ["ثلاث جمل عن سفرية ما مشيتش زي الخطة.", "Three statements about a trip that did not go to plan."],
      ["ثلاث جمل عن أول شغل أو أول مصروف.", "Three statements about a first job or first paycheck."],
      ["ثلاث جمل عن موقف محرج لسه بيضحكك.", "Three statements about an embarrassing moment that still makes you laugh."],
      ["ثلاث جمل عن حاجة نفسك تعملها قبل الأربعين.", "Three statements about something you want to do before forty."],
      ["ثلاث جمل عن صديق قديم أو جار لا يُنسى.", "Three statements about an old friend or unforgettable neighbor."],
      ["ثلاث جمل عن مرة ضعت فيها في مكان جديد.", "Three statements about a time you got lost somewhere new."],
      ["ثلاث جمل عن هدية غريبة جاتلك.", "Three statements about a strange gift you once received."],
      ["ثلاث جمل عن حلم غريب لسه فاكره.", "Three statements about a strange dream you still remember."],
    ],
  ),
  mode(
    "finish",
    "كمّل الجملة",
    "Finish My Sentence",
    "كمّل الجملة بأول حاجة تيجي في بالك، وبعدين اشرح في سطر.",
    "Finish the sentence with the first thing that comes to mind, then explain in one line.",
    [
      ["صباحنا الهادي المثالي بيبدأ بـ…", "Our perfect slow morning starts with…"],
      ["الأغنية اللي شبهنا هي…", "The song that feels most like us is…"],
      ["الحاجة اللي بنمد إيدنا عليها دايمًا هي…", "The snack we always reach for is…"],
      ["حاجة صغيرة بتخلي اليوم العادي أحلى هي…", "A tiny thing that makes an ordinary day better is…"],
      ["لو عندنا عصر فاضي تمامًا، هنعمل…", "If we had a completely free afternoon, we would…"],
      ["أكتر حاجة بحبها في ضحكتك هي…", "The thing I love most about your laugh is…"],
      ["المكان اللي نفسي نروحه سوا هو…", "The place I want us to visit together is…"],
      ["أول حاجة بفكر فيها لما أصحى هي…", "The first thing I think of when I wake up is…"],
      ["لو أقدر أوقف الزمن لحظة، هوقفها عند…", "If I could freeze one moment, it would be…"],
      ["الحاجة اللي اتعلمتها منك هي…", "Something I learned from you is…"],
      ["بيتنا في المستقبل شكله…", "Our future home looks like…"],
      ["أحلى مفاجأة ممكن تعملهالي هي…", "The best surprise you could give me is…"],
    ],
  ),
  mode(
    "flags",
    "علامة حمرا ولا خضرا؟",
    "Red Flag, Green Flag",
    "قولوا مع بعض: دي علامة حمرا ولا خضرا؟ ولو اختلفتوا، اشرحوا ليه.",
    "Say together: red flag or green flag? If you disagree, explain why.",
    [
      ["بيبص في موبايله وانت بتحكيله حكاية.", "They keep checking their phone while you tell a story."],
      ["بيبعت يطمن إنك وصلت البيت بعد الخروجة.", "They text to make sure you got home safely after a date."],
      ["بيخلي خطط الويك إند غامضة لآخر لحظة.", "They keep weekend plans vague until the last minute."],
      ["متحمس يعرفك على أصحابه المقربين بدري.", "They are excited to introduce you to close friends early."],
      ["يلغي معاد في آخر لحظة من غير سبب ولا بديل.", "They cancel last minute with no reason and no new time."],
      ["بيفتكر تفاصيل صغيرة قلتها من زمان.", "They remember tiny details you mentioned long ago."],
      ["بيتكلم عن كل علاقاته اللي فاتت بمرارة.", "They talk bitterly about every past relationship."],
      ["بيسأل عن يومك ويسمع للآخر.", "They ask about your day and actually listen."],
      ["بيغير من نجاحك بدل ما يفرحلك.", "They get jealous of your success instead of celebrating it."],
      ["بيعترف بغلطه من غير ما يبرر كتير.", "They admit mistakes without over-explaining."],
      ["بيختفي يومين وبعدين يرجع كأن مفيش حاجة.", "They vanish for two days then return like nothing happened."],
      ["بيحترم كلمة «لأ» من أول مرة.", "They respect a 'no' the first time it is said."],
    ],
  ),
  mode(
    "rather",
    "تختار إيه؟",
    "Would You Rather",
    "اختيار واحد بس، وبعده سبب واحد مقنع.",
    "One choice only, then one convincing reason.",
    [
      ["بيكنيك عند الشروق ولا مشي في المدينة نص الليل؟", "A sunrise picnic or a midnight city walk?"],
      ["نتعلم ركوب أمواج سوا ولا كورس طبخ بره؟", "Learn to surf together or take a cooking class abroad?"],
      ["نعيش أضحك يوم بينا تاني ولا نشوف ذكرى جواز جاية؟", "Relive our funniest day or see one future anniversary?"],
      ["ويك إند من غير نت في كوخ ولا نستكشف حي جديد؟", "An offline cabin weekend or exploring a new neighborhood?"],
      ["تعرف دايمًا إمتى التاني محتاج حضن ولا تشاركوا نفس الأحلام؟", "Always know when the other needs a hug, or share the same dreams?"],
      ["عشا فخم مرة ولا أكل بسيط كل يوم سوا؟", "One fancy dinner or simple meals together every day?"],
      ["تسافر للماضي يوم ولا للمستقبل يوم؟", "Travel one day to the past or one day to the future?"],
      ["تقرأ أفكار شريكك ولا يحس بمشاعرك من غير كلام؟", "Read your partner's thoughts or feel their mood wordlessly?"],
      ["بيت على البحر ولا بيت في الجبل؟", "A house by the sea or a house in the mountains?"],
      ["رقصة بطيئة كل ليلة ولا ضحكة كبيرة كل صباح؟", "A slow dance every night or a big laugh every morning?"],
      ["تعرف كل أسرار الماضي ولا تخطط لكل المستقبل؟", "Know every past secret or plan the whole future?"],
      ["هدية كبيرة مرة في السنة ولا مفاجآت صغيرة كل أسبوع؟", "One big gift a year or small surprises every week?"],
    ],
  ),
  mode(
    "hotseat",
    "الكرسي السخن",
    "Hot Seat",
    "واحد على الكرسي السخن يجاوب بصراحة، والتاني يسأل سؤال متابعة واحد بس.",
    "One partner in the hot seat answers honestly; the other asks one follow-up only.",
    [
      ["إيه حاجة اتغيرت فيك للأحسن من ساعة ما بقينا سوا؟", "One way you have changed for the better since we got together?"],
      ["إيه إزعاج صغير بيأثر على مزاجك أكتر ما بتعترف؟", "Which tiny inconvenience affects your mood more than you admit?"],
      ["إيه نوع مدح بيبقى مصدّق عندك فعلًا؟", "What kind of praise feels most believable to you?"],
      ["إيه قرار مشترك حاسس إننا أخدناه صح جدًا؟", "Which shared decision do you think we handled especially well?"],
      ["لو معاك سهرة مفاجأة وميزانية صغيرة، هتخطط لإيه؟", "With one surprise evening and a tiny budget, what would you plan?"],
      ["إيه خوف صغير لسه ما قلتوش بصوت عالي؟", "What small fear have you never said out loud?"],
      ["إمتى حسيت إنك أقرب ليا؟", "When have you felt closest to me?"],
      ["إيه عادة عندي نفسك أكملها على طول؟", "Which habit of mine do you want me to keep forever?"],
      ["إيه حاجة نفسك نجرّبها وخايف تقترحها؟", "Something you want us to try but hesitate to suggest?"],
      ["إيه ذكرى بينا بترجعلها لما تبقى تعبان؟", "Which memory of us do you return to when you are tired?"],
      ["إيه أكتر حاجة بتطمنك فيّا؟", "What reassures you most about me?"],
      ["لو تقدر تغيّر حاجة واحدة في روتيننا، هتكون إيه؟", "One thing you would change in our routine?"],
    ],
  ),
];

export const QUICKFIRE_PROMPT_COUNT = QUICKFIRE_MODES.reduce(
  (sum, m) => sum + m.prompts.length,
  0,
);
