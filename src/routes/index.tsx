import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Gamepad2, Globe2, LockKeyhole, Moon, ShieldCheck, Smartphone, UsersRound } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { AhButton, Panel, Screen } from "@/components/afterhours/base";
import { BottomNavigation } from "@/components/afterhours/nav";
import { GoogleMark } from "@/components/afterhours/googleMark";
import { useAuth } from "@/lib/auth/auth";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/game/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AFTER HOURS — ليلتكم، لعبتكم، قوانينكم" },
      {
        name: "description",
        content: "تجربة ألعاب خاصة للبالغين، محليًا أو أونلاين بحسابات شخصية.",
      },
      { property: "og:title", content: "AFTER HOURS — ليلتكم، لعبتكم، قوانينكم" },
      {
        property: "og:description",
        content: "ألعاب ليلية خاصة للثنائي: على نفس الجهاز أو أونلاين بحسابات شخصية.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const { state, hydrated } = useStore();
  const { loading, user, remoteAvailable } = useAuth();
  const { lang } = useI18n();

  if (!hydrated || loading) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">
          {lang === "ar" ? "جاري تجهيز AFTER HOURS…" : "Preparing AFTER HOURS…"}
        </p>
      </Screen>
    );
  }

  if (!remoteAvailable) return <CloudUnavailable />;
  if (!user) return <LoginLanding />;
  if (!state.settings.age_confirmed) return <SignedInPolicyGate />;
  return <PlayModeChooser />;
}

function Emblem() {
  return (
    <div
      className="relative mx-auto flex size-24 items-center justify-center rounded-2xl bg-primary shadow-elegant"
      aria-hidden
    >
      <Moon className="size-11 text-primary-foreground" strokeWidth={1.75} />
    </div>
  );
}

function CloudUnavailable() {
  const { lang } = useI18n();
  return (
    <Screen className="flex min-h-screen flex-col justify-center pb-10">
      <div className="space-y-6 text-center">
        <Emblem />
        <div className="space-y-2">
          <h1 className="text-h1">{lang === "ar" ? "تعذر الاتصال بالحسابات" : "Account service unavailable"}</h1>
          <p className="text-body text-muted-foreground">
            {lang === "ar"
              ? "AFTER HOURS دلوقتي بيعتمد على حساب شخصي للدخول. جرّب تحديث الصفحة، ولو المشكلة مستمرة راجع اتصال Cloud."
              : "AFTER HOURS now uses personal accounts at entry. Refresh the page or check the Cloud connection."}
          </p>
        </div>
        <AhButton block onClick={() => window.location.reload()}>
          {lang === "ar" ? "إعادة المحاولة" : "Try again"}
        </AhButton>
      </div>
    </Screen>
  );
}

function PolicySummary() {
  const { lang } = useI18n();
  const rows =
    lang === "ar"
      ? [
          ["+18 فقط", "التطبيق مخصص للبالغين."],
          ["التراضي أولًا", "أي تحدي أو اختيار ممكن يتوقف أو يتخطى في أي وقت بدون عقوبة."],
          ["خصوصيتكم", "مفيش ملفات عامة أو Feed اجتماعي، والـ ID الداخلي للحساب لا يظهر للآخرين."],
          ["السلامة", "لو في ألم أو عدم ارتياح أو تردد، التوقف هو الاختيار الصحيح."],
        ]
      : [
          ["18+ only", "The app is for adults."],
          ["Consent first", "Any activity can be stopped or skipped at any time without penalty."],
          ["Private by design", "No public feed or public profile, and internal account UUIDs are never shared."],
          ["Safety", "If something hurts or feels wrong, stop and reassess."],
        ];

  return (
    <Panel className="space-y-3">
      {rows.map(([title, body]) => (
        <div key={title} className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-bold">{title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{body}</p>
          </div>
        </div>
      ))}
    </Panel>
  );
}

function LoginLanding() {
  const { lang } = useI18n();
  const { confirmAge } = useStore();
  const { signInWithGoogle } = useAuth();
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <Screen className="flex min-h-screen flex-col justify-center pb-10">
      <div className="animate-rise space-y-6">
        <Emblem />
        <div className="space-y-2 text-center">
          <h1 className="text-display text-foreground">
            AFTER HOURS
            <span className="sr-only"> — ألعاب ليلية خاصة للثنائي</span>
          </h1>
          <p className="text-label tracking-[0.18em] text-accent">Just You Two</p>
          <p className="pt-2 text-h3 leading-relaxed">
            {lang === "ar" ? "سجّل دخولك وابدأ ليلتك بالطريقة اللي تناسبكم." : "Sign in and start the night your way."}
          </p>
        </div>

        <PolicySummary />

        <Panel className="flex items-start gap-3">
          <Checkbox
            id="entry-consent"
            checked={checked}
            onCheckedChange={(value) => setChecked(value === true)}
            className="mt-0.5 size-6 rounded-md"
          />
          <label htmlFor="entry-consent" className="text-sm leading-relaxed">
            {lang === "ar"
              ? "أؤكد إني بالغ +18، وفهمت إن اللعب قائم على التراضي وإن أي طرف يقدر يوقف في أي وقت."
              : "I confirm I am 18+, understand the consent rules, and that either person can stop at any time."}
          </label>
        </Panel>

        <AhButton
          block
          disabled={!checked || submitting}
          onClick={async () => {
            setSubmitting(true);
            setError(null);
            confirmAge();
            const result = await signInWithGoogle();
            if (result.error) setError(result.error);
            setSubmitting(false);
          }}
        >
          <GoogleMark className="size-5" />
          {submitting
            ? lang === "ar"
              ? "جاري فتح Google…"
              : "Opening Google…"
            : lang === "ar"
              ? "المتابعة باستخدام Google"
              : "Continue with Google"}
        </AhButton>

        {error ? <p className="text-center text-xs text-destructive">{error}</p> : null}

        <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
          {lang === "ar"
            ? "بالمتابعة أنت توافق على قواعد اللعب والخصوصية الموضحة فوق."
            : "By continuing, you accept the play and privacy rules above."}
        </p>
      </div>
    </Screen>
  );
}

function SignedInPolicyGate() {
  const { lang } = useI18n();
  const { confirmAge } = useStore();
  const [checked, setChecked] = useState(false);

  return (
    <Screen className="flex min-h-screen flex-col justify-center pb-10">
      <div className="space-y-6">
        <Emblem />
        <div className="space-y-2 text-center">
          <h1 className="text-h1">{lang === "ar" ? "قبل أول ليلة" : "Before your first night"}</h1>
          <p className="text-body text-muted-foreground">
            {lang === "ar" ? "راجع القواعد مرة واحدة قبل ما تدخل التطبيق." : "Review the rules once before entering the app."}
          </p>
        </div>
        <PolicySummary />
        <Panel className="flex items-start gap-3">
          <Checkbox
            id="signed-policy"
            checked={checked}
            onCheckedChange={(value) => setChecked(value === true)}
            className="mt-0.5 size-6 rounded-md"
          />
          <label htmlFor="signed-policy" className="text-sm leading-relaxed">
            {lang === "ar"
              ? "أنا بالغ +18 وموافق على قواعد التراضي والخصوصية."
              : "I am 18+ and agree to the consent and privacy rules."}
          </label>
        </Panel>
        <AhButton block disabled={!checked} onClick={confirmAge}>
          {lang === "ar" ? "فهمت، ادخل التطبيق" : "I understand, enter the app"}
        </AhButton>
      </div>
    </Screen>
  );
}

function PlayModeChooser() {
  const { state } = useStore();
  const { profile } = useAuth();
  const { lang } = useI18n();
  const navigate = useNavigate();
  const hasLocalPlayers = Boolean(state.players);
  const hasLocalSession = Boolean(state.session && state.players);

  return (
    <>
      <Screen>
        <div className="space-y-6">
          <header className="flex items-center gap-3">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="" className="size-12 rounded-full object-cover" />
            ) : (
              <span className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Moon className="size-5" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">{lang === "ar" ? "مساءك" : "Good evening"}</p>
              <h1 className="truncate text-h2">{profile?.display_name || "AFTER HOURS"}</h1>
              {profile?.public_id ? (
                <p className="font-mono text-xs text-muted-foreground" dir="ltr">
                  {profile.public_id}
                </p>
              ) : null}
            </div>
            <Link
              to="/profile"
              className="flex size-11 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground"
              aria-label={lang === "ar" ? "الملف الشخصي" : "Profile"}
            >
              <LockKeyhole className="size-5" />
            </Link>
          </header>

          <div className="space-y-2 text-center">
            <p className="text-caption">AFTER HOURS</p>
            <h2 className="text-h1">{lang === "ar" ? "هتلعب إزاي الليلة؟" : "How are you playing tonight?"}</h2>
            <p className="text-body text-muted-foreground">
              {lang === "ar"
                ? "اختيار اللعب بيظهر كل مرة. المحلي على نفس الجهاز، والأونلاين من قائمة أصدقائك."
                : "Choose every time: same-device local play or online with a friend."}
            </p>
          </div>

          {hasLocalSession ? (
            <AhButton block onClick={() => navigate({ to: "/night" })}>
              <Gamepad2 className="size-5" />
              {lang === "ar" ? "كمّل الليلة المحلية الحالية" : "Continue current local night"}
            </AhButton>
          ) : null}

          <div className="grid gap-4">
            <button
              type="button"
              onClick={() => navigate({ to: hasLocalPlayers ? "/night/setup" : "/setup" })}
              className="surface-card press flex w-full items-start gap-4 rounded-2xl p-5 text-start"
            >
              <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Smartphone className="size-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-h3">{lang === "ar" ? "على نفس الجهاز" : "Same device"}</span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                  {lang === "ar"
                    ? "أنت بحسابك، والطرف التاني ضيف على نفس الموبايل."
                    : "You use your account and the other person joins as a guest on this device."}
                </span>
              </span>
            </button>

            <Link
              to="/friends"
              className="surface-card press flex w-full items-start gap-4 rounded-2xl p-5 text-start"
            >
              <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <Globe2 className="size-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-h3">{lang === "ar" ? "أونلاين" : "Online"}</span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                  {lang === "ar"
                    ? "ضيف أصدقاء بالـ ID واختار الشخص اللي عايز تبدأ معاه ليلة."
                    : "Add friends by ID and choose who you want to start a night with."}
                </span>
              </span>
            </Link>
          </div>

          <Panel className="flex items-start gap-3 p-4">
            <UsersRound className="mt-0.5 size-5 shrink-0 text-primary" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? "قائمة الأصدقاء خاصة بحسابك. مفيش بحث عام بالأسماء أو الإيميلات؛ الإضافة بالـ ID الدقيق فقط."
                : "Your friend list is private. There is no public name or email search; adding requires the exact ID."}
            </p>
          </Panel>
        </div>
      </Screen>
      <BottomNavigation />
    </>
  );
}
