import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Crown, Sparkles } from "lucide-react";
import {
  AhButton,
  ConfirmDialog,
  EmptyState,
  Panel,
  Screen,
  SectionTitle,
} from "@/components/afterhours/base";
import { GameModeCard, GameProgress, ScoreDisplay, WalletBar } from "@/components/afterhours/game";
import { BottomNavigation } from "@/components/afterhours/nav";
import { GAME_MODES, LEVELS } from "@/lib/game/constants";
import { useStore } from "@/lib/game/store";
import { useI18n } from "@/lib/i18n";

const GAME_MODE_ROUTES: Record<
  string,
  | "/night/board"
  | "/night/know-me"
  | "/night/positions"
  | "/night/scratch"
  | "/night/dare"
  | "/night/lucky"
> = {
  couple_board: "/night/board",
  know_me: "/night/know-me",
  position_cards: "/night/positions",
  scratch_night: "/night/scratch",
  dare_battle: "/night/dare",
  lucky_night: "/night/lucky",
};

function navigateStandalone(navigate: ReturnType<typeof useNavigate>, route: string) {
  switch (route) {
    case "/night/board":
      navigate({ to: "/night/board", search: { source: "standalone", returnTo: "/night" } });
      break;
    case "/night/know-me":
      navigate({
        to: "/night/know-me",
        search: { source: "standalone", returnTo: "/night", player: null },
      });
      break;
    case "/night/dare":
      navigate({
        to: "/night/dare",
        search: { source: "standalone", returnTo: "/night", player: null },
      });
      break;
    case "/night/positions":
      navigate({ to: "/night/positions", search: { returnTo: "/night" } });
      break;
    case "/night/scratch":
      navigate({
        to: "/night/scratch",
        search: { source: "standalone", returnTo: "/night", player: null },
      });
      break;
    case "/night/lucky":
      navigate({
        to: "/night/lucky",
        search: { source: "standalone", returnTo: "/night", player: null },
      });
      break;
    default:
      navigate({ to: "/night/board", search: { source: "standalone", returnTo: "/night" } });
  }
}

export const Route = createFileRoute("/night/")({
  head: () => ({
    meta: [
      { title: "Game Night — AFTER HOURS" },
      { name: "description", content: "لوحة ليلة اللعب: النقاط، التقدّم، والألعاب القادمة." },
      { property: "og:title", content: "Game Night — AFTER HOURS" },
      { property: "og:description", content: "لوحة ليلة اللعب الخاصة بكما." },
    ],
  }),
  component: NightHub,
});

function NightHub() {
  const { state, hydrated, pauseSession, activateSession, completeSession } = useStore();
  const { t } = useI18n();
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
              title={t("no_session")}
              body={t("no_session_sub")}
              action={
                <AhButton
                  className="mt-2"
                  onClick={() => navigate({ to: players ? "/night/setup" : "/setup" })}
                >
                  {t("start_new_night")}
                </AhButton>
              }
            />
          </div>
        </Screen>
        <BottomNavigation />
      </>
    );
  }

  const levelDef = LEVELS.find((l) => l.key === session.game_level);

  return (
    <>
      <Screen>
        <div className="space-y-6">
          <header className="animate-rise flex items-center justify-between">
            <h1 className="text-h2 text-foreground">{t("hub_title")}</h1>
            {levelDef ? (
              <span
                className="rounded-full border border-border px-3 py-1 text-xs font-semibold"
                style={{ color: levelDef.colorVar }}
              >
                {levelDef.emoji} {t(`level_${levelDef.key}`)}
              </span>
            ) : null}
          </header>

          <Panel className="animate-rise space-y-4">
            <div className="flex items-center gap-3">
              <ScoreDisplay player={players.player1} score={session.scores.player1} />
              <span className="shrink-0 text-xs font-bold tracking-widest text-muted-foreground">
                ❤️ {t("vs")} ❤️
              </span>
              <ScoreDisplay player={players.player2} score={session.scores.player2} align="end" />
            </div>
            <GameProgress current={session.current_round} total={session.total_rounds} />
            {session.mutual_preference_ids.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                {t("session_mutuals")}: {session.mutual_preference_ids.length}
              </p>
            ) : null}
          </Panel>

          <section>
            <SectionTitle>{t("wallet")}</SectionTitle>
            <WalletBar wallet={wallets.player1} compact />
          </section>

          <button
            type="button"
            onClick={() => navigate({ to: "/night/play" })}
            className="press active:press-active animate-rise flex w-full items-center gap-4 rounded-2xl bg-primary p-5 text-start shadow-elegant outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/15 text-primary-foreground">
              <Sparkles className="size-7" strokeWidth={2} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-h3 text-primary-foreground">{t("start_game_night")}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-primary-foreground/75">
                {t("start_game_night_sub")}
              </span>
            </span>
          </button>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              {session.status === "active" ? (
                <AhButton variant="outline" size="md" block onClick={pauseSession}>
                  {t("pause_session")}
                </AhButton>
              ) : (
                <AhButton variant="outline" size="md" block onClick={activateSession}>
                  {t("continue_game")}
                </AhButton>
              )}
              <AhButton variant="danger" size="md" block onClick={() => setConfirmEnd(true)}>
                {t("end_session")}
              </AhButton>
            </div>
          </div>

          <section>
            <SectionTitle>{t("game_modes")}</SectionTitle>
            <div className="grid gap-3">
              {GAME_MODES.map((m) => (
                <GameModeCard
                  key={m.id}
                  id={m.id}
                  icon={m.icon}
                  playable={m.status === "playable"}
                  onPlay={() =>
                    navigateStandalone(navigate, GAME_MODE_ROUTES[m.id] ?? "/night/board")
                  }
                />
              ))}

              <Panel className="animate-rise flex items-start gap-3 p-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Crown className="size-6" strokeWidth={2} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-h3">ليلة الأحكام</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    اختاروا كذا حكم بالتبادل، وبعدها اكشفوهم ونفّذوهم واحد واحد من غير تكرار في نفس السهرة.
                  </p>
                  <AhButton className="mt-3" size="sm" onClick={() => navigate({ to: "/night/commands" })}>
                    العب
                  </AhButton>
                </div>
              </Panel>
            </div>
          </section>
        </div>
      </Screen>

      <ConfirmDialog
        open={confirmEnd}
        onOpenChange={setConfirmEnd}
        title={t("end_session_confirm")}
        body={t("end_session_body")}
        confirmLabel={t("end_session")}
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
