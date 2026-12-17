/**
 * BOUNDARIES (Yes / No / Maybe) — adapted 2026-12-17 from
 * djedie/couple-communication-worksheets (MIT, Copyright (c) 2026 Djedie,
 * https://github.com/djedie/couple-communication-worksheets). Items were
 * filtered to couple-only, lower-risk prompts and translated into Arabic;
 * group, drug, scat/urine and other unsuitable worksheet items were
 * deliberately excluded. Check-in prompts come from the same repo's
 * intimacy check-in and desire-alignment worksheets.
 */
export const BOUNDARIES_SOURCE = {
  name: "djedie/couple-communication-worksheets",
  licence: "MIT",
  url: "https://github.com/djedie/couple-communication-worksheets",
};

export interface BoundaryItem {
  id: string;
  ar: string;
  en: string;
}

const rows: Array<[string, string]> = [
  ["تمثيل أدوار رومانسي بيننا", "Erotic roleplay together"],
  ["تجربة قيود خفيفة متفق عليها", "Playing with agreed light restraints"],
  ["استخدام لعبة زوجية معًا", "Using a sex toy together"],
  ["تغطية العينين أثناء اللعب", "Being blindfolded"],
  ["تغطية عيني شريكي أثناء اللعب", "Blindfolding my partner"],
  ["كلام جريء أثناء القرب", "Talking dirty"],
  ["إيقاع بطيء ومتأنٍّ", "Exploring slow sex"],
  ["كمامة خفيفة متفق عليها", "Using a gag"],
  ["مشابك حلمات", "Wearing nipple clamps"],
  ["ضرب خفيف متفق عليه على المؤخرة", "Spanking my partner"],
  ["تلقّي ضرب خفيف متفق عليه", "Being spanked"],
  ["شد الشعر بخفة", "Having my hair pulled"],
  ["شد شعر شريكي بخفة", "Pulling my partner's hair"],
  ["أن يقود شريكي الليلة", "Being dominated"],
  ["أن أقود أنا الليلة", "Dominating my partner"],
  ["وضعية 69", "Practicing 69"],
  ["تصوير أنفسنا بهاتفنا فقط", "Filming ourselves on our own phone"],
  ["ترك علامة حب", "Giving a hickey"],
  ["تلقّي علامة حب", "Receiving a hickey"],
  ["حبال ناعمة للربط الخفيف", "Using soft ropes"],
  ["ربط شريكي بخفة وباتفاق", "Tying up my partner"],
  ["أن أُربط بخفة وباتفاق", "Being tied up"],
  ["سوط خفيف متفق عليه", "Whipping my partner"],
  ["تلقّي سوط خفيف متفق عليه", "Being whipped"],
  ["استخدام أكل أثناء اللعب", "Using food during sex"],
  ["استكشاف المتعة الشرجية بالتدريج", "Exploring anal pleasure gradually"],
  ["مداعبة شرجية بالفم", "Giving anilingus"],
  ["تلقّي مداعبة شرجية بالفم", "Receiving anilingus"],
  ["إصبع شرجيًا لشريكي", "Giving a finger anally"],
  ["تلقّي إصبع شرجيًا", "Receiving a finger anally"],
  ["ممارسة الجنس الشرجي", "Practicing anal sex"],
  ["شمع دافئ على الجلد بحذر", "Having warm wax poured on my body"],
  ["سكب شمع دافئ على شريكي بحذر", "Pouring warm wax on my partner"],
  ["الاستمناء أمام شريكي", "Masturbating in front of my partner"],
  ["التحكم في توقيت النشوة وتأجيلها", "Practicing edging and orgasm control"],
];

export const BOUNDARY_ITEMS: BoundaryItem[] = rows.map(([ar, en], i) => ({
  id: `boundary_${i + 1}`,
  ar,
  en,
}));

export const CHECKIN_PROMPTS: BoundaryItem[] = ([
  ["إزاي حاسس ناحية قربنا الفترة دي؟", "How do I feel about our intimacy lately?"],
  ["إيه اللي حاسس إنه كويس وداعم دلوقتي؟", "What feels good or supportive right now?"],
  ["إيه اللي حاسس إنه ناقص أو مش واضح؟", "What feels a bit off, missing, or unclear?"],
  ["إيه اللي نفسي فيه أكتر، من غير ما يكون طلب ملزم؟", "What would I like more of (not a demand)?"],
  ["إيه اللي نفسي فيه أقل أو ناخد منه استراحة؟", "What would I like less of, or a pause from?"],
  ["حاجة صغيرة واحدة تساعد دلوقتي؟", "One small thing that would help right now?"],
  ["رغبات واضحة عندي دلوقتي؟", "Desires I feel clear about right now?"],
  ["رغبات لسه متردد أو فضولي ناحيتها؟", "Desires I feel unsure or curious about?"],
  ["رغبات مش مناسبة ليا في الوقت الحالي؟", "Desires that don't feel right for me at the moment?"],
  ["إيه معنى «ربما» عندي النهارده؟", "What does “Maybe” mean for me today?"],
  ["إيه اللي يساعدني أحس إننا متوافقين؟", "What helps me feel aligned with my partner?"],
  ["سؤال واحد نفسي نستكشفه سوا؟", "One question I'd like to explore together?"],
] as Array<[string, string]>).map(([ar, en], i) => ({ id: `checkin_${i + 1}`, ar, en }));
