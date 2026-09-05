import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  Gamepad2,
  Globe2,
  LockKeyhole,
  LogIn,
  Moon,
  ShieldCheck,
  Smartphone,
  Trash2,
  UsersRound,
  WifiOff,
} from "lucide-react";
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
  const { state, hydrated, persistenceMode } = useStore();
  const { loading, user, remoteAvailable } = useAuth();
  const { lang } = useI18n();

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">
          {lang === "ar" ? "جاري تجهيز AFTER HOURS…" : "Preparing AFTER HOURS…"}
        </p>
      </Screen>
    );
  }

  if (persistenceMode === "undecided") return <EntryLanding />;
  if (persistenceMode === "ephemeral") return <LocalPlayHome />;

  if (loading) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">
          {lang === "ar" ? "جاري تجهيز تسجيل الدخول…" : "Preparing sign in…"}
        </p>
      </Screen>
    );
  }

  if (!remoteAvailable || !user) return <AccountLogin cloudUnavailable={!remoteAvailable} />;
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

function EntryLanding() {
  const { lang } = useI18n();
  const { confirmAge, startEphemeralLocalPlay, startPersistentLocalPlay } = useStore();
  const navigate = useNavigate();
  const [checked, setChecked] = useState(false);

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
            {lang === "ar" ? "اختاروا طريقة الدخول المناسبة لليلتكم." : "Choose how you want to enter tonight."}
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
              ? "أؤكد إن المستخدمين بالغون +18، وإن اللعب قائم على التراضي ويمكن لأي طرف التوقف في أي وقت."
              : "I confirm both players are 18+, participation is mutual, and either person can stop at any time."}
          </label>
        </Panel>

        <div className="grid gap-3">
          <button
            type="button"
            disabled={!checked}
            onClick={() => {
              startPersistentLocalPlay();
              confirmAge();
            }}
            className="surface-card press flex w-full items-start gap-4 rounded-2xl p-5 text-start disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <LogIn className="size-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-h3">
                {lang === "ar" ? "تسجيل الدخول وحفظ البيانات" : "Sign in and save data"}
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                {lang === "ar"
                  ? "يحفظ تقدمكم ويفتح الأصدقاء واللعب الأونلاين والمزامنة."
                  : "Save progress and unlock friends, online play, and sync."}
              </span>
            </span>
          </button>

          <button
            type="button"
            disabled={!checked}
            onClick={() => {
              startEphemeralLocalPlay();
              navigate({ to: "/setup" });
            }}
            className="surface-card press flex w-full items-start gap-4 rounded-2xl border border-accent/35 p-5 text-start disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Smartphone className="size-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-h3">
                {lang === "ar" ? "اللعب محليًا بدون حفظ" : "Play locally without saving"}
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                {lang === "ar"
                  ? "على نفس الجهاز، بدون حساب أو Cloud. بيانات الليلة تُحذف عند تحديث الصفحة أو إغلاق التطبيق."
                  : "Same device, no account or Cloud. The night is erased on refresh or close."}
              </span>
            </span>
          </button>
        </div>
      </div>
    </Screen>
  );
}

function AccountLogin({ cloudUnavailable }: { cloudUnavailable: boolean }) {
  const { lang } = useI18n();
  const { signInWithGoogle } = useAuth();
  const { leaveLocalPlay, startEphemeralLocalPlay } = useStore();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <Screen className="flex min-h-screen flex-col justify-center pb-10">
      <div className="animate-rise space-y-6 text-center">
        <Emblem />
        <div className="space-y-2">
          <h1 className="text-h1">{lang === "ar" ? "تسجيل الدخول والحفظ" : "Sign in and save"}</h1>
          <p className="text-body text-muted-foreground">
            {lang === "ar"
              ? "الحساب مطلوب فقط للحفظ والمزامنة واللعب الأونلاين."
              : "An account is required only for saving, sync, and online play."}
          </p>
        </div>

        {cloudUnavailable ? (
          <Panel className="flex items-start gap-3 text-start">
            <WifiOff className="mt-0.5 size-5 shrink-0 text-destructive" />
            <p className="text-sm leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? "خدمة الحسابات غير متاحة حاليًا، لكن اللعب المحلي ما زال متاحًا بالكامل."
                : "Accounts are unavailable right now, but local play is still fully available."}
            </p>
          </Panel>
        ) : null}

        <AhButton
          block
          disabled={cloudUnavailable || submitting}
          onClick={async () => {
            setSubmitting(true);
            setError(null);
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

        <AhButton
          block
          variant="outline"
          onClick={() => {
            startEphemeralLocalPlay();
            navigate({ to: "/setup" });
          }}
        >
          <Smartphone className="size-5" />
          {lang === "ar" ? "اللعب محليًا بدلًا من ذلك" : "Play locally instead"}
        </AhButton>

        {cloudUnavailable ? (
          <button type="button" className="text-sm font-semibold text-primary" onClick={() => window.location.reload()}>
            {lang === "ar" ? "إعادة محاولة الاتصال" : "Retry connection"}
          </button>
        ) : null}

        {error ? <p className="text-xs text-destructive">{error}</p> : null}

        <button
          type="button"
          className="text-xs text-muted-foreground underline underline-offset-4"
          onClick={leaveLocalPlay}
        >
          {lang === "ar" ? "العودة لاختيار طريقة الدخول" : "Back to entry choices"}
        </button>
      </div>
    </Screen>
  );
}

function LocalPlayHome() {
  const { state, leaveLocalPlay } = useStore();
  const { lang } = useI18n();
  const navigate = useNavigate();
  const hasPlayers = Boolean(state.players);
  const hasSession = Boolean(state.players && state.session);

  return (
    <Screen className="flex min-h-screen flex-col justify-center pb-10">
      <div className="animate-rise space-y-6">
        <Emblem />
        <div className="space-y-2 text-center">
          <p className="text-label tracking-[0.18em] text-accent">LOCAL MODE</p>
          <h1 className="text-h1">{lang === "ar" ? "اللعب المحلي المؤقت" : "Temporary local play"}</h1>
          <p className="text-body text-muted-foreground">
            {lang === "ar"
              ? "لا حساب، لا Cloud، ولا حفظ دائم لبيانات اللعب."
              : "No account, no Cloud, and no permanent game-data storage."}
          </p>
        </div>

        {hasSession ? (
          <AhButton block onClick={() => navigate({ to: "/night" })}>
            <Gamepad2 className="size-5" />
            {lang === "ar" ? "كمّل الليلة الحالية" : "Continue this night"}
          </AhButton>
        ) : null}

        <AhButton block onClick={() => navigate({ to: hasPlayers ? "/night/setup" : "/setup" })}>
          <Smartphone className="size-5" />
          {lang === "ar" ? "ابدأ ليلة محلية" : "Start a local night"}
        </AhButton>

        <Panel className="flex items-start gap-3">
          <Trash2 className="mt-0.5 size-5 shrink-0 text-primary" />
          <p className="text-xs leading-relaxed text-muted-foreground">
            {lang === "ar"
              ? "تحديث الصفحة أو إغلاق التطبيق ينهي الوضع المؤقت ويمسح بيانات هذه الليلة."
              : "Refreshing or closing the app ends temporary mode and erases this night's data."}
          </p>
        </Panel>

        <AhButton block variant="outline" onClick={leaveLocalPlay}>
          {lang === "ar" ? "العودة لخيارات الدخول" : "Back to entry choices"}
        </AhButton>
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
