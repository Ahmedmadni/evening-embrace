import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CircleDashed, Dices } from "lucide-react";
import {
  AhButton,
  ConfirmDialog,
  EmptyState,
  Screen,
  ScreenHeader,
} from "@/components/afterhours/base";
import { GameHeader } from "@/components/afterhours/nav";
import { WalletBar } from "@/components/afterhours/game";
import {
  LuckyPlayerSelector,
  LuckyResultPanel,
  LuckyWheel,
  computeFinalRotation,
} from "@/components/afterhours/lucky";
import { loadDareSessionState } from "@/lib/game/dareRound";
import { loadKnowMeState } from "@/lib/game/knowMe";
import {
  createIntroRound,
  beginSpin,
  choosePlayer,
  commitReward,
  finishSpin,
  loadLuckyRoundState,
  markCompleted,
  markLaunching,
  saveLuckyRoundState,
  setMysteryKey,
  applySpinAgain,
  type LuckyReturnTarget,
  type LuckyRoundState,
  type LuckySource,
} from "@/lib/game/luckyRound";
import {
  LOVE_POINTS_REWARD,
  eligibleOutcomes,
  getMysteryReward,
  getOutcomeById,
  pickMysteryReward,
  pickWeightedOutcome,
  type LuckyOutcome,
} from "@/lib/game/luckyWheel";
import { useStore } from "@/lib/game/store";
import { useI18n } from "@/lib/i18n";
import type { PlayerSlot } from "@/lib/game/types";
import { reportDirectorRoundResult } from "@/lib/game/directorReturn";

export const Route = createFileRoute("/night/lucky")({
  validateSearch: (search: Record<string, unknown>) => ({
    source: (search["source"] === "director" ? "director" : "standalone") as LuckySource,
    returnTo: (search["returnTo"] === "/night/play"
      ? "/night/play"
      : "/night") as LuckyReturnTarget,
    player: (search["player"] === "player1" || search["player"] === "player2"
      ? search["player"]
      : null) as PlayerSlot | null,
  }),
  head: () => ({
    meta: [
      { title: "Lucky Wheel — AFTER HOURS" },
      { name: "description", content: "دورة واحدة، مفاجأة تقرر مصير الجولة." },
      { property: "og:title", content: "Lucky Wheel — AFTER HOURS" },
      { property: "og:description", content: "دعا الحظ يقرر." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LuckyRoute,
});

const MINI_GAME_ROUTE: Partial<
  Record<
    LuckyOutcome["type"],
    "/night/know-me" | "/night/dare" | "/night/positions" | "/night/scratch"
  >
> = {
  know_me: "/night/know-me",
  dare: "/night/dare",
  position_card: "/night/positions",
  scratch_night: "/night/scratch",
};

function LuckyRoute() {
  const { source, returnTo, player: presetPlayer } = Route.useSearch();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { state, hydrated: storeHydrated, addPoints, grantCurrency } = useStore();
  const { session, players, wallets, settings } = state;

  const [round, setRound] = useState<LuckyRoundState | null>(null);
  const [rotation, setRotation] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const actionLockRef = useRef(false);
  const spinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    actionLockRef.current = false;
  }, [round]);

  const reduceMotion =
    !settings.animations ||
    (typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    if (!storeHydrated || !session) return;
    const saved = loadLuckyRoundState();
    // A "completed" round is a finished, dead record left behind by a prior
    // Lucky round in the same Director session (the wheel's own storage key
    // isn't scoped per-round) — resuming it here would render nothing, since
    // no branch below handles status "completed", permanently stalling the
    // Director on the next Lucky round. Only resume an in-progress round.
    if (saved && saved.source === source && saved.status !== "completed") {
      // A refreshed mid-spin animation can't resume visually — the
      // outcome was already chosen, so jump straight to the result.
      const settled = saved.status === "spinning" ? finishSpin(saved) : saved;
      setRound(settled);
      setRotation(
        settled.outcomeId
          ? computeFinalRotation(settled.outcomeId, 0, settled.extraSpinUsed ? 7 : 6)
          : 0,
      );
    } else {
      const fresh = createIntroRound(source, returnTo);
      if (presetPlayer) fresh.playerId = presetPlayer;
      if (presetPlayer) fresh.status = "ready";
      setRound(fresh);
    }
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeHydrated, session?.id]);

  useEffect(() => {
    if (!hydrated) return;
    saveLuckyRoundState(round);
  }, [hydrated, round]);

  const dareUsedIds = useMemo(
    () => (session ? loadDareSessionState(session.id).usedDareIds : []),
    [session],
  );
  const knowMeUsedIds = useMemo(
    () => (session ? loadKnowMeState(session.id).usedQuestionIds : []),
    [session],
  );

  const eligibilityCtx = useMemo(() => {
    if (!session || !round?.playerId) return null;
    return {
      level: session.game_level ?? "romantic",
      mutualPreferenceIds: session.mutual_preference_ids,
      scratchTokens: wallets[round.playerId].scratch_tokens,
      usedDareIds: dareUsedIds,
      usedQuestionIds: knowMeUsedIds,
      excludeSpinAgain: round.extraSpinUsed,
    };
  }, [session, round?.playerId, round?.extraSpinUsed, wallets, dareUsedIds, knowMeUsedIds]);

  const selectPlayer = useCallback((slot: PlayerSlot) => {
    setRound((r) => (r ? choosePlayer(r, slot) : r));
  }, []);

  const spin = useCallback(() => {
    if (actionLockRef.current) return;
    if (!round || round.status !== "ready" || !eligibilityCtx) return;
    const pool = eligibleOutcomes(eligibilityCtx);
    const outcome = pickWeightedOutcome(pool);
    if (!outcome) return;
    actionLockRef.current = true;
    const next = beginSpin(round, outcome.id);
    if (next === round) {
      actionLockRef.current = false;
      return;
    }
    setRotation((prev) => computeFinalRotation(outcome.id, prev, round.extraSpinUsed ? 7 : 6));
    setRound(next);
    const spinMs = reduceMotion ? 450 : 3200;
    if (spinTimerRef.current) clearTimeout(spinTimerRef.current);
    spinTimerRef.current = setTimeout(() => {
      setRound((prev) => (prev && prev.status === "spinning" ? finishSpin(prev) : prev));
    }, spinMs + 100);
  }, [round, eligibilityCtx, reduceMotion]);

  useEffect(
    () => () => {
      if (spinTimerRef.current) clearTimeout(spinTimerRef.current);
    },
    [],
  );

  const outcome = round?.outcomeId ? getOutcomeById(round.outcomeId) : null;
  const mysteryReward = round?.mysteryKey ? getMysteryReward(round.mysteryKey) : null;

  const applyDirectReward = useCallback(
    (r: LuckyRoundState, o: LuckyOutcome) => {
      if (r.outcomeCommitted || !r.playerId) return;
      switch (o.type) {
        case "love_points":
          addPoints(r.playerId, LOVE_POINTS_REWARD);
          break;
        case "scratch_token":
          grantCurrency(r.playerId, { scratch_tokens: 1 });
          break;
        case "fire_token":
          grantCurrency(r.playerId, { fire_tokens: 1 });
          break;
        case "command_token":
          grantCurrency(r.playerId, { command_tokens: 1 });
          break;
        case "mystery": {
          const reward = pickMysteryReward();
          setRound((prev) => (prev ? setMysteryKey(prev, reward.key) : prev));
          grantCurrency(r.playerId, {
            scratch_tokens: reward.scratch_tokens ?? 0,
            command_tokens: reward.command_tokens ?? 0,
            fire_tokens: reward.fire_tokens ?? 0,
          });
          if (reward.love_points) addPoints(r.playerId, reward.love_points);
          break;
        }
        default:
          return;
      }
      setRound((prev) => (prev ? commitReward(prev) : prev));
    },
    [addPoints, grantCurrency],
  );

  // Commit direct-reward outcomes exactly once when the result screen appears.
  useEffect(() => {
    if (!round || round.status !== "result" || !outcome) return;
    if (round.outcomeCommitted) return;
    if (
      outcome.type === "love_points" ||
      outcome.type === "scratch_token" ||
      outcome.type === "fire_token" ||
      outcome.type === "command_token" ||
      outcome.type === "mystery"
    ) {
      applyDirectReward(round, outcome);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round?.status, round?.outcomeCommitted, outcome?.id]);

  const spinAgain = useCallback(() => {
    if (actionLockRef.current) return;
    setRound((prev) => (prev ? applySpinAgain(prev) : prev));
  }, []);

  const launchMiniGame = useCallback(() => {
    if (actionLockRef.current || !round || !outcome) return;
    const routeTo = MINI_GAME_ROUTE[outcome.type];
    if (!routeTo) return;
    actionLockRef.current = true;
    const next = markCompleted(markLaunching(round));
    setRound(next);
    navigate({ to: routeTo, search: { source: "standalone", returnTo } as never });
  }, [round, outcome, navigate, returnTo]);

  const finish = useCallback(() => {
    setRound((prev) => (prev ? markCompleted(prev) : prev));
    if (returnTo === "/night/play" && session) {
      reportDirectorRoundResult(session.id, {
        gameType: "lucky",
        completed: true,
        ...(round?.playerId ? { playerIds: [round.playerId] } : {}),
      });
    }
    navigate({ to: returnTo });
  }, [navigate, returnTo, session, round]);

  if (!storeHydrated || !hydrated || !round) {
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
            emoji="CircleDashed"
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

  const canSpin =
    round.status === "ready" && !!eligibilityCtx && eligibleOutcomes(eligibilityCtx).length > 0;

  return (
    <>
      <Screen>
        <GameHeader
          title={t("lucky_title")}
          exitLabel={t("know_me_exit")}
          onExit={() => setConfirmExit(true)}
        />

        <div className="space-y-5">
          {round.status === "intro" ? (
            <div className="animate-rise space-y-4">
              <ScreenHeader title={t("lucky_who_spins")} />
              <LuckyPlayerSelector
                players={players}
                selected={round.playerId}
                onSelect={selectPlayer}
              />
            </div>
          ) : null}

          {round.status === "ready" || round.status === "spinning" ? (
            <div className="animate-rise space-y-6">
              {round.playerId ? (
                <p className="text-center text-sm font-semibold text-muted-foreground">
                  <CircleDashed className="size-5" aria-hidden /> {players[round.playerId].name}
                </p>
              ) : null}
              <LuckyWheel
                rotation={rotation}
                spinning={round.status === "spinning"}
                reduceMotion={!!reduceMotion}
                onSpin={spin}
                spinDisabled={round.status !== "ready" || !canSpin}
                spinLabel={t("lucky_spin")}
              />
              {!canSpin && round.status === "ready" ? (
                <p className="text-center text-xs text-muted-foreground">
                  {t("lucky_no_eligible")}
                </p>
              ) : null}
              {round.playerId ? <WalletBar wallet={wallets[round.playerId]} compact /> : null}
              {/* Accessible textual fallback — the animation is never the only way to learn the result (#58). */}
              <p className="sr-only" role="status" aria-live="polite">
                {round.status === "spinning" ? t("lucky_spinning") : ""}
              </p>
            </div>
          ) : null}

          {(round.status === "result" || round.status === "launching") && outcome ? (
            <LuckyResultPanel
              outcome={outcome}
              detail={
                outcome.type === "mystery" && mysteryReward ? t(mysteryReward.labelKey) : undefined
              }
            >
              {outcome.type === "spin_again" ? (
                <AhButton block disabled={round.extraSpinUsed} onClick={spinAgain}>
                  <Dices className="size-4" aria-hidden /> {t("lucky_spin_again_cta")}
                </AhButton>
              ) : MINI_GAME_ROUTE[outcome.type] ? (
                <div className="grid gap-2">
                  <p className="text-sm text-muted-foreground">{t("lucky_wheel_picked")}</p>
                  <AhButton block onClick={launchMiniGame}>
                    {t("lucky_start_cta")}
                  </AhButton>
                </div>
              ) : (
                <AhButton block onClick={finish}>
                  {t("lucky_continue")}
                </AhButton>
              )}
            </LuckyResultPanel>
          ) : null}
        </div>
      </Screen>

      <ConfirmDialog
        open={confirmExit}
        onOpenChange={setConfirmExit}
        title={t("lucky_exit_confirm")}
        body={t("lucky_exit_body")}
        confirmLabel={t("know_me_exit")}
        destructive
        onConfirm={() => navigate({ to: returnTo })}
      />
    </>
  );
}
