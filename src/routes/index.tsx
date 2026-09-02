import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Dices, Lock, Moon, Play } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { AhButton, Panel, Screen } from "@/components/afterhours/base";
import { CoupleHeader } from "@/components/afterhours/game";
import { BottomNavigation } from "@/components/afterhours/nav";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/game/store";
import { loadDirectorState } from "@/lib/game/gameDirector";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AFTER HOURS — ليلتكم، لعبتكم، قوانينكم" },
      {
        name: "description",
        content: "تجربة ألعاب زوجية خاصة للبالغين، للعب المحلي أو اللعب عن بُعد بشكل اختياري.",
      },
      { property: "og:title", content: "AFTER HOURS — Just You Two" },
      {
        property: "og:description",
        content: "تجربة ألعاب زوجية خاصة للبالغين.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const { state, hydrated } = useStore();
  const { t } = useI18n();

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  if (!state.settings.age_confirmed) return <AgeGate />;
  if (!state.players) return <Welcome />;
  return <Home />;
}

function AgeGate() {
  const { confirmAge } = useStore();
  const { t, lang } = useI18n();
  const [checked, setChecked] = useState(false);

  return (
    <Screen className="flex min-h-screen flex-col justify-center pb-10">
      <div className="animate-rise space-y-6">
        <Emblem />
        <div className="space-y-2 text-center">
          <h1 className="text-h1">{lang === "ar" ? "قبل ما نبدأ" : t("age_title")}</h1>
          <p className="text-body text-muted-foreground">
            {lang === "ar"
              ? "التجربة دي للبالغين +18، وكل حاجة فيها لازم تكون برضا الطرفين طول الوقت."
              : t("age_body")}
          </p>
        </div>
        <Panel className="flex items-start gap-3">
          <Checkbox
            id="age"
            checked={checked}
            onCheckedChange={(value) => setChecked(value === true)}
            className="mt-0.5 size-6 rounded-md border-border data-[state=checked]:border-primary data-[state=checked]:bg-primary"
          />
          <label htmlFor="age" className="text-sm leading-relaxed">
            {lang === "ar"
              ? "بنأكد إننا بالغين، وإن أي مشاركة أو تحدي اختيارية وممكن نوقف في أي وقت."
              : t("age_check")}
          </label>
        </Panel>
        <AhButton block disabled={!checked} onClick={confirmAge}>
          {lang === "ar" ? "تمام، نكمل" : t("age_continue")}
        </AhButton>
      </div>
    </Screen>
  );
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

function Welcome() {
  const { t, lang } = useI18n();
  return (
    <Screen className="flex min-h-screen flex-col justify-between pb-10">
      <div className="flex flex-1 flex-col items-center justify-center gap-7 text-center">
        <Emblem />
        <div className="animate-rise space-y-3">
          <h1 className="text-display text-foreground">AFTER HOURS</h1>
          <p className="text-label tracking-[0.18em] text-accent">Just You Two</p>
          <p className="pt-4 text-h3 leading-relaxed text-foreground">
            {lang === "ar" ? "ليلتكم. لعبتكم. قوانينكم." : t("welcome_headline")}
          </p>
          <p className="text-body text-muted-foreground">
            {lang === "ar" ? "مساحة خاصة ليكم انتوا الاتنين وبس." : t("welcome_sub")}
          </p>
        </div>
      </div>
      <div className="animate-rise">
        <Link to="/setup">
          <AhButton block>{lang === "ar" ? "جهّزوا أول ليلة" : t("cta_start_night")}</AhButton>
        </Link>
      </div>
    </Screen>
  );
}

function Home() {
  const { state, startSession } = useStore();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { players, couple, session, deck } = state;
  if (!players || !couple) return null;

  const directorState = session ? loadDirectorState(session.id) : null;
  const continueTo =
    directorState && directorState.status !== "completed" ? "/night/play" : "/night";

  const onStart = () => {
    startSession();
    navigate({ to: "/night/setup" });
  };

  return (
    <>
      <Screen>
        <div className="space-y-6">
          <header className="animate-rise flex items-center justify-between">
            <div>
              <p className="text-caption">{lang === "ar" ? "مساءكم" : t("home_greeting_evening")}</p>
              <h1 className="text-h2 text-foreground">AFTER HOURS</h1>
            </div>
            <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Moon className="size-5" strokeWidth={1.75} />
            </span>
          </header>

          <section className="surface-card animate-rise rounded-2xl p-5">
            <CoupleHeader
              player1={players.player1}
              player2={players.player2}
              caption={<span className="text-caption">{lang === "ar" ? "سوا" : t("vs")}</span>}
            />
            <p className="mt-5 text-center text-sm leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? session
                  ? "ليلتكم شغالة. كملوا من نفس المكان من غير ما تعيدوا الإعداد."
                  : "اختاروا مزاج الليلة وسيبوا ليلتنا ترتب الجولات والمفاجآت."
                : session
                  ? "Your night is in progress. Continue where you left off."
                  : "Pick tonight’s mood and let the night unfold."}
            </p>
          </section>

          <button
            type="button"
            onClick={session ? () => navigate({ to: continueTo }) : onStart}
            className="press active:press-active animate-rise flex w-full items-center gap-4 rounded-2xl bg-primary p-5 text-start shadow-elegant outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/15 text-primary-foreground">
              <Play className="size-6" strokeWidth={2} fill="currentColor" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-h3 text-primary-foreground">
                {lang === "ar"
                  ? session
                    ? "كمّلوا الليلة"
                    : "ابدأوا ليلتكم"
                  : session
                    ? t("continue_game")
                    : t("start_new_night")}
              </span>
              <span className="mt-0.5 block text-xs text-primary-foreground/75">
                {lang === "ar" ? "جولات خاصة ليكم انتوا الاتنين" : t("start_game_night_sub")}
              </span>
            </span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <Link to="/night" className="surface-card animate-rise flex flex-col gap-2 rounded-2xl p-4">
              <span className="flex size-10 items-center justify-center rounded-lg bg-accent/15 text-accent">
                <Dices className="size-5" strokeWidth={2} />
              </span>
              <span className="text-sm font-bold text-foreground">
                {lang === "ar" ? "اختاروا لعبة" : t("game_modes")}
              </span>
            </Link>
            <Link to="/deck" className="surface-card animate-rise flex flex-col gap-2 rounded-2xl p-4">
              <span className="flex size-10 items-center justify-center rounded-lg bg-berry/15 text-berry">
                <Lock className="size-5" strokeWidth={2} />
              </span>
              <span className="text-sm font-bold text-foreground">
                {lang === "ar" ? "كروتكم الخاصة" : t("private_deck_short")}
              </span>
              <span className="text-xs text-muted-foreground">
                {lang === "ar" ? `${deck.length} كارت` : deck.length}
              </span>
            </Link>
          </div>

          <Panel className="animate-rise p-4">
            <p className="text-sm font-bold">{lang === "ar" ? "الخصوصية أولًا" : t("privacy")}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? "اللعب على نفس الموبايل محلي. اللعب عن بُعد اختياري ومحتاج تسجيل دخول وربط الطرف التاني."
                : "Same-phone play is local. Remote Play is optional and requires sign-in and partner linking."}
            </p>
          </Panel>
        </div>
      </Screen>
      <BottomNavigation />
    </>
  );
}
