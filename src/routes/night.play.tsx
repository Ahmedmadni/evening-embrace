import { localPlayStorage } from "@/lib/game/localPlayStorage";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Sparkles } from "lucide-react";
import {
  AhButton,
  ConfirmDialog,
  EmptyState,
  Screen,
} from "@/components/afterhours/base";
import {
  DirectorHeader,
  NextGameReveal,
  RoundCounter,
  RoundSummary,
  UnfinishedRound,
} from "@/components/afterhours/director";
import { DirectorFinalExperience } from "@/components/afterhours/directorFinal";
import type { RewardExperienceType } from "@/components/afterhours/rewardCards";
import { loadDareSessionState } from "@/lib/game/dareRound";
import { selectDare } from "@/lib/game/dares";
import {
  activateCurrentRound,
  addExtraRound,
  alternatePlayer,
  cancelActiveRound,
  claimFinalPrize,
  commitNextRound,
  completeCurrentRound,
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
import { selectQuestion } from "@/lib/game/questions";
import { armFireBoost, getActiveModifier } from "@/lib/game/rewardModifier";
import { useStore } from "@/lib/game/store";
import { useI18n } from "@/lib/i18n";
import type { PlayerSlot } from "@/lib/game/types";
import type { LocalSharedGameId } from "@/lib/game/localSharedGames";

export const Route = createFileRoute("/night/play")({
  head: () => ({
    meta: [
      { title: "ليلتنا — AFTER HOURS" },
      {
        name: "description",
        content: "سيبوا ليلتنا ترتب الجولات والمفاجآت تلقائيًا.",
      },
      { property: "og:title", content: "ليلتنا — AFTER HOURS" },
      {
        property: "og:description",
        content: "جولات متنوعة خاصة ليكم انتوا الاتنين.",
      },
    ],
  }),
  component: GameNightDirectorRoute,
});

const finalRewardDoneKey = (sessionId: string) =>
  `after-hours:director-final-reward-done:v1:${sessionId}`;

const LocalSharedGameNight = lazy(() =>
  import("@/components/afterhours/localSharedGameNight").then((module) => ({
    default: module.LocalSharedGameNight,
  })),
);

const LOCAL_DIRECTOR_GAMES = new Set<DirectorGameType>([
  "secret_sequence",
  "midnight_draft",
  "intimacy_sync",
  "secret_auction",
  "the_deal",
  "chain_reaction",
  "midnight_memory",
  "double_or_nothing",
  "crossroads",
  "the_vault",
  "midnight_heist",
]);

function isLocalDirectorGame(
  type: DirectorGameType,
): type is LocalSharedGameId {
  return LOCAL_DIRECTOR_GAMES.has(type);
}

function legacyPrizeFromReward(
  choice: RewardExperienceType,
): "position" | "command" | "lucky" {
  if (choice === "position_cards") return "position";
  if (choice === "command_cards") return "command";
  return "lucky";
}

function rewardFromLegacy(
  choice: GameDirectorState["finalPrizeChoice"],
): RewardExperienceType | null {
  if (choice === "position" || choice === "scratch") return "position_cards";
  if (choice === "command") return "command_cards";
  if (choice === "lucky") return "custom_command";
  return null;
}

function navigateToGame(
  navigate: ReturnType<typeof useNavigate>,
  gameType: DirectorGameType,
  playerId: PlayerSlot | undefined,
) {
  const returnTo = "/night/play" as const;
  switch (gameType) {
    case "couple_board":
      navigate({
        to: "/night/board",
        search: { source: "director", returnTo },
      });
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
  const { t, lang } = useI18n();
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
  const [boostArmed, setBoostArmed] = useState(false);
  const [finalRewardDone, setFinalRewardDone] = useState(false);
  const [localGameOpen, setLocalGameOpen] = useState(false);
  const [localWinner, setLocalWinner] = useState<PlayerSlot | null>(null);

  const actionLockRef = useRef(false);
  useEffect(() => {
    actionLockRef.current = false;
  }, [director]);

  useEffect(() => {
    if (!storeHydrated || !session) return;
    const loaded =
      loadDirectorState(session.id) ??
      createDirectorState(session.id, session.duration_mode);
    setDirector(loaded);
    try {
      setFinalRewardDone(
        localPlayStorage.getItem(finalRewardDoneKey(session.id)) === "1",
      );
    } catch {
      setFinalRewardDone(false);
    }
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
      knowMeEligibleFn: () =>
        selectQuestion({ level, excludedIds: knowMeUsedIds }) !== null,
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
    if (boostArmed && current.playerId) {
      armFireBoost(
        {
          sessionId: director.sessionId,
          roundId: `round-${current.roundNumber}`,
          playerId: current.playerId,
        },
        (amount) =>
          spendCurrency(current.playerId as PlayerSlot, "fire_tokens", amount),
      );
      setBoostArmed(false);
    }
    setDirector(activateCurrentRound(director));
    if (isLocalDirectorGame(current.gameType)) {
      setLocalWinner(null);
      setLocalGameOpen(true);
    } else {
      navigateToGame(navigate, current.gameType, current.playerId);
    }
  }, [director, navigate, boostArmed, spendCurrency]);

  const resumeRound = useCallback(() => {
    if (!director) return;
    const current = currentRoundRecord(director);
    if (!current) return;
    if (isLocalDirectorGame(current.gameType)) {
      setLocalGameOpen(true);
    } else {
      navigateToGame(navigate, current.gameType, current.playerId);
    }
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

  const pickFinalReward = useCallback(
    (choice: RewardExperienceType) => {
      if (!director || director.finalPrizeClaimed) return;
      setDirector(claimFinalPrize(director, legacyPrizeFromReward(choice)));
      setFinalRewardDone(false);
      if (session) {
        try {
          localPlayStorage.removeItem(finalRewardDoneKey(session.id));
        } catch {
          /* reward flow still works in memory */
        }
      }
    },
    [director, session],
  );

  const completeFinalReward = useCallback(() => {
    setFinalRewardDone(true);
    if (!session) return;
    try {
      localPlayStorage.setItem(finalRewardDoneKey(session.id), "1");
    } catch {
      /* reward completion remains in memory */
    }
  }, [session]);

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
          <h1 className="sr-only">مخرج الليلة — AFTER HOURS</h1>
          <EmptyState
            emoji="Sparkles"
            title={lang === "ar" ? "مفيش ليلة شغالة" : t("no_session")}
            body={
              lang === "ar" ? "ابدأوا ليلة جديدة الأول." : t("no_session_sub")
            }
            action={
              <AhButton
                className="mt-2"
                onClick={() => navigate({ to: "/night/setup" })}
              >
                {lang === "ar" ? "ابدأوا ليلة" : t("start_new_night")}
              </AhButton>
            }
          />
        </div>
      </Screen>
    );
  }

  const current = currentRoundRecord(director);
  const winner = computeNightWinner(wallets);
  const selectedReward = rewardFromLegacy(director.finalPrizeChoice);

  return (
    <>
      <Screen>
        <DirectorHeader onExit={() => setConfirmExit(true)} />

        {current &&
        current.status === "active" &&
        isLocalDirectorGame(current.gameType) &&
        localGameOpen ? (
          <Suspense
            fallback={
              <div className="py-16 text-center text-sm text-muted-foreground">
                {lang === "ar" ? "بنجهّز اللعبة…" : "Loading game…"}
              </div>
            }
          >
            <LocalSharedGameNight
              gameId={current.gameType}
              appState={state}
              lang={lang}
              onWinner={setLocalWinner}
              onExit={() => setLocalGameOpen(false)}
              onComplete={() => {
                setDirector((previous) =>
                  previous
                    ? completeCurrentRound(previous, {
                        gameType: current.gameType,
                        completed: true,
                        ...(localWinner ? { playerIds: [localWinner] } : {}),
                        metadata: {
                          local: true,
                          ...(localWinner ? { winner: localWinner } : {}),
                        },
                      })
                    : previous,
                );
                setLocalGameOpen(false);
                setLocalWinner(null);
              }}
            />
          </Suspense>
        ) : (
          <div className="space-y-5">
            {director.status === "completed" ? (
              <DirectorFinalExperience
                winner={winner}
                players={players}
                wallets={wallets}
                sessionId={session.id}
                coupleId={session.couple_id ?? null}
                selectedReward={selectedReward}
                rewardDone={finalRewardDone}
                onSelectReward={pickFinalReward}
                onRewardDone={completeFinalReward}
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
                    player={
                      current.playerId ? players[current.playerId] : undefined
                    }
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
                      director.unlimited &&
                      director.currentRound >= director.totalRounds
                    }
                    onExtraRound={extraRound}
                    onFinishNight={endNight}
                  />
                ) : (
                  <div className="animate-rise flex min-h-[50vh] flex-col items-center justify-center gap-5 text-center">
                    <SparklesIntro />
                    <p className="text-lg font-bold">
                      {lang === "ar"
                        ? "جاهزين لليلتكم؟"
                        : t("director_intro_title")}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {lang === "ar"
                        ? "هنختار اللعبة واللاعب والجولة تلقائيًا، وانتوا عليكم تستمتعوا بس."
                        : t("director_intro_body")}
                    </p>
                    <AhButton onClick={generateNextRound}>
                      {lang === "ar" ? "يلا نبدأ" : t("director_start_night")}
                    </AhButton>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Screen>

      <ConfirmDialog
        open={confirmExit}
        onOpenChange={setConfirmExit}
        title={lang === "ar" ? "تخرجوا من ليلتنا؟" : t("director_exit_confirm")}
        body={
          lang === "ar"
            ? "الجولة الحالية هتفضل محفوظة وتقدروا تكملوها."
            : t("director_exit_body")
        }
        confirmLabel={lang === "ar" ? "خروج" : t("know_me_exit")}
        onConfirm={() => navigate({ to: "/night" })}
      />

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={
          lang === "ar" ? "تلغوا الجولة دي؟" : t("director_cancel_confirm")
        }
        body={
          lang === "ar"
            ? "هنرجع لاختيار جولة جديدة من غير عقوبة."
            : t("director_cancel_body")
        }
        confirmLabel={
          lang === "ar" ? "إلغاء الجولة" : t("director_cancel_round")
        }
        destructive
        onConfirm={cancelRound}
      />
    </>
  );
}

function SparklesIntro() {
  return (
    <div className="grid size-14 place-items-center rounded-2xl bg-primary/10">
      <Sparkles className="size-7 text-primary" aria-hidden />
    </div>
  );
}
