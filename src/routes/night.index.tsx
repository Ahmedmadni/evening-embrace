import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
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
            <h1 className="text-lg font-black tracking-[0.18em] text-gold">{t("hub_title")}</h1>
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

          <div className="space-y-3">
            <AhButton block onClick={() => navigate({ to: "/night/play" })}>
              ✨ {t("start_game_night")}
            </AhButton>
            <p className="text-center text-xs text-muted-foreground">{t("start_game_night_sub")}</p>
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
                  emoji={m.emoji}
                  playable={m.status === "playable"}
                  onPlay={() =>
                    navigateStandalone(navigate, GAME_MODE_ROUTES[m.id] ?? "/night/board")
                  }
                />
              ))}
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
