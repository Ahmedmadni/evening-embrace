import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AhButton, ConfirmDialog, EmptyState, Screen } from "@/components/afterhours/base";
import {
  DirectorHeader,
  FinalNightResult,
  NextGameReveal,
  RoundCounter,
  RoundSummary,
  UnfinishedRound,
} from "@/components/afterhours/director";
import { loadDareSessionState } from "@/lib/game/dareRound";
import { selectDare } from "@/lib/game/dares";
import {
  activateCurrentRound,
  addExtraRound,
  alternatePlayer,
  cancelActiveRound,
  claimFinalPrize,
  commitNextRound,
  computeNightWinner,
  createDirectorState,
  currentRoundRecord,
  finishNight,
  isUnfinishedRound,
  loadDirectorState,
  saveDirectorState,
  selectNextGameType,
  type DirectorEligibilityContext,
  type DirectorGameType,
  type GameDirectorState,
} from "@/lib/game/gameDirector";
import { loadKnowMeState } from "@/lib/game/knowMe";
import { activePositionIds } from "@/lib/game/positionDeck";
import { selectQuestion } from "@/lib/game/questions";
import { armFireBoost, getActiveModifier } from "@/lib/game/rewardModifier";
import { useStore } from "@/lib/game/store";

import { useI18n } from "@/lib/i18n";
import type { PlayerSlot } from "@/lib/game/types";

export const Route = createFileRoute("/night/play")({
  head: () => ({
    meta: [
      { title: "Game Night — AFTER HOURS" },
      { name: "description", content: "الليلة يديرها المخرج: جولات متنوعة تلقائيًا." },
      { property: "og:title", content: "Game Night Director — AFTER HOURS" },
      { property: "og:description", content: "اجلسا واتركا الليلة تتكشف." },
    ],
  }),
  component: GameNightDirectorRoute,
});

type PrizeChoice = "scratch" | "command" | "position" | "lucky";

function navigateToGame(
  navigate: ReturnType<typeof useNavigate>,
  gameType: DirectorGameType,
  playerId: PlayerSlot | undefined,
) {
  const returnTo = "/night/play" as const;
  switch (gameType) {
    case "couple_board":
      navigate({ to: "/night/board", search: { source: "director", returnTo } });
      break;
    case "know_me":
      navigate({
        to: "/night/know-me",
        search: { source: "standalone", returnTo, player: playerId ?? null },
      });
      break;
    case "dare":
      navigate({
        to: "/night/dare",
        search: { source: "standalone", returnTo, player: playerId ?? null },
      });
      break;
    case "position_cards":
      navigate({ to: "/night/positions", search: { returnTo } });
      break;
    case "scratch":
      navigate({
        to: "/night/scratch",
        search: { source: "standalone", returnTo, player: playerId ?? null },
      });
      break;
    case "lucky":
      navigate({
        to: "/night/lucky",
        search: { source: "director", returnTo, player: playerId ?? null },
      });
      break;
  }
}

function GameNightDirectorRoute() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const {
    state,
    hydrated: storeHydrated,
    completeSession,
    setWinner,
    spendCurrency,
  } = useStore();
  const { session, players, wallets } = state;

  const [director, setDirector] = useState<GameDirectorState | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  /** Pre-start intent only — no token is spent while this is true. */
  const [boostArmed, setBoostArmed] = useState(false);

  const actionLockRef = useRef(false);
  useEffect(() => {
    actionLockRef.current = false;
  }, [director]);

  useEffect(() => {
    if (!storeHydrated || !session) return;
    const loaded =
      loadDirectorState(session.id) ?? createDirectorState(session.id, session.duration_mode);
    setDirector(loaded);
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeHydrated, session?.id]);

  useEffect(() => {
    if (!hydrated) return;
    saveDirectorState(director);
  }, [hydrated, director]);

  const dareUsedIds = useMemo(
    () => (session ? loadDareSessionState(session.id).usedDareIds : []),
    [session],
  );
  const knowMeUsedIds = useMemo(
    () => (session ? loadKnowMeState(session.id).usedQuestionIds : []),
    [session],
  );

  const eligibilityCtx: DirectorEligibilityContext | null = useMemo(() => {
    if (!session) return null;
    const level = session.game_level ?? "romantic";
    return {
      level,
      mutualPreferenceIds: session.mutual_preference_ids,
      wallets,
      usedDareIds: dareUsedIds,
      usedQuestionIds: knowMeUsedIds,
      dareEligibleFn: () =>
        selectDare({
          level,
          excludedIds: dareUsedIds,
          mutualPreferenceIds: session.mutual_preference_ids,
        }) !== null,
      knowMeEligibleFn: () => selectQuestion({ level, excludedIds: knowMeUsedIds }) !== null,
    };
  }, [session, wallets, dareUsedIds, knowMeUsedIds]);

  const generateNextRound = useCallback(() => {
    if (actionLockRef.current || !director || !eligibilityCtx) return;
    actionLockRef.current = true;
    const gameType = selectNextGameType(director, eligibilityCtx);
    if (!gameType) {
      actionLockRef.current = false;
      return;
    }
    const playerId = alternatePlayer(director);
    setDirector(commitNextRound(director, gameType, playerId));
  }, [director, eligibilityCtx]);

  const startRound = useCallback(() => {
    if (actionLockRef.current || !director) return;
    const current = currentRoundRecord(director);
    if (!current || current.status !== "pending") return;
    actionLockRef.current = true;
    // Spend timing: the Fire Token is debited exactly here, at round-start
    // confirmation — never while the boost card is merely displayed, and never
    // when the player cancels before starting.
    if (boostArmed && current.playerId) {
      armFireBoost(
        {
          sessionId: director.sessionId,
          roundId: `round-${current.roundNumber}`,
          playerId: current.playerId,
        },
        (amount) => spendCurrency(current.playerId as PlayerSlot, "fire_tokens", amount),
      );
      setBoostArmed(false);
    }
    setDirector(activateCurrentRound(director));
    navigateToGame(navigate, current.gameType, current.playerId);
  }, [director, navigate, boostArmed, spendCurrency]);


  const resumeRound = useCallback(() => {
    if (!director) return;
    const current = currentRoundRecord(director);
    if (!current) return;
    navigateToGame(navigate, current.gameType, current.playerId);
  }, [director, navigate]);

  const cancelRound = useCallback(() => {
    setDirector((prev) => (prev ? cancelActiveRound(prev) : prev));
    setConfirmCancel(false);
  }, []);

  const extraRound = useCallback(() => {
    if (actionLockRef.current || !director) return;
    actionLockRef.current = true;
    setDirector(addExtraRound(director));
  }, [director]);

  const endNight = useCallback(() => {
    setDirector((prev) => (prev ? finishNight(prev) : prev));
  }, []);

  const finishSession = useCallback(() => {
    if (!director || !players) return;
    const winner = computeNightWinner(wallets);
    if ("slot" in winner) setWinner(winner.slot);
    completeSession();
    navigate({ to: "/" });
  }, [director, players, wallets, setWinner, completeSession, navigate]);

  const pickFinalPrize = useCallback(
    (choice: PrizeChoice) => {
      if (!director) return;
      setDirector(claimFinalPrize(director, choice));
      switch (choice) {
        case "scratch":
          navigate({
            to: "/night/scratch",
            search: { source: "standalone", returnTo: "/night/play", player: null },
          });
          break;
        case "command":
          navigate({
            to: "/night/dare",
            search: { source: "standalone", returnTo: "/night/play", player: null },
          });
          break;
        case "position":
          navigate({ to: "/night/positions", search: { returnTo: "/night/play" } });
          break;
        case "lucky":
          navigate({
            to: "/night/lucky",
            search: { source: "director", returnTo: "/night/play", player: null },
          });
          break;
      }
    },
    [director, navigate],
  );

  if (!storeHydrated || !hydrated || !director) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  if (!session || !players) {
    return (
      <Screen>
        <div className="pt-16">
          <EmptyState
            emoji="✨"
            title={t("no_session")}
            body={t("no_session_sub")}
            action={
              <AhButton className="mt-2" onClick={() => navigate({ to: "/night/setup" })}>
                {t("start_new_night")}
              </AhButton>
            }
          />
        </div>
      </Screen>
    );
  }

  const current = currentRoundRecord(director);
  const winner = computeNightWinner(wallets);
  const prizeOptions = (() => {
    if (director.status !== "completed" || !("slot" in winner)) return [];
    const opts: { key: PrizeChoice; emoji: string; labelKey: string }[] = [];
    if (wallets[winner.slot].scratch_tokens > 0)
      opts.push({ key: "scratch", emoji: "🎴", labelKey: "director_prize_scratch" });
    if (wallets[winner.slot].command_tokens > 0)
      opts.push({ key: "command", emoji: "👑", labelKey: "director_prize_command" });
    if (activePositionIds().length > 0)
      opts.push({ key: "position", emoji: "🃏", labelKey: "director_prize_position" });
    opts.push({ key: "lucky", emoji: "🎁", labelKey: "director_prize_lucky" });
    return opts;
  })();

  return (
    <>
      <Screen>
        <DirectorHeader onExit={() => setConfirmExit(true)} />

        <div className="space-y-5">
          {director.status === "completed" ? (
            <FinalNightResult
              winner={winner}
              players={players}
              wallets={wallets}
              onPickPrize={pickFinalPrize}
              prizeOptions={prizeOptions}
              prizeClaimed={director.finalPrizeClaimed}
              onFinishNight={finishSession}
            />
          ) : (
            <>
              <RoundCounter
                current={Math.max(1, director.currentRound)}
                total={director.totalRounds}
              />

              {current && isUnfinishedRound(director) ? (
                <UnfinishedRound
                  gameType={current.gameType}
                  onResume={resumeRound}
                  onCancel={() => setConfirmCancel(true)}
                />
              ) : current && current.status === "pending" ? (
                <NextGameReveal
                  gameType={current.gameType}
                  player={current.playerId ? players[current.playerId] : undefined}
                  onStart={startRound}
                  boost={
                    current.playerId
                      ? {
                          fireTokens: wallets[current.playerId].fire_tokens,
                          armed:
                            boostArmed ||
                            !!getActiveModifier({
                              sessionId: director.sessionId,
                              roundId: `round-${current.roundNumber}`,
                              playerId: current.playerId,
                            }),
                          onArm: () => setBoostArmed(true),
                          onDisarm: () => setBoostArmed(false),
                        }
                      : undefined
                  }
                />

              ) : current && current.status === "completed" ? (
                <RoundSummary
                  gameType={current.gameType}
                  wallets={wallets}
                  players={players}
                  onNext={generateNextRound}
                  unlimitedBoundary={
                    director.unlimited && director.currentRound >= director.totalRounds
                  }
                  onExtraRound={extraRound}
                  onFinishNight={endNight}
                />
              ) : (
                <div className="animate-rise flex min-h-[50vh] flex-col items-center justify-center gap-5 text-center">
                  <p className="text-2xl">✨</p>
                  <p className="text-lg font-bold">{t("director_intro_title")}</p>
                  <p className="text-sm text-muted-foreground">{t("director_intro_body")}</p>
                  <AhButton onClick={generateNextRound}>{t("director_start_night")}</AhButton>
                </div>
              )}
            </>
          )}
        </div>
      </Screen>

      <ConfirmDialog
        open={confirmExit}
        onOpenChange={setConfirmExit}
        title={t("director_exit_confirm")}
        body={t("director_exit_body")}
        confirmLabel={t("know_me_exit")}
        onConfirm={() => navigate({ to: "/night" })}
      />

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={t("director_cancel_confirm")}
        body={t("director_cancel_body")}
        confirmLabel={t("director_cancel_round")}
        destructive
        onConfirm={cancelRound}
      />
    </>
  );
}
