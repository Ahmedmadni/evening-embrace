import { localPlayStorage } from "@/lib/game/localPlayStorage";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Crown } from "lucide-react";
import {
  AhButton,
  ConfirmDialog,
  EmptyState,
  Panel,
  Screen,
  ScreenHeader,
} from "@/components/afterhours/base";
import { GameHeader } from "@/components/afterhours/nav";
import {
  CommandModeCard,
  CustomCommandInput,
  DareActions,
  DareCard,
  DareResult,
} from "@/components/afterhours/dare";
import {
  BOARD_STORAGE_KEY,
  normalizeBoardState,
  resumeBoardAfterMiniGame,
  type BoardState,
} from "@/lib/game/board";
import { dareText, getDareById, type DareCard as DareCardData } from "@/lib/game/dares";
import {
  acceptDare,
  cancelAcceptance,
  createCommandIntroRound,
  createDareIntroRound,
  drawCommandRound,
  drawDareRound,
  loadDareRoundState,
  loadDareSessionState,
  passDare,
  redrawDare,
  saveDareRoundState,
  saveDareSessionState,
  submitCustomCommand,
  type DareMode,
  type DareRoundState,
  type DareSessionState,
} from "@/lib/game/dareRound";
import { reportDirectorRoundResult } from "@/lib/game/directorReturn";
import { other } from "@/lib/game/knowMe";
import { useStore } from "@/lib/game/store";
import { useI18n } from "@/lib/i18n";
import type { PlayerSlot } from "@/lib/game/types";

export const Route = createFileRoute("/night/dare")({
  validateSearch: (search: Record<string, unknown>) => ({
    source: search["source"] === "board" ? ("board" as const) : ("standalone" as const),
    returnTo: (search["returnTo"] === "/night/play" ? "/night/play" : "/night") as
      "/night" | "/night/play",
    player: (search["player"] === "player1" || search["player"] === "player2"
      ? search["player"]
      : null) as PlayerSlot | null,
  }),
  head: () => ({
    meta: [
      { title: "تحديات — AFTER HOURS" },
      { name: "description", content: "تحديات اختيارية بموافقة الطرفين، والرفض من غير عقوبة." },
      { property: "og:title", content: "تحديات — AFTER HOURS" },
      { property: "og:description", content: "تحديات للسهرة بموافقة الطرفين." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DareRoute,
});

/**
 * Command Cards replaced the old token-paid Command Mode. Keep the legacy
 * rendering/actions below only so an already-persisted old round can finish
 * safely; new sessions can no longer enter that mode from this screen.
 */
const LEGACY_COMMAND_MODE_ENTRY_ENABLED = false;

function loadBoard(sessionId: string): BoardState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localPlayStorage.getItem(BOARD_STORAGE_KEY);
    if (!raw) return null;
    return normalizeBoardState(JSON.parse(raw), sessionId);
  } catch {
    return null;
  }
}
function saveBoard(board: BoardState) {
  try {
    localPlayStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(board));
  } catch {
    /* storage unavailable */
  }
}

function DareRoute() {
  const { source, returnTo, player } = Route.useSearch();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { state, hydrated: storeHydrated, addPoints, spendCurrency } = useStore();
  const { session, players, wallets } = state;

  const [dareSession, setDareSession] = useState<DareSessionState | null>(null);
  const [round, setRound] = useState<DareRoundState | null>(null);
  const [pendingMode, setPendingMode] = useState<DareMode | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const actionLockRef = useRef(false);

  useEffect(() => {
    actionLockRef.current = false;
  }, [round]);

  useEffect(() => {
    if (!storeHydrated || !session) return;
    setDareSession(loadDareSessionState(session.id));
    const savedRound = loadDareRoundState();
    if (savedRound) {
      setRound(savedRound);
    } else if (source === "board") {
      const board = loadBoard(session.id);
      if (!board || !board.pendingMiniGame || board.pendingMiniGame.type !== "dare") {
        setInvalid(true);
      } else {
        setRound(createDareIntroRound("board", board.pendingMiniGame.triggeredByPlayerId));
      }
    }
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeHydrated, session?.id]);

  useEffect(() => {
    if (!hydrated || !dareSession) return;
    saveDareSessionState(dareSession);
  }, [hydrated, dareSession]);
  useEffect(() => {
    if (!hydrated) return;
    saveDareRoundState(round);
  }, [hydrated, round]);

  const dare: DareCardData | undefined = round?.dareId ? getDareById(round.dareId) : undefined;
  const selectOpts = useMemo(
    () =>
      session
        ? {
            level: session.game_level ?? "romantic",
            mutualPreferenceIds: session.mutual_preference_ids,
            excludedIds: dareSession?.usedDareIds ?? [],
          }
        : null,
    [session, dareSession],
  );

  const finishUsedTracking = useCallback(
    (dareId: string | null) => {
      if (!dareId || !dareSession) return;
      setDareSession((s) =>
        s
          ? {
              ...s,
              usedDareIds: s.usedDareIds.includes(dareId)
                ? s.usedDareIds
                : [...s.usedDareIds, dareId],
            }
          : s,
      );
    },
    [dareSession],
  );

  const beginDareMode = useCallback(() => {
    if (actionLockRef.current || !session || !dareSession) return;
    actionLockRef.current = true;
    const directorPlayer =
      returnTo === "/night/play" && player && players?.[player] ? player : null;
    const targetSlot: PlayerSlot =
      directorPlayer ?? (dareSession.standaloneRoundNumber % 2 === 1 ? "player1" : "player2");
    setRound(createDareIntroRound("standalone", targetSlot));
    setPendingMode(null);
  }, [session, dareSession, returnTo, player, players]);

  const beginCommandMode = useCallback(() => {
    if (!LEGACY_COMMAND_MODE_ENTRY_ENABLED) return;
    setPendingMode("command");
  }, []);

  const selectIssuer = useCallback(
    (slot: PlayerSlot) => {
      if (actionLockRef.current) return;
      if (wallets[slot].command_tokens <= 0) return;
      actionLockRef.current = true;
      setRound(createCommandIntroRound(slot, other(slot)));
      setPendingMode(null);
    },
    [wallets],
  );

  const spendCommandToken = useCallback(() => {
    if (actionLockRef.current) return;
    if (!round || round.mode !== "command" || !round.issuerPlayerId || round.tokenCommitted) return;
    const ok = spendCurrency(round.issuerPlayerId, "command_tokens", 1);
    if (!ok) return;
    actionLockRef.current = true;
    setRound({ ...round, tokenCommitted: true, updatedAt: new Date().toISOString() });
  }, [round, spendCurrency]);

  const draw = useCallback(() => {
    if (actionLockRef.current || !round || !selectOpts) return;
    actionLockRef.current = true;
    if (round.mode === "command") {
      const result = drawCommandRound(round, selectOpts);
      setRound(result.round);
    } else {
      const result = drawDareRound(round, selectOpts);
      setRound(result.round);
    }
  }, [round, selectOpts]);

  const submitCustom = useCallback(
    (text: string) => {
      if (actionLockRef.current || !round) return;
      actionLockRef.current = true;
      setRound(submitCustomCommand(round, text));
    },
    [round],
  );

  const redraw = useCallback(() => {
    if (actionLockRef.current || !round || !selectOpts || !dareSession) return;
    actionLockRef.current = true;
    const result = redrawDare(round, selectOpts, dareSession.usedDareIds);
    if (round.dareId) finishUsedTracking(round.dareId);
    setRound(result.round);
  }, [round, selectOpts, dareSession, finishUsedTracking]);

  const accept = useCallback(() => {
    if (actionLockRef.current || !round) return;
    actionLockRef.current = true;
    setRound(acceptDare(round));
  }, [round]);

  const cancelAccept = useCallback(() => {
    if (actionLockRef.current || !round) return;
    actionLockRef.current = true;
    setRound(cancelAcceptance(round));
  }, [round]);

  const complete = useCallback(() => {
    if (actionLockRef.current || !round) return;
    actionLockRef.current = true;
    const points = dare?.rewardPoints ?? 0;
    if (!round.rewardCommitted && points > 0) {
      addPoints(round.targetPlayerId, points);
    }
    if (round.dareId) finishUsedTracking(round.dareId);
    setRound({
      ...round,
      status: "completed",
      rewardCommitted: true,
      updatedAt: new Date().toISOString(),
    });
  }, [round, dare, addPoints, finishUsedTracking]);

  const pass = useCallback(() => {
    if (actionLockRef.current || !round) return;
    actionLockRef.current = true;
    if (round.dareId) finishUsedTracking(round.dareId);
    setRound({
      ...passDare(round),
      passPenaltyCommitted: true,
      updatedAt: new Date().toISOString(),
    });
  }, [round, finishUsedTracking]);

  const returnToBoardIfNeeded = useCallback(() => {
    if (!session || !round || round.source !== "board") return;
    const board = loadBoard(session.id);
    if (board?.pendingMiniGame) saveBoard(resumeBoardAfterMiniGame(board));
  }, [session, round]);

  const backToHub = useCallback(() => {
    returnToBoardIfNeeded();
    if (round?.source !== "board" && returnTo === "/night/play" && session) {
      reportDirectorRoundResult(session.id, {
        gameType: "dare",
        completed: round?.status === "completed",
      });
    }
    setRound(null);
    navigate({ to: round?.source === "board" ? "/night/board" : returnTo });
  }, [returnToBoardIfNeeded, navigate, round?.source, round?.status, returnTo, session]);

  const newRound = useCallback(() => {
    if (!dareSession) return;
    const nextNumber = dareSession.standaloneRoundNumber + 1;
    setDareSession({ ...dareSession, standaloneRoundNumber: nextNumber });
    setRound(null);
    setPendingMode(null);
  }, [dareSession]);

  if (!storeHydrated || !hydrated) {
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
            emoji="Flame"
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

  if (invalid) {
    return (
      <Screen>
        <div className="pt-16">
          <EmptyState
            emoji="CircleHelp"
            title={t("know_me_recovery_title")}
            body={t("know_me_recovery_board_not_pending")}
            action={
              <AhButton
                variant="outline"
                size="md"
                onClick={() =>
                  navigate({
                    to: "/night/board",
                    search: { source: "standalone", returnTo: "/night" },
                  })
                }
              >
                {t("know_me_recovery_back")}
              </AhButton>
            }
          />
        </div>
      </Screen>
    );
  }

  const exitConfirm = () => setConfirmExit(true);
  const exitNow = () => navigate({ to: source === "board" ? "/night/board" : returnTo });

  return (
    <>
      <Screen>
        <GameHeader title={lang === "ar" ? "تحديات" : t("dare_title")} exitLabel={t("know_me_exit")} onExit={exitConfirm} />

        <div className="space-y-5">
          {!round && !pendingMode ? (
            <div className="animate-rise space-y-4">
              <ScreenHeader
                title={lang === "ar" ? "تحدي جديد" : t("dare_choose_mode_title")}
                {...(lang === "ar"
                  ? { subtitle: "التحدي اختياري دايمًا، والتخطي من غير أي خصم." }
                  : {})}
              />
              <div className="grid gap-3">
                <AhButton block onClick={beginDareMode}>
                  {lang === "ar" ? "هات التحدي" : t("dare_mode_dare")}
                </AhButton>
                {LEGACY_COMMAND_MODE_ENTRY_ENABLED ? (
                  <AhButton variant="outline" size="md" block onClick={beginCommandMode}>
                    {t("dare_mode_command")}
                  </AhButton>
                ) : null}
              </div>
            </div>
          ) : null}

          {!round && pendingMode === "command" ? (
            <div className="animate-rise space-y-4">
              <CommandModeCard
                players={players}
                wallets={wallets}
                issuerId={null}
                onSelectIssuer={selectIssuer}
              />
            </div>
          ) : null}

          {round && round.status === "intro" && round.mode === "dare" ? (
            <div className="animate-rise flex min-h-[50vh] flex-col items-center justify-center gap-5 text-center">
              <ScreenHeader
                eyebrow={lang === "ar" ? "الدور على" : t("dare_who_target")}
                title={players[round.targetPlayerId].name}
              />
              <AhButton onClick={draw}>{lang === "ar" ? "اكشف التحدي" : t("dare_draw")}</AhButton>
            </div>
          ) : null}

          {round &&
          round.status === "intro" &&
          round.mode === "command" &&
          !round.issuerPlayerId ? (
            <CommandModeCard
              players={players}
              wallets={wallets}
              issuerId={null}
              onSelectIssuer={selectIssuer}
            />
          ) : null}

          {round &&
          round.status === "intro" &&
          round.mode === "command" &&
          round.issuerPlayerId &&
          !round.tokenCommitted ? (
            <div className="animate-rise space-y-4 text-center">
              <p className="text-sm text-muted-foreground">
                {players[round.issuerPlayerId].name} → {players[round.targetPlayerId].name}
              </p>
              <AhButton block onClick={spendCommandToken}>
                <Crown className="size-4" aria-hidden /> {t("dare_command_use_token")}
              </AhButton>
            </div>
          ) : null}

          {round && round.status === "intro" && round.mode === "command" && round.tokenCommitted ? (
            <div className="animate-rise space-y-3">
              <AhButton block onClick={draw}>
                {t("dare_command_draw_library")}
              </AhButton>
              <p className="text-center text-xs text-muted-foreground">{t("dare_command_or")}</p>
              <p className="text-sm font-semibold text-muted-foreground">
                {t("dare_command_custom")}
              </p>
              <CustomCommandInput onSubmit={submitCustom} />
            </div>
          ) : null}

          {round && (round.status === "revealed" || round.status === "accepted") ? (
            <div className="space-y-4">
              {round.customText ? (
                <Panel className="animate-rise space-y-3 text-center">
                  <p className="text-xs font-semibold uppercase tracking-[0.28em] text-primary/80">
                    {t("dare_command_badge")}
                  </p>
                  <p className="text-lg font-bold leading-snug">{round.customText}</p>
                </Panel>
              ) : dare ? (
                <DareCard
                  {...(round.mode === "command" ? { eyebrow: t("dare_command_badge") } : {})}
                  prompt={dareText(dare, lang)}
                  category={dare.category}
                  intensity={dare.intensity}
                  points={dare.rewardPoints}
                />
              ) : null}

              {round.status === "revealed" ? (
                <DareActions
                  onAccept={accept}
                  onPass={pass}
                  {...(round.customText ? {} : { onRedraw: redraw })}
                  redrawAvailable={!round.redrawUsed && !round.customText}
                  mode={round.mode}
                />
              ) : (
                <div className="grid gap-2">
                  <AhButton block onClick={complete}>
                    {t("dare_complete")}
                  </AhButton>
                  <AhButton variant="outline" size="md" block onClick={cancelAccept}>
                    {t("dare_cancel_accept")}
                  </AhButton>
                </div>
              )}
            </div>
          ) : null}

          {round && (round.status === "completed" || round.status === "passed") ? (
            <DareResult
              completed={round.status === "completed"}
              points={round.status === "completed" ? (dare?.rewardPoints ?? 0) : 0}
              boardMode={round.source === "board"}
              directorMode={round.source !== "board" && returnTo === "/night/play"}
              onNewRound={newRound}
              onBackHub={backToHub}
            />
          ) : null}
        </div>
      </Screen>

      <ConfirmDialog
        open={confirmExit}
        onOpenChange={setConfirmExit}
        title={t("dare_exit_confirm")}
        body={t("dare_exit_body")}
        confirmLabel={t("know_me_exit")}
        destructive
        onConfirm={exitNow}
      />
    </>
  );
}
