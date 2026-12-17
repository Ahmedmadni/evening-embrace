import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  BadgeCheck,
  Copy,
  Gamepad2,
  Images,
  HeartHandshake,
  LockKeyhole,
  Music2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  UsersRound,
  WifiOff,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { AhButton, Panel, Screen } from "@/components/afterhours/base";
import { BottomNavigation } from "@/components/afterhours/nav";
import { GoogleMark } from "@/components/afterhours/googleMark";
import { OPEN_NIGHT_MUSIC_EVENT } from "@/components/afterhours/nightMusicPlayer";
import { useAuth } from "@/lib/auth/auth";
import { useCouple } from "@/lib/auth/couple";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/game/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AFTER HOURS — ليلتكم ببساطة" },
      {
        name: "description",
        content: "تجربة زوجية خاصة للبالغين، محليًا أو أونلاين بحساب شخصي.",
      },
      { property: "og:title", content: "AFTER HOURS — ليلتكم ببساطة" },
      { property: "og:description", content: "تجربة زوجية خاصة للبالغين، محليًا أو أونلاين بحساب شخصي." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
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
          {lang === "ar" ? "جاري تجهيز التطبيق…" : "Preparing the app…"}
        </p>
      </Screen>
    );
  }

  if (persistenceMode === "undecided") return <EntryLanding />;
  if (persistenceMode === "ephemeral") return <HomeDashboard ephemeral />;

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
  return <HomeDashboard ephemeral={false} />;
}

function Emblem({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`flex items-center justify-center bg-primary text-primary-foreground shadow-elegant ${compact ? "size-12 rounded-2xl" : "mx-auto size-20 rounded-3xl"}`}
      aria-hidden
    >
      <img src="/assets/brand/after-hours-couple-sticker-v2.webp" alt="" className={`${compact ? "size-12" : "size-20"} object-contain`} />
    </div>
  );
}

function ConsentPoints() {
  const { lang } = useI18n();
  const items =
    lang === "ar"
      ? ["للبالغين +18 فقط", "أي طرف يقدر يوقف أو يتخطى في أي وقت", "لا يوجد ملف عام أو نشر اجتماعي"]
      : ["Adults 18+ only", "Either person can stop or skip at any time", "No public profile or social feed"];

  return (
    <div className="grid gap-2">
      {items.map((item) => (
        <div key={item} className="flex items-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="size-4 shrink-0 text-primary" />
          <span>{item}</span>
        </div>
      ))}
    </div>
  );
}

function EntryLanding() {
  const { lang } = useI18n();
  const { confirmAge, startEphemeralLocalPlay, startPersistentLocalPlay } = useStore();
  const [checked, setChecked] = useState(false);

  return (
    <Screen className="flex min-h-screen flex-col justify-center pb-10">
      <div className="animate-rise space-y-6">
        <Emblem />
        <div className="space-y-2 text-center">
          <p className="text-label tracking-[0.18em] text-primary">AFTER HOURS</p>
          <h1 className="text-h1">{lang === "ar" ? "ليلتكم تبدأ من هنا" : "Your night starts here"}</h1>
          <p className="text-body text-muted-foreground">
            {lang === "ar"
              ? "العبوا على هذا الجهاز فورًا، أو سجّلوا الدخول للمزامنة. اختيارات الليلة مؤقتة دائمًا، وتذكّر الأسماء اختياري."
              : "Play on this device now, or sign in to sync. Night choices are always temporary; remembering names is optional."}
          </p>
        </div>

        <Panel className="space-y-4">
          <ConsentPoints />
          <div className="flex items-start gap-3 border-t border-border pt-4">
            <Checkbox
              id="entry-consent"
              checked={checked}
              onCheckedChange={(value) => setChecked(value === true)}
              className="mt-0.5 size-6 rounded-md"
            />
            <label htmlFor="entry-consent" className="text-sm leading-relaxed">
              {lang === "ar"
                ? "أؤكد أن المستخدمين بالغان وأن المشاركة قائمة على التراضي."
                : "I confirm both users are adults and participation is consensual."}
            </label>
          </div>
        </Panel>

        <div className="grid gap-3">
          <EntryChoice
            illustration="/assets/illustrations/privacy.webp"
            title={lang === "ar" ? "سجّل الدخول للمزامنة" : "Sign in to sync"}
            body={
              lang === "ar"
                ? "يُحفظ ما يلزم للمزامنة والأصدقاء واللعب الأونلاين فقط."
                : "Saves only what sync, friends and online play need."
            }
            disabled={!checked}
            onClick={() => {
              startPersistentLocalPlay();
              confirmAge();
            }}
          />
          <EntryChoice
            accent
            illustration="/assets/illustrations/night-hub.webp"
            title={lang === "ar" ? "العب على هذا الجهاز" : "Play on this device"}
            body={
              lang === "ar"
                ? "بدون حساب. اختيارات الليلة مؤقتة، وتذكّر الاسمين اختياري على الجهاز فقط."
                : "No account. Night choices stay temporary; remembering both names on this device is optional."
            }
            disabled={!checked}
            onClick={() => {
              startEphemeralLocalPlay();
            }}
          />
        </div>
        {!checked ? (
          <p role="status" className="text-center text-xs text-muted-foreground">
            {lang === "ar"
              ? "فعّلوا تأكيد السن والتراضي فوق عشان تتفعّل اختيارات البدء."
              : "Confirm age and consent above to enable the start options."}
          </p>
        ) : null}
      </div>
    </Screen>
  );
}

function EntryChoice({
  illustration,
  title,
  body,
  accent = false,
  disabled,
  onClick,
}: {
  illustration: string;
  title: string;
  body: string;
  accent?: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <AhButton
      type="button"
      variant="outline"
      disabled={disabled}
      onClick={onClick}
      className="surface-card press flex w-full items-center gap-4 rounded-3xl p-4 text-start disabled:cursor-not-allowed disabled:opacity-45"
    >
      <span
        className={`flex size-14 shrink-0 items-center justify-center rounded-2xl ${accent ? "bg-accent text-accent-foreground" : "bg-primary text-primary-foreground"}`}
      >
        <img
          src={illustration}
          alt=""
          className="size-full object-contain"
          loading="lazy"
          decoding="async"
          aria-hidden
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold">{title}</span>
        <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{body}</span>
      </span>
    </AhButton>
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
              : "An account is needed only for saving, sync, and online play."}
          </p>
        </div>

        {cloudUnavailable ? (
          <Panel className="flex items-start gap-3 text-start">
            <WifiOff className="mt-0.5 size-5 shrink-0 text-destructive" />
            <p className="text-sm leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? "تعذر الاتصال بخدمة الحسابات. اللعب المحلي متاح الآن بدون انتظار."
                : "The account service could not be reached. Local play remains available now."}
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
          {lang === "ar" ? "العب محليًا" : "Play locally"}
        </AhButton>

        {cloudUnavailable ? (
          <button type="button" className="text-sm font-semibold text-primary" onClick={() => window.location.reload()}>
            {lang === "ar" ? "حاول تاني" : "Try again"}
          </button>
        ) : null}

        {error ? <p role="alert" aria-live="polite" className="text-xs text-destructive">{error}</p> : null}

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
            {lang === "ar" ? "موافقة واضحة مرة واحدة قبل دخول التطبيق." : "One clear consent step before entering."}
          </p>
        </div>
        <Panel className="space-y-4">
          <ConsentPoints />
          <div className="flex items-start gap-3 border-t border-border pt-4">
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
          </div>
        </Panel>
        <AhButton block disabled={!checked} onClick={confirmAge}>
          {lang === "ar" ? "دخول التطبيق" : "Enter the app"}
        </AhButton>
      </div>
    </Screen>
  );
}

function HomeDashboard({ ephemeral }: { ephemeral: boolean }) {
  const { state, leaveLocalPlay, startSession } = useStore();
  const { profile } = useAuth();
  const { couple, partner, loading: coupleLoading, createCouple, createInvitation } = useCouple();
  const [coupleBusy, setCoupleBusy] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const { lang } = useI18n();
  const navigate = useNavigate();
  const hasPlayers = Boolean(state.players);
  const hasSession = Boolean(state.players && state.session);

  const openNight = () => {
    if (!hasPlayers) {
      navigate({ to: "/setup" });
      return;
    }
    if (!hasSession) startSession();
    navigate({ to: "/night" });
  };

  const goToPositions = () =>
    navigate({ to: "/positions" });

  return (
    <>
      <Screen className="max-w-7xl">
        <div className="space-y-6">
          <header className="flex items-center gap-3">
            {profile?.avatar_url && !ephemeral ? (
              <img src={profile.avatar_url} alt="" className="size-12 rounded-2xl object-cover" />
            ) : (
              <Emblem compact />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">
                {ephemeral
                  ? lang === "ar"
                    ? "اللعب المحلي"
                    : "Local play"
                  : lang === "ar"
                    ? "مساء جميل"
                    : "Good evening"}
              </p>
              <h1 className="truncate text-h2">
                {!ephemeral && profile?.display_name ? profile.display_name : "AFTER HOURS"}
              </h1>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1.5 text-xs font-bold text-secondary-foreground">
              {ephemeral ? <LockKeyhole className="size-4" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
              {ephemeral ? (lang === "ar" ? "محلي" : "Local") : lang === "ar" ? "حساب" : "Account"}
            </span>
          </header>

          <button
            type="button"
            onClick={openNight}
            className="press grid w-full overflow-hidden rounded-3xl border border-border bg-surface text-start shadow-elegant active:press-active md:grid-cols-[minmax(0,1.7fr)_minmax(18rem,.75fr)]"
          >
            <span className="block aspect-[16/9] min-h-52 overflow-hidden md:aspect-auto md:min-h-72">
              <img
                src="/assets/illustrations/app-hero-responsive.webp"
                alt=""
                className="size-full object-cover object-center"
                aria-hidden
              />
            </span>
            <span className="flex min-w-0 flex-col justify-center bg-primary p-6 text-primary-foreground md:p-8">
              <span className="block text-h2">
                {hasSession
                  ? lang === "ar"
                    ? "كمّلوا الليلة"
                    : "Continue the night"
                  : lang === "ar"
                    ? "ابدأوا ليلة"
                    : "Start a night"}
              </span>
              <span className="mt-1 block text-xs text-primary-foreground/80">
                {lang === "ar" ? "الاسمان والصورتان فقط — وكل الألعاب جاهزة" : "Names and avatars only — every game is ready"}
              </span>
            </span>
          </button>

          <section>
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h2 className="text-h3">{lang === "ar" ? "اختاروا مباشرة" : "Choose directly"}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {lang === "ar" ? "كل شيء في مكان واحد" : "Everything in one place"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <DashboardTile
                illustration="/assets/illustrations/card-deck.webp"
                title={lang === "ar" ? "معرض الوضعيات" : "Position gallery"}
                body={lang === "ar" ? "تصفّحوا واختاروا" : "Browse and choose"}
                tone="pink"
                onClick={goToPositions}
              />
              <DashboardTile
                illustration="/assets/illustrations/night-hub.webp"
                title={lang === "ar" ? "كل الألعاب" : "All games"}
                body={lang === "ar" ? "اختاروا على مزاجكم" : "Pick what suits you"}
                tone="blue"
                onClick={() => navigate({ to: hasSession ? "/night" : hasPlayers ? "/night/setup" : "/setup" })}
              />
              <DashboardTile
                illustration="/assets/illustrations/music.webp"
                title={lang === "ar" ? "موسيقى الليلة" : "Night music"}
                body={lang === "ar" ? "ملف محلي أو YouTube وSpotify" : "Local, YouTube or Spotify"}
                tone="blue"
                onClick={() => window.dispatchEvent(new Event(OPEN_NIGHT_MUSIC_EVENT))}
              />
              {!ephemeral ? (
                <DashboardTile
                  illustration="/assets/illustrations/privacy.webp"
                  title={lang === "ar" ? "الأصدقاء" : "Friends"}
                  body={lang === "ar" ? "للعب الأونلاين" : "For online play"}
                  tone="pink"
                  onClick={() => navigate({ to: "/friends" })}
                />
              ) : (
                <DashboardTile
                  illustration="/assets/illustrations/privacy.webp"
                  title={lang === "ar" ? "الخصوصية" : "Privacy"}
                  body={lang === "ar" ? "إيه اللي بيتحفظ وإيه اللي لأ" : "What is saved and what is not"}
                  tone="pink"
                  onClick={() => navigate({ to: "/profile" })}
                />
              )}
            </div>
          </section>

          {!ephemeral ? (
            <Panel className="space-y-4 border-secondary/35 bg-secondary/5">
              {coupleLoading ? (
                <p className="text-sm text-muted-foreground">
                  {lang === "ar" ? "جاري التحقق من ربط الزوجين…" : "Checking couple connection…"}
                </p>
              ) : couple?.partnerId ? (
                <>
                  <div className="flex items-center gap-3">
                    <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
                      <BadgeCheck className="size-6" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="inline-flex items-center gap-1 text-xs font-bold text-secondary-foreground">
                        <HeartHandshake className="size-4" aria-hidden />
                        {lang === "ar" ? "متزوجان · مرتبطان بحسابَي Google" : "Married · linked Google accounts"}
                      </p>
                      <p className="mt-1 truncate text-h3">
                        {profile?.display_name || (lang === "ar" ? "أنت" : "You")} و{" "}
                        {partner?.displayName || (lang === "ar" ? "شريكك" : "your partner")}
                      </p>
                    </div>
                  </div>
                  <AhButton block onClick={() => navigate({ to: "/night/remote" })}>
                    {lang === "ar" ? "ابدأ لعبًا مشتركًا" : "Start shared play"}
                  </AhButton>
                </>
              ) : (
                <>
                  <div className="flex items-start gap-3">
                    <img src="/assets/illustrations/privacy.webp" alt="" className="size-16 shrink-0 rounded-2xl object-contain" aria-hidden />
                    <div>
                      <p className="text-h3">{lang === "ar" ? "اربط حسابَي الزوجين" : "Link both partners"}</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {lang === "ar"
                          ? "كل طرف يسجّل بحساب Google الخاص به، والرابط يقبل شريكًا واحدًا فقط."
                          : "Each partner signs in with their own Google account; one partner only can be linked."}
                      </p>
                    </div>
                  </div>
                  {!couple ? (
                    <AhButton
                      block
                      disabled={coupleBusy}
                      onClick={async () => {
                        setCoupleBusy(true);
                        await createCouple();
                        setCoupleBusy(false);
                      }}
                    >
                      {lang === "ar" ? "إنشاء رابط الزوجين" : "Create couple link"}
                    </AhButton>
                  ) : couple.pendingInviteCode ? (
                    <div className="space-y-2">
                      <div className="rounded-xl bg-muted p-3 text-center font-mono text-lg font-black tracking-widest" dir="ltr">
                        {couple.pendingInviteCode}
                      </div>
                      <AhButton
                        block
                        variant="outline"
                        onClick={async () => {
                          await navigator.clipboard.writeText(`${window.location.origin}/join/${couple.pendingInviteCode}`);
                          setInviteCopied(true);
                          window.setTimeout(() => setInviteCopied(false), 1600);
                        }}
                      >
                        <Copy className="size-4" aria-hidden />
                        {inviteCopied
                          ? lang === "ar" ? "تم نسخ رابط الدعوة" : "Invite link copied"
                          : lang === "ar" ? "نسخ رابط دعوة الزوجة/الزوج" : "Copy partner invite link"}
                      </AhButton>
                    </div>
                  ) : (
                    <AhButton
                      block
                      disabled={coupleBusy}
                      onClick={async () => {
                        setCoupleBusy(true);
                        await createInvitation();
                        setCoupleBusy(false);
                      }}
                    >
                      {lang === "ar" ? "إنشاء دعوة للشريك" : "Create partner invitation"}
                    </AhButton>
                  )}
                </>
              )}
            </Panel>
          ) : null}


          <Panel className="flex items-start gap-3 p-4">
            {ephemeral ? (
              <Trash2 className="mt-0.5 size-5 shrink-0 text-primary" />
            ) : (
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">
              {ephemeral
                ? lang === "ar"
                  ? "الوضع المحلي لا يرسل شيئًا إلى Cloud. يمكن تذكّر الاسمين والأيقونات والألوان على الجهاز فقط، وتُمسح اختيارات الليلة عند التحديث أو الإغلاق."
                  : "Local mode sends nothing to Cloud. Only names, icons and colors may be remembered; night choices are erased on refresh or close."
                : lang === "ar"
                  ? "الحساب يحفظ ما يلزم للمزامنة فقط. اختيارات التراضي الخاصة لا تظهر في ملف عام."
                  : "Your account saves only what sync needs. Private consent choices never appear publicly."}
            </p>
          </Panel>

          {ephemeral ? (
            <AhButton block variant="ghost" size="md" onClick={leaveLocalPlay}>
              {lang === "ar" ? "إنهاء اللعب المحلي" : "End local play"}
            </AhButton>
          ) : null}
        </div>
      </Screen>
      <BottomNavigation />
    </>
  );
}

function DashboardTile({
  illustration,
  title,
  body,
  tone,
  onClick,
}: {
  illustration: string;
  title: string;
  body: string;
  tone: "blue" | "pink";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="surface-card press relative min-h-56 overflow-hidden rounded-3xl px-4 pb-4 pt-36 text-center active:press-active"
    >
      <span
        className={`absolute inset-x-0 top-0 flex h-32 items-center justify-center overflow-hidden bg-gradient-to-br ${tone === "blue" ? "from-[#061a3c] via-[#0b316a] to-[#24132d]" : "from-[#2c0b1d] via-[#611231] to-[#101b3d]"}`}
      >
        <img
          src={illustration}
          alt=""
          className="size-full object-contain"
          loading="lazy"
          decoding="async"
          aria-hidden
        />
      </span>
      <span className="block text-base font-bold">{title}</span>
      <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{body}</span>
    </button>
  );
}
