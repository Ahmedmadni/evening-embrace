import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  CircleAlert,
  Droplets,
  HeartHandshake,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AhButton, Panel, SectionTitle } from "@/components/afterhours/base";
import { LEVEL_ORDER, PREFERENCE_ITEMS } from "@/lib/game/constants";
import type { GameLevel, PreferenceChoice } from "@/lib/game/types";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import { useRemoteNightPreparation } from "@/lib/remote/nightPreparation";

const LEVELS: Array<{ value: GameLevel; ar: string; en: string; hintAr: string; hintEn: string }> = [
  { value: "romantic", ar: "رومانسي", en: "Romantic", hintAr: "أسئلة وذكريات وتحديات خفيفة", hintEn: "Questions, memories and light dares" },
  { value: "hot", ar: "جريء", en: "Bold", hintAr: "يضيف تحديات ومكافآت أكثر جرأة", hintEn: "Adds bolder dares and rewards" },
  { value: "after_hours", ar: "للكبار", en: "After Hours", hintAr: "أوسع مستوى للبطاقات والاختيارات الخاصة", hintEn: "Widest set of private cards and choices" },
];

const COPY: Record<string, { ar: string; en: string }> = {
  memories: { ar: "ذكرياتنا", en: "Memories" },
  compliments: { ar: "كلام حلو ومجاملات", en: "Compliments" },
  deep_questions: { ar: "أسئلة عميقة", en: "Deep questions" },
  guess_partner: { ar: "خمن إجابة الطرف التاني", en: "Guess your partner" },
  light_dares: { ar: "تحديات خفيفة", en: "Light dares" },
  bold_dares: { ar: "تحديات جريئة", en: "Bold dares" },
  surprise_round: { ar: "جولة مفاجأة", en: "Surprise round" },
  private_rewards: { ar: "مكافآت حميمة", en: "Private rewards" },
  winner_command: { ar: "حكم الفائز", en: "Winner's command" },
  partner_pick: { ar: "اختيار الطرف الآخر", en: "Partner pick" },
  mystery_card: { ar: "بطاقة غامضة", en: "Mystery card" },
  private_deck: { ar: "بطاقات خاصة", en: "Private deck" },
};

const GUIDANCE = [
  {
    icon: HeartHandshake,
    ar: "الموافقة مستمرة وليست مرة واحدة: أي طرف يقدر يغيّر رأيه أو يوقف أي لعبة أو نشاط في أي لحظة، بدون عقوبة أو إحراج.",
    en: "Consent is ongoing: either person can change their mind or stop any game or activity at any time, without penalty or pressure.",
  },
  {
    icon: ShieldCheck,
    ar: "اتفقوا على كلمة أو إشارة واضحة معناها «توقف فورًا»، وخلو الرفض أو «مش الليلة» قرار نهائي للسهرة دي.",
    en: "Agree on a clear stop word or signal, and treat any 'not tonight' choice as final for this night.",
  },
  {
    icon: LockKeyhole,
    ar: "اختاروا مكان مريح وخصوصي ووقت كفاية من غير استعجال، وخلي الموبايل والإشعارات تحت سيطرتكم.",
    en: "Choose a comfortable private place with enough time, and keep phones and notifications under your control.",
  },
  {
    icon: Droplets,
    ar: "جهزوا مياه، واهتموا بالنظافة الشخصية واليدين والأظافر. لو احتجتم مزلق استخدموا منتج مناسب وآمن لنوع وسيلة الحماية المستخدمة.",
    en: "Keep water nearby and pay attention to personal hygiene, hands and nails. If lubricant is needed, use one compatible with the protection method you use.",
  },
  {
    icon: ShieldCheck,
    ar: "لو منع الحمل أو الوقاية من العدوى مهمين لكم، جهزوا وسيلة الحماية المناسبة قبل البداية بدل اتخاذ القرار في اللحظة الأخيرة.",
    en: "If pregnancy or STI protection matters to you, have the appropriate protection ready before you start.",
  },
  {
    icon: CircleAlert,
    ar: "الألم أو النزيف أو الدوخة أو أي انزعاج واضح سبب للتوقف وإعادة التقييم، مش تحدي لازم يتكمل.",
    en: "Pain, bleeding, dizziness or clear discomfort is a reason to stop and reassess, not a challenge to push through.",
  },
  {
    icon: Sparkles,
    ar: "ابدأوا بهدوء وخدوا وقتكم. اللعبة تنظّم السهرة فقط؛ راحتكم وتواصلكم أهم من المؤقت أو النقاط أو الفوز.",
    en: "Start gently and take your time. The app only structures the night; comfort and communication matter more than timers, points or winning.",
  },
] as const;

export function OnlineNightPreparationPanel({
  session,
  lang,
}: {
  session: RemoteNightSessionV2;
  lang: "ar" | "en";
}) {
  const {
    status,
    loading,
    error,
    submitPreferences,
    acknowledgeGuidance,
    setReady,
  } = useRemoteNightPreparation(session.sessionId, session.revision);

  const [level, setLevel] = useState<GameLevel>("romantic");
  const [answers, setAnswers] = useState<Record<string, PreferenceChoice>>({});
  const [editingPreferences, setEditingPreferences] = useState(true);
  const [saving, setSaving] = useState(false);
  const [guidanceAction, setGuidanceAction] = useState(false);
  const [readyAction, setReadyAction] = useState(false);

  useEffect(() => {
    if (!status) return;
    if (status.myLevel) setLevel(status.myLevel);
    if (status.mySubmitted) {
      setAnswers(status.myAnswers);
      setEditingPreferences(false);
    }
  }, [status?.mySubmitted, status?.myLevel, status?.sessionId]);

  const eligibleItems = useMemo(
    () => PREFERENCE_ITEMS.filter((item) => LEVEL_ORDER[item.minLevel] <= LEVEL_ORDER[level]),
    [level],
  );
  const answeredCount = eligibleItems.filter((item) => answers[item.id]).length;
  const allAnswered = answeredCount === eligibleItems.length;

  const changeLevel = (nextLevel: GameLevel) => {
    setLevel(nextLevel);
    const allowed = new Set(
      PREFERENCE_ITEMS
        .filter((item) => LEVEL_ORDER[item.minLevel] <= LEVEL_ORDER[nextLevel])
        .map((item) => item.id),
    );
    setAnswers((current) => Object.fromEntries(Object.entries(current).filter(([id]) => allowed.has(id))));
  };

  const savePreferences = async () => {
    if (!allAnswered) return;
    setSaving(true);
    const result = await submitPreferences(level, answers);
    setSaving(false);
    if (!result.error) setEditingPreferences(false);
  };

  return (
    <section className="mt-6 space-y-5">
      <SectionTitle>{lang === "ar" ? "تجهيز السهرة" : "Night preparation"}</SectionTitle>

      <Panel className="space-y-3 border-primary/30">
        <div className="flex items-start gap-3">
          <LockKeyhole className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-bold">{lang === "ar" ? "اختياراتك خاصة" : "Your choices are private"}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? "الطرف التاني مش بيشوف إجاباتك الخام ولا مين رفض إيه. التطبيق بيطلع فقط الحاجات المقبولة بينكم ومستوى الجرأة المشترك الأقل."
                : "Your partner never sees your raw answers or who rejected what. The app only exposes mutual choices and the lower shared intensity level."}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <StatusPill ok={status?.mySubmitted === true} text={lang === "ar" ? "اختياراتي" : "My choices"} />
          <StatusPill ok={status?.partnerSubmitted === true} text={lang === "ar" ? "اختيارات الطرف التاني" : "Partner choices"} />
        </div>
      </Panel>

      {loading && !status ? <Panel className="text-sm text-muted-foreground">{lang === "ar" ? "جاري تحميل تجهيز السهرة…" : "Loading night preparation…"}</Panel> : null}

      {editingPreferences || !status?.mySubmitted ? (
        <Panel className="space-y-5">
          <div>
            <p className="text-sm font-bold">{lang === "ar" ? "اختار مستوى الليلة" : "Choose tonight's level"}</p>
            <div className="mt-3 grid gap-2">
              {LEVELS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => changeLevel(item.value)}
                  className={`rounded-xl border p-3 text-start ${level === item.value ? "border-primary bg-primary/[0.07]" : "border-border bg-surface"}`}
                >
                  <p className="text-sm font-bold">{lang === "ar" ? item.ar : item.en}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{lang === "ar" ? item.hintAr : item.hintEn}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm font-bold">{lang === "ar" ? "إيه المناسب الليلة؟" : "What feels right tonight?"}</p>
              <span className="text-xs text-muted-foreground">{answeredCount}/{eligibleItems.length}</span>
            </div>
            <div className="grid gap-3">
              {eligibleItems.map((item) => (
                <div key={item.id} className="rounded-xl border border-border p-3">
                  <p className="text-sm font-semibold">{COPY[item.id]?.[lang] ?? item.id}</p>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <ChoiceButton active={answers[item.id] === "want"} onClick={() => setAnswers((current) => ({ ...current, [item.id]: "want" }))}>
                      {lang === "ar" ? "عايز" : "Want"}
                    </ChoiceButton>
                    <ChoiceButton active={answers[item.id] === "maybe"} onClick={() => setAnswers((current) => ({ ...current, [item.id]: "maybe" }))}>
                      {lang === "ar" ? "ممكن" : "Maybe"}
                    </ChoiceButton>
                    <ChoiceButton active={answers[item.id] === "not_tonight"} onClick={() => setAnswers((current) => ({ ...current, [item.id]: "not_tonight" }))}>
                      {lang === "ar" ? "مش الليلة" : "Not tonight"}
                    </ChoiceButton>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <AhButton block disabled={!allAnswered || saving} onClick={() => void savePreferences()}>
            {saving ? (lang === "ar" ? "جاري حفظ اختياراتي…" : "Saving choices…") : lang === "ar" ? "حفظ اختياراتي الخاصة" : "Save my private choices"}
          </AhButton>
        </Panel>
      ) : (
        <Panel className="space-y-3">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="size-5 text-primary" />
            <div className="flex-1">
              <p className="text-sm font-bold">{lang === "ar" ? "اختياراتك اتحفظت" : "Your choices are saved"}</p>
              <p className="text-xs text-muted-foreground">
                {status.partnerSubmitted
                  ? (lang === "ar" ? "الطرفين خلصوا الاختيارات." : "Both partners finished their choices.")
                  : (lang === "ar" ? "مستنيين الطرف التاني يخلص اختياراته." : "Waiting for your partner to finish.")}
              </p>
            </div>
          </div>
          <AhButton variant="outline" size="sm" block onClick={() => setEditingPreferences(true)}>
            {lang === "ar" ? "تعديل اختياراتي" : "Edit my choices"}
          </AhButton>
        </Panel>
      )}

      {status?.bothSubmitted ? (
        <Panel className="space-y-3 border-primary/30">
          <p className="text-sm font-bold">{lang === "ar" ? "المشترك بينكم الليلة" : "Your mutual night"}</p>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? `المستوى المشترك: ${levelLabel(status.effectiveLevel, lang)} • ${status.mutualIds.length} اختيار متوافق`
              : `Shared level: ${levelLabel(status.effectiveLevel, lang)} • ${status.mutualIds.length} mutual choices`}
          </p>
          {status.mutualIds.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {status.mutualIds.map((id) => (
                <span key={id} className="rounded-full border border-border bg-muted px-3 py-1.5 text-xs font-semibold">
                  {COPY[id]?.[lang] ?? id}
                </span>
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
              {lang === "ar" ? "مفيش اختيارات مشتركة من القائمة دي، وده عادي. تقدروا تكملوا للألعاب اللي مش محتاجة الاختيارات دي." : "There are no mutual items from this list, and that's okay. You can still continue to games that don't depend on these choices."}
            </p>
          )}
        </Panel>
      ) : null}

      {status?.bothSubmitted ? (
        <div>
          <SectionTitle>{lang === "ar" ? "قبل ما تبدأوا" : "Before you start"}</SectionTitle>
          <Panel className="space-y-4">
            <p className="text-xs leading-relaxed text-muted-foreground">
              {lang === "ar" ? "تذكير قصير للراحة والأمان. قراءة الإرشادات لا تعني موافقة دائمة؛ الموافقة تفضل قابلة للسحب في أي لحظة." : "A short comfort and safety reminder. Reading this is not permanent consent; consent can be withdrawn at any time."}
            </p>
            <div className="grid gap-3">
              {GUIDANCE.map((item, index) => {
                const Icon = item.icon;
                return (
                  <div key={index} className="flex items-start gap-3 rounded-xl bg-muted/70 p-3">
                    <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
                    <p className="text-xs leading-relaxed">{lang === "ar" ? item.ar : item.en}</p>
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <StatusPill ok={status.myGuidanceAcknowledged} text={lang === "ar" ? "أنا راجعت" : "I reviewed"} />
              <StatusPill ok={status.partnerGuidanceAcknowledged} text={lang === "ar" ? "الطرف التاني راجع" : "Partner reviewed"} />
            </div>
            <AhButton
              block
              variant={status.myGuidanceAcknowledged ? "outline" : "gold"}
              disabled={guidanceAction}
              onClick={async () => {
                setGuidanceAction(true);
                await acknowledgeGuidance(!status.myGuidanceAcknowledged);
                setGuidanceAction(false);
              }}
            >
              <ShieldCheck className="size-4" />
              {status.myGuidanceAcknowledged
                ? (lang === "ar" ? "إلغاء تأكيد المراجعة" : "Undo review acknowledgement")
                : (lang === "ar" ? "قرأت الإرشادات وفهمتها" : "I read and understood the guidance")}
            </AhButton>
          </Panel>
        </div>
      ) : null}

      {status?.bothGuidanceAcknowledged ? (
        <div>
          <SectionTitle>{lang === "ar" ? "جاهزين؟" : "Ready?"}</SectionTitle>
          <Panel className="space-y-4">
            <p className="text-xs leading-relaxed text-muted-foreground">
              {lang === "ar" ? "ده Ready Check لبدء الألعاب فقط. مش موافقة مسبقة على أي تحدي أو نشاط لاحق." : "This ready check only starts the game lobby. It is not advance consent to any later challenge or activity."}
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <StatusPill ok={status.myReady} text={lang === "ar" ? "أنا جاهز" : "I'm ready"} />
              <StatusPill ok={status.partnerReady} text={lang === "ar" ? "الطرف التاني جاهز" : "Partner ready"} />
            </div>
            <AhButton
              block
              variant={status.myReady ? "outline" : "gold"}
              disabled={readyAction}
              onClick={async () => {
                setReadyAction(true);
                await setReady(!status.myReady);
                setReadyAction(false);
              }}
            >
              <CheckCircle2 className="size-4" />
              {status.myReady
                ? (lang === "ar" ? "أنا مش جاهز لسه" : "I'm not ready yet")
                : (lang === "ar" ? "أنا جاهز لاختيار اللعبة" : "I'm ready to choose a game")}
            </AhButton>
          </Panel>
        </div>
      ) : null}

      {status?.bothReady ? (
        <Panel className="space-y-2 border-primary/40 text-center">
          <CheckCircle2 className="mx-auto size-7 text-primary" />
          <p className="text-sm font-bold">{lang === "ar" ? "الطرفين جاهزين" : "Both of you are ready"}</p>
          <p className="text-xs text-muted-foreground">{lang === "ar" ? "السهرة جاهزة للانتقال لاختيار اللعبة معًا." : "Your night is ready to move into the shared game lobby."}</p>
        </Panel>
      ) : null}

      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </section>
  );
}

function ChoiceButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-10 rounded-lg border px-2 text-xs font-semibold ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-foreground"}`}
    >
      {children}
    </button>
  );
}

function StatusPill({ ok, text }: { ok: boolean; text: string }) {
  return (
    <div className={`rounded-xl border px-3 py-2 text-center font-semibold ${ok ? "border-primary/35 bg-primary/[0.07] text-primary" : "border-border bg-muted text-muted-foreground"}`}>
      {ok ? "✓ " : "• "}{text}
    </div>
  );
}

function levelLabel(level: GameLevel | null, lang: "ar" | "en") {
  const item = LEVELS.find((entry) => entry.value === level);
  if (!item) return lang === "ar" ? "لسه بيتحدد" : "Pending";
  return lang === "ar" ? item.ar : item.en;
}
