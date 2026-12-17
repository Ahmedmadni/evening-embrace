import type { DareCard, DareCategory, DareIntensity } from "./dares";
import type { TruthCategory, TruthIntensity, TruthQuestion } from "./truth";

/**
 * OPEN-SOURCE CONTENT PACK — adapted 2026-12-17.
 *
 * Card ideas (pose / role / prop / aftercare / kiss / touch / truth) were
 * adapted and translated from the MIT-licensed "Couple Spark" content pack
 * in Chrisbetheking/couple-stark (Copyright (c) 2026 Couple Spark
 * Contributors), and truth-question themes from the MIT-licensed
 * davenport22/deep-talk-couples (Copyright (c) 2026 David Davenport +
 * contributors). Named position challenges below are original Arabic
 * guidance written for AFTER HOURS around classic, generic position names.
 *
 * No third-party images were copied: the position-image repositories found
 * on GitHub (e.g. raminr77/random-sex-position, NXConner/ex-pose-positions)
 * scrape their artwork from sexpositions.club, so the asset licence could
 * not be verified even though the code is MIT. Full source/licence record:
 * docs/open-source-content.md.
 */

export const OPEN_SOURCE_PACK_SOURCES = [
  {
    name: "Chrisbetheking/couple-stark (Couple Spark)",
    url: "https://github.com/Chrisbetheking/couple-stark",
    licence: "MIT",
    usedFor: "pose, role, prop, aftercare, kiss, touch and truth card ideas, translated and adapted",
  },
  {
    name: "davenport22/deep-talk-couples",
    url: "https://github.com/davenport22/deep-talk-couples",
    licence: "MIT",
    usedFor: "deep-talk truth question themes, translated and adapted",
  },
] as const;

const REWARD: Record<DareIntensity, number> = { 1: 15, 2: 25, 3: 40 };

function dare(
  id: string,
  category: DareCategory,
  intensity: DareIntensity,
  textAr: string,
  textEn: string,
): DareCard {
  return {
    id: `os_${id}`,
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
  return { id: `os_${id}`, category, intensity, textAr, textEn, enabled: true };
}

/* ------------------------------------------------------- position challenges */

const POSITION_DARES: DareCard[] = [
  dare("pose_lap", "private", 2,
    "تحدي وضعية: حضن الحضن على الكنبة دقيقة كاملة من غير ما حد يقوم.",
    "Position challenge: lap cuddle on the sofa for a full minute, nobody stands up."),
  dare("pose_back_hug", "romance", 2,
    "تحدي وضعية: حضن من ورا وانتوا واقفين ٤٥ ثانية، واللي قدام يختار إيقاع التأرجح.",
    "Position challenge: standing back hug for 45 seconds; the one in front sets the sway."),
  dare("pose_bedside", "private", 2,
    "تحدي وضعية: قعدة على طرف السرير وقبلة عميقة دقيقة، إيدين على الخصر بس.",
    "Position challenge: seated on the bedside, a deep kiss for a minute, hands on waists only."),
  dare("pose_mirror", "surprise", 2,
    "تحدي وضعية: وقفة قريبة قدام المراية ٤٥ ثانية، وكل واحد يقول تفصيلة واحدة عجباه في التاني.",
    "Position challenge: stand close at the mirror for 45 seconds; each names one detail they love."),
  dare("pose_wall", "private", 3,
    "تحدي وضعية: واحد يسند على الحيطة والتاني يقرب منه ببطء شديد لحد ما يلمسه.",
    "Position challenge: one leans on the wall, the other approaches very slowly until contact."),
  dare("pose_sofa_only", "surprise", 3,
    "تحدي وضعية: الجولة دي كلها على الكنبة، البطاقة الجاية تتنفذ من غير ما حد يقف.",
    "Position challenge: sofa only — play the next card without either of you standing."),
  dare("pose_partner_sets", "private", 3,
    "تحدي وضعية: شريكك يختار وضعية مريحة للكبار ويثبتها دقيقة، وانت تقول إحساسك بصوت واضح.",
    "Position challenge: your partner sets a comfortable adult pose and holds it a minute; say how it feels out loud."),
  dare("pose_repeat_favorite", "private", 3,
    "تحدي وضعية: كرروا وضعيتكم المفضلة الليلة مرة تانية، بس أبطأ من أول مرة.",
    "Position challenge: repeat tonight's favorite position once more, slower than the first time."),
  dare("pose_classic", "private", 3,
    "تحدي وضعية: الوضعية الكلاسيكية وجهًا لوجه، مع تواصل بصري ووسادة تحت الخصر للراحة.",
    "Position challenge: the classic face-to-face position, eye contact held, a pillow under the hips for comfort."),
  dare("pose_spoon", "private", 3,
    "تحدي وضعية: وضعية الملعقة على جنبكم، حضن كامل وإيقاع هادي يزيد بالتدريج.",
    "Position challenge: spooning on your sides, full-body hug, a slow rhythm that builds gradually."),
  dare("pose_riding", "private", 3,
    "تحدي وضعية: وضعية الركوب، اللي فوق يتحكم في الإيقاع والعمق واللي تحت يوجّه بكلامه.",
    "Position challenge: riding position — the one on top controls rhythm and depth, the one below guides with words."),
  dare("pose_from_behind", "private", 3,
    "تحدي وضعية: من ورا على أربع أو واقفين، مع إيد حنينة على الظهر وكلمة أمان متفق عليها.",
    "Position challenge: from behind, on all fours or standing, a gentle hand on the back and an agreed safe word."),
  dare("pose_chair", "private", 3,
    "تحدي وضعية: على كرسي ثابت، واحد قاعد والتاني في حضنه وجهًا لوجه، حركة بطيئة ومتحكم فيها.",
    "Position challenge: on a sturdy chair, one seated and the other in their lap face-to-face, slow controlled movement."),
  dare("pose_side_scissors", "private", 3,
    "تحدي وضعية: على جنبكم وجهًا لوجه ورجلين متعاكسة زي المقص، قُرب كامل وحركة صغيرة.",
    "Position challenge: side-lying face-to-face with legs scissored, full closeness and small movements."),
];

/* ---------------------------------------------------------------- role play */

const ROLE_DARES: DareCard[] = [
  dare("role_first_date", "fun", 2,
    "تمثيل: بعد أول مقابلة عند الباب، ولا واحد فيكم عاوز يمشي.",
    "Role play: after a first date at the door, neither of you wants to leave."),
  dare("role_reunion", "romance", 2,
    "تمثيل: لقاء بعد غياب طويل، حضن ٦٠ ثانية قبل أي كلام.",
    "Role play: a long-awaited reunion — hug for 60 seconds before any words."),
  dare("role_boss", "command", 3,
    "تمثيل: مدير وموظف مطيع، ثلاث أوامر والردود بصوت واطي بس.",
    "Role play: boss and obedient staff — three commands, low replies only."),
  dare("role_photographer", "surprise", 3,
    "تمثيل: مصور وموديل، ثلاث وضعيات حميمة من غير ما الوش يبان.",
    "Role play: photographer and model — three intimate poses, no faces shown."),
  dare("role_strangers", "fun", 3,
    "تمثيل: غرباء في مكان عام، اتعرفوا على بعض من أول وجديد وهدفكم الكنبة.",
    "Role play: strangers in a public place — flirt from scratch, aim for the sofa."),
  dare("role_doctor", "fun", 3,
    "تمثيل: دكتور بيقيس نبض القلب، وكل مرة يقرب أكتر من اللي قبلها.",
    "Role play: a doctor checks the heartbeat and gets closer every time."),
  dare("role_tutor", "command", 3,
    "تمثيل: مدرس وطالب مشاغب، كل إجابة غلط تمنها قبلة.",
    "Role play: tutor and mischievous student — every wrong answer costs a kiss."),
  dare("role_bodyguard", "surprise", 3,
    "تمثيل: حارس شخصي ما يبعدش أكتر من نص خطوة، حماية قريبة طول الجولة.",
    "Role play: a bodyguard who never stays more than half a step away, close protection all round."),
  dare("role_commander", "command", 3,
    "تمثيل: قائد ومطيع، ثلاث كلمات بس مسموحة لمدة دقيقتين.",
    "Role play: commander and obedient one — only three words allowed for two minutes."),
  dare("role_makeup", "romance", 3,
    "تمثيل: اتنين متخاصمين بيتصالحوا، الكلام بينكر والجسم بيقرب.",
    "Role play: two lovers making up — words deny, bodies move close."),
];

/* --------------------------------------------------------------------- props */

const PROP_DARES: DareCard[] = [
  dare("prop_blindfold", "surprise", 2,
    "أداة: غمّي عين شريكك ٦٠ ثانية، صوته بس يقول: كويس، أبطأ، أو وقّف.",
    "Prop: blindfold your partner for 60 seconds; their voice only says good, slower, or stop."),
  dare("prop_mirror", "romance", 2,
    "أداة: حضن قدام المراية ٦٠ ثانية، وسمّي تفصيلة واحدة مثيرة في شريكك.",
    "Prop: mirror hug for 60 seconds; name one sexy detail about your partner."),
  dare("prop_ice", "private", 3,
    "أداة: مكعب تلج يمشي ببطء عند عظمة الترقوة ١٠ ثواني، وبعده قبلة دافية.",
    "Prop: an ice cube traced slowly along the collarbone for 10 seconds, then a warm kiss."),
  dare("prop_lipstick", "private", 3,
    "أداة: علامة روج في مكان خاص ما حدش يشوفه غيركم.",
    "Prop: a lipstick mark somewhere private that only you two will see."),
  dare("prop_scarf_route", "private", 3,
    "أداة: إيشارب حرير يمشي من المعصم لحد الرقبة ببطء شديد.",
    "Prop: a silk scarf travelling very slowly from wrist to neck."),
  dare("prop_scarf_wrist", "command", 3,
    "أداة: اربط معصم واحد بالإيشارب برفق ٩٠ ثانية، من غير عقد ضيقة وبموافقة واضحة.",
    "Prop: softly restrain one wrist with a scarf for 90 seconds — no tight knots, clear consent first."),
  dare("prop_one_button", "private", 3,
    "أداة: جولة القميص أو الروب، افتح مكان واحد بس وسيب الباقي للبطاقة الجاية.",
    "Prop: shirt-or-robe round — undo one spot only and leave the rest for the next card."),
  dare("prop_toy_rules", "private", 3,
    "أداة: أي لعبة خاصة بموافقة الطرفين بس، واتفقوا على القواعد وكلمة الأمان قبل ما تبدأوا.",
    "Prop: a toy only with a mutual yes — agree the rules and safe word before starting."),
];

/* --------------------------------------------------------------- kiss & touch */

const TOUCH_DARES: DareCard[] = [
  dare("touch_slow_kiss", "romance", 1,
    "قبلة بطيئة ٣٠ ثانية من غير إيدين، الشفايف بس هي اللي تتكلم.",
    "A slow 30-second kiss with no hands — lips do all the talking."),
  dare("touch_neck", "romance", 2,
    "قبّل رقبة شريكك ببطء من ورا ودنه لحد كتفه، وراقب رد فعله.",
    "Kiss your partner's neck slowly from behind the ear to the shoulder, watching their reaction."),
  dare("touch_massage", "connection", 1,
    "مساج كتفين خمس دقايق، واللي بيتلقى يقول إيه أكتر مكان محتاج ضغط.",
    "A five-minute shoulder massage; the receiver says where pressure is needed most."),
  dare("touch_hands_only", "private", 2,
    "دقيقة كاملة إيدين بس: اكتشف جسم شريكك من فوق الهدوم واسأله إيه الأحلى.",
    "One full minute of hands only: explore over clothes and ask what feels best."),
  dare("touch_tease_pause", "private", 3,
    "قرّب لحد ما تلمس تقريبًا، وبعدين وقّف وابتسم، وكرر ثلاث مرات قبل اللمسة الحقيقية.",
    "Move in until you almost touch, pause and smile — repeat three times before the real touch."),
  dare("touch_whisper", "private", 3,
    "اهمس في ودن شريكك: عاوز أسمعك تطلب مني أكمل، وبعدين قبّله مرة واحدة بس.",
    "Whisper: I want to hear you ask me to continue — then kiss once only."),
  dare("touch_no_pretend", "private", 3,
    "اهمس: ما تمثلش إنك مؤدب الليلة، وبعدين قبلة واحدة وسيبه يطلب التانية.",
    "Whisper: don't pretend to be good tonight — one kiss, then let them ask for the next."),
  dare("touch_ask_kind", "command", 3,
    "اسأل شريكك بصوت واطي: عاوزها إزاي الليلة؟ ونفّذ اللي يختاره بالحرف.",
    "Ask your partner quietly: how do you want it tonight? Then do exactly what they choose."),
  dare("touch_heartbeat", "connection", 1,
    "حط راسك على صدر شريكك دقيقة واسمع نبضه، وقوله إمتى حسّيته بيزيد.",
    "Rest your head on your partner's chest for a minute, listen to the heartbeat, say when it quickened."),
  dare("touch_dance_close", "romance", 1,
    "رقصة بطيئة على أغنية بتحبوها، جسم لجسم من غير مسافة.",
    "A slow dance to a song you both love, body to body with no distance."),
];

/* ----------------------------------------------------------------- aftercare */

const AFTERCARE_DARES: DareCard[] = [
  dare("care_cuddle", "connection", 1,
    "عناية: حضن دقيقة كاملة من غير موبايلات ولا كلام عن الشغل.",
    "Aftercare: cuddle for a full minute, no phones and no work talk."),
  dare("care_water", "connection", 1,
    "عناية: هات لشريكك مية واسأله: كنت مرتاح؟ في حاجة وجعتك أو ضايقتك؟",
    "Aftercare: bring your partner water and ask: were you comfortable? Anything hurt or bother you?"),
  dare("care_best_moment", "connection", 1,
    "عناية: كل واحد يسمي أحلى لحظة في الليلة وليه.",
    "Aftercare: each of you names the best moment of the night and why."),
  dare("care_praise", "romance", 1,
    "عناية: امدح رد فعل معين من شريكك الليلة بالتفصيل.",
    "Aftercare: praise one specific reaction from your partner tonight, in detail."),
  dare("care_next_time", "connection", 1,
    "عناية: قول حاجة واحدة عاوز تجربها تاني أو لأول مرة المرة الجاية.",
    "Aftercare: name one thing you want to repeat, or try for the first time, next time."),
  dare("care_check", "connection", 1,
    "عناية: اتأكد إن مفيش أي إحساس وحش أو ندم، ولو فيه اتكلموا عنه بهدوء دلوقتي.",
    "Aftercare: check there is no discomfort or regret; if there is, talk about it calmly now."),
  dare("care_forehead", "romance", 1,
    "عناية: قبلة على الجبين ورجعوا لأسمائكم العادية وضحكة خفيفة.",
    "Aftercare: a forehead kiss, back to your everyday names, and a soft laugh."),
  dare("care_level_down", "connection", 2,
    "عناية: لو الليلة كانت تقيلة، اتفقوا تنزلوا مستوى واحد المرة الجاية من غير أي إحراج.",
    "Aftercare: if tonight was too much, agree to drop one level next time, no embarrassment."),
];

export const OPEN_SOURCE_DARES: DareCard[] = [
  ...POSITION_DARES,
  ...ROLE_DARES,
  ...PROP_DARES,
  ...TOUCH_DARES,
  ...AFTERCARE_DARES,
];

/* --------------------------------------------------------------------- truth */

export const OPEN_SOURCE_TRUTH_QUESTIONS: TruthQuestion[] = [
  truth("truth_comfort", "connection", 1,
    "تحب أدلّعك إزاي الليلة؟",
    "How do you want me to pamper you tonight?"),
  truth("truth_close_moment", "connection", 1,
    "إيه أكتر لحظة بتحبها لما بقرب منك؟",
    "What moment of me getting close do you like most?"),
  truth("truth_call_me", "desire", 1,
    "تحب أناديك بإيه الليلة؟",
    "What should I call you tonight?"),
  truth("truth_flirty", "desire", 1,
    "إمتى آخر مرة حسّيت إني بغازلك بجد؟",
    "When did you last feel I was really flirting with you?"),
  truth("truth_kiss_where", "desire", 1,
    "بتحب تتقبّل فين؟ ابدأ بإجابة آمنة.",
    "Where do you like being kissed? Start with a safe answer."),
  truth("truth_one_action", "desire", 2,
    "لو الليلة مسموح بحركة واحدة بس: قبلة، حضن، ولا قُرب من غير لمس؟",
    "If tonight allowed one action only: a kiss, a cuddle, or closeness without touch?"),
  truth("truth_proud", "connection", 1,
    "إيه حاجة فخور بيها في السر ونادرًا ما بتتكلم عنها؟",
    "What are you secretly proud of that you rarely talk about?"),
  truth("truth_becoming", "future", 1,
    "إيه النسخة من نفسك اللي بتحاول تبقى عليها الفترة دي؟",
    "Which version of yourself are you trying to become lately?"),
  truth("truth_desired_words", "desire", 2,
    "إيه جملة لو سمعتها مني دلوقتي هتولّعك؟",
    "What sentence from me right now would set you on fire?"),
  truth("truth_fantasy_talk", "desire", 3,
    "إيه خيال نفسك نتكلم عنه الليلة من غير التزام ننفذه؟",
    "What fantasy would you like to talk about tonight with no obligation to do it?"),
  truth("truth_lead", "boundaries", 2,
    "بتحب تقود الليلة ولا تتقاد؟ وإمتى بيتغير ده؟",
    "Do you like leading the night or being led — and when does that change?"),
  truth("truth_pace", "desire", 2,
    "إيقاعك المفضل: بطيء وممتد ولا سريع ومكثف؟",
    "Your preferred pace: slow and drawn out, or fast and intense?"),
  truth("truth_place", "future", 2,
    "إيه مكان في البيت نفسك نجرب فيه لحظة خاصة؟",
    "Which place at home would you like to try a private moment in?"),
  truth("truth_boundary_soft", "boundaries", 2,
    "إيه حاجة حدودك فيها لينة وممكن تتغير مع الثقة؟",
    "Where is a boundary of yours soft and might shift with trust?"),
  truth("truth_afterglow", "connection", 1,
    "بعد ما نخلص، بتحب حضن وكلام ولا هدوء ونوم؟",
    "Afterwards, do you prefer cuddling and talking, or quiet and sleep?"),
  truth("truth_new_position", "desire", 3,
    "تحب نجرب وضعية جديدة الليلة ولا نرجع للمفضلة؟ وليه؟",
    "Try a new position tonight or return to the favorite — and why?"),
  truth("truth_choose_three", "desire", 3,
    "تحب تختار من ثلاث وضعيات أعرضهم عليك ولا تسيب الاختيار ليّ؟",
    "Choose from three positions I offer, or leave the choice to me?"),
  truth("truth_grateful", "memories", 1,
    "إيه حاجة عملتها الفترة اللي فاتت ولسه ممتن ليها؟",
    "What did I do recently that you are still grateful for?"),
];
