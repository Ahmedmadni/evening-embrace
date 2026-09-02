import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Crown, Dice5, HeartHandshake, Images, Sparkles, Target } from "lucide-react";
import {
  AhButton,
  ConfirmDialog,
  EmptyState,
  Panel,
  Screen,
  SectionTitle,
} from "@/components/afterhours/base";
import { GameProgress, ScoreDisplay, WalletBar } from "@/components/afterhours/game";
import { BottomNavigation } from "@/components/afterhours/nav";
import { useStore } from "@/lib/game/store";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/night/")({
  head: () => ({
    meta: [
      { title: "ليلتنا — AFTER HOURS" },
      { name: "description", content: "اختاروا لعبة أو سيبوا ليلتنا ترتب الجولات تلقائيًا." },
      { property: "og:title", content: "ليلتنا — AFTER HOURS" },
      { property: "og:description", content: "ليلة لعب خاصة ليكم انتوا الاتنين." },
    ],
  }),
  component: NightHub,
});

type CoreRoute = "/night/board" | "/night/know-me" | "/night/dare" | "/night/positions" | "/night/commands";

function openGame(navigate: ReturnType<typeof useNavigate>, route: CoreRoute) {
  switch (route) {
    case "/night/board":
      navigate({ to: route, search: { source: "standalone", returnTo: "/night" } });
      break;
    case "/night/know-me":
      navigate({ to: route, search: { source: "standalone", returnTo: "/night", player: null } });
      break;
    case "/night/dare":
      navigate({ to: route, search: { source: "standalone", returnTo: "/night", player: null } });
      break;
    case "/night/positions":
      navigate({ to: route, search: { returnTo: "/night" } });
      break;
    case "/night/commands":
      navigate({ to: route });
      break;
  }
}

function NightHub() {
  const { state, hydrated, pauseSession, activateSession, completeSession } = useStore();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const { session, players, wallets } = state;

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  if (!session || !players) {
    return (
      <>
        <Screen>
          <div className="pt-16">
            <EmptyState
              emoji="🌙"
              title={lang === "ar" ? "مفيش ليلة شغالة دلوقتي" : t("no_session")}
              body={lang === "ar" ? "ابدأوا ليلة جديدة واختاروا مزاجكم الأول." : t("no_session_sub")}
              action={
                <AhButton
                  className="mt-2"
                  onClick={() => navigate({ to: players ? "/night/setup" : "/setup" })}
                >
                  {lang === "ar" ? "ابدأوا ليلة" : t("start_new_night")}
                </AhButton>
              }
            />
          </div>
        </Screen>
        <BottomNavigation />
      </>
    );
  }

  const coreGames: { route: CoreRoute; title: string; body: string; Icon: typeof Dice5 }[] = [
    {
      route: "/night/board",
      title: lang === "ar" ? "لعبة السهرة" : "Couple Board",
      body: lang === "ar" ? "نرد وقطعتين لكل واحد ومفاجآت على الطريق." : "Race across the board together.",
      Icon: Dice5,
    },
    {
      route: "/night/know-me",
      title: lang === "ar" ? "اعرفني" : "Know Me",
      body: lang === "ar" ? "شوفوا مين فعلًا عارف اختيارات الطرف التاني." : "Guess your partner’s answer.",
      Icon: HeartHandshake,
    },
    {
      route: "/night/dare",
      title: lang === "ar" ? "تحديات" : "Dares",
      body: lang === "ar" ? "تحديات اختيارية، والرفض دايمًا من غير عقوبة." : "Consent-first challenges.",
      Icon: Target,
    },
    {
      route: "/night/positions",
      title: lang === "ar" ? "وضعيات" : "Position Cards",
      body: lang === "ar" ? "اختاروا كروت للسهرة ونفذوها واحدة واحدة بالمؤقت والتقييم." : "Build and run a position-card queue.",
      Icon: Images,
    },
    {
      route: "/night/commands",
      title: lang === "ar" ? "أحكام" : "Command Cards",
      body: lang === "ar" ? "أحكام كتبتوها بنفسكم، اختيار بالتبادل ومن غير تكرار." : "Partner-authored command cards.",
      Icon: Crown,
    },
  ];

  return (
    <>
      <Screen>
        <div className="space-y-6">
          <header className="animate-rise">
            <p className="text-caption">AFTER HOURS</p>
            <h1 className="text-h2 text-foreground">{lang === "ar" ? "ليلتنا" : "Our Night"}</h1>
          </header>

          <Panel className="animate-rise space-y-4">
            <div className="flex items-center gap-3">
              <ScoreDisplay player={players.player1} score={session.scores.player1} />
              <span className="shrink-0 text-xs font-bold text-muted-foreground">
                {lang === "ar" ? "سوا" : t("vs")}
              </span>
              <ScoreDisplay player={players.player2} score={session.scores.player2} align="end" />
            </div>
            <GameProgress current={session.current_round} total={session.total_rounds} />
            <p className="text-xs text-muted-foreground">
              {lang === "ar"
                ? `${session.mutual_preference_ids.length} اختيار متفق عليه داخل الليلة`
                : `${session.mutual_preference_ids.length} mutual choices tonight`}
            </p>
          </Panel>

          <button
            type="button"
            onClick={() => navigate({ to: "/night/play" })}
            className="press active:press-active animate-rise flex w-full items-center gap-4 rounded-2xl bg-primary p-5 text-start shadow-elegant outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/15 text-primary-foreground">
              <Sparkles className="size-7" strokeWidth={2} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-h3 text-primary-foreground">
                {lang === "ar" ? "سيبوا ليلتنا تختار" : "Let the night choose"}
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-primary-foreground/75">
                {lang === "ar" ? "هنبدّل بين الألعاب والجولات تلقائيًا من غير ما تحتاروا." : t("start_game_night_sub")}
              </span>
            </span>
          </button>

          <section>
            <SectionTitle>{lang === "ar" ? "اختاروا لعبة" : t("game_modes")}</SectionTitle>
            <div className="grid gap-3">
              {coreGames.map(({ route, title, body, Icon }) => (
                <Panel key={route} className="animate-rise flex items-start gap-3 p-4">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-6" strokeWidth={2} aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-h3">{title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{body}</p>
                    <AhButton className="mt-3" size="sm" onClick={() => openGame(navigate, route)}>
                      {lang === "ar" ? "العب" : t("board_play")}
                    </AhButton>
                  </div>
                </Panel>
              ))}
            </div>
          </section>

          <section>
            <SectionTitle>{lang === "ar" ? "الرصيد" : t("wallet")}</SectionTitle>
            <div className="grid gap-3">
              <Panel className="space-y-2 p-3">
                <p className="text-xs font-bold">{players.player1.name}</p>
                <WalletBar wallet={wallets.player1} compact />
              </Panel>
              <Panel className="space-y-2 p-3">
                <p className="text-xs font-bold">{players.player2.name}</p>
                <WalletBar wallet={wallets.player2} compact />
              </Panel>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3">
            {session.status === "active" ? (
              <AhButton variant="outline" size="md" block onClick={pauseSession}>
                {lang === "ar" ? "وقف مؤقت" : t("pause_session")}
              </AhButton>
            ) : (
              <AhButton variant="outline" size="md" block onClick={activateSession}>
                {lang === "ar" ? "كمّل الليلة" : t("continue_game")}
              </AhButton>
            )}
            <AhButton variant="danger" size="md" block onClick={() => setConfirmEnd(true)}>
              {lang === "ar" ? "انهوا الليلة" : t("end_session")}
            </AhButton>
          </div>
        </div>
      </Screen>

      <ConfirmDialog
        open={confirmEnd}
        onOpenChange={setConfirmEnd}
        title={lang === "ar" ? "متأكدين إنكم عايزين تنهوا الليلة؟" : t("end_session_confirm")}
        body={lang === "ar" ? "الجلسة الحالية هتتقفل وتقدروا تبدأوا ليلة جديدة بعدين." : t("end_session_body")}
        confirmLabel={lang === "ar" ? "إنهاء الليلة" : t("end_session")}
        onConfirm={() => {
          completeSession();
          setConfirmEnd(false);
          navigate({ to: "/" });
        }}
      />
      <BottomNavigation />
    </>
  );
}
