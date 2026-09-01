import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AhButton, ConfirmDialog, Screen, ScreenHeader } from "@/components/afterhours/base";
import { GameHeader } from "@/components/afterhours/nav";
import { PositionEmptyState, PositionHandGrid } from "@/components/afterhours/positions";
import {
  ScratchLoadError,
  ScratchNoTokens,
  ScratchPlayerSelector,
  ScratchResumeHint,
} from "@/components/afterhours/scratch";
import { ScratchCard } from "@/components/afterhours/scratchCard";
import { reportDirectorRoundResult } from "@/lib/game/directorReturn";
import {
  activePositionIds,
  loadPositionDeckState,
  savePositionDeckState,
  type PositionDeckState,
} from "@/lib/game/positionDeck";
import {
  SCRATCH_TOKEN_COST,
  acceptScratchResult,
  choosePlayer,
  createIntroRound,
  forceReveal,
  loadScratchRoundState,
  redrawScratch,
  returnToChoosing,
  saveScratchRoundState,
  selectScratchCandidate,
  selectedScratchCard,
  startPaidRound,
  updateScratchProgress,
  type ScratchRoundState,
} from "@/lib/game/scratchRound";
import { useStore } from "@/lib/game/store";
import { useI18n } from "@/lib/i18n";
import type { PlayerSlot } from "@/lib/game/types";

export const Route = createFileRoute("/night/scratch")({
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
      { title: "Scratch Night — AFTER HOURS" },
      { name: "description", content: "اخدشا الطبقة المعدنية واكشفا بطاقتكما." },
      { property: "og:title", content: "Scratch Night — AFTER HOURS" },
      { property: "og:description", content: "بطاقة خدش واحدة، مفاجأة واحدة." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ScratchNightRoute,
});

// Never expose a free-token bypass outside a local dev server build.
const DEV_BYPASS = import.meta.env.DEV === true;

function ScratchNightRoute() {
  const { source, returnTo, player } = Route.useSearch();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { state, hydrated: storeHydrated, spendCurrency } = useStore();
  const { players, wallets, settings, session } = state;
  const isDirector = source !== "board" && returnTo === "/night/play";

  const backToDirector = useCallback(() => {
    if (isDirector && session) {
      reportDirectorRoundResult(session.id, { gameType: "scratch", completed: true });
    }
    navigate({ to: returnTo });
  }, [isDirector, session, navigate, returnTo]);

  const [deck, setDeck] = useState<PositionDeckState | null>(null);
  const [round, setRound] = useState<ScratchRoundState | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [busy, setBusy] = useState(false);
  // React state updates (including setBusy) are not visible synchronously
  // to a second handler invocation fired back-to-back in the same tick
  // (e.g. two native click events dispatched before either re-render
  // commits) — `busy` alone can't stop that. This ref is the actual
  // synchronous double-invoke guard; it's unlocked once the resulting
  // round state has actually committed (see the effect below).
  const actionLockRef = useRef(false);
  useEffect(() => {
    actionLockRef.current = false;
  }, [round]);

  const hasCards = activePositionIds().length > 0;
  const reduceMotion =
    !settings.animations ||
    (typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    setDeck(loadPositionDeckState());
    setRound(loadScratchRoundState() ?? createIntroRound());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || !deck) return;
    savePositionDeckState(deck);
  }, [hydrated, deck]);
  useEffect(() => {
    if (!hydrated) return;
    saveScratchRoundState(round);
  }, [hydrated, round]);

  // Director-launched rounds: default the opening/paying player to the
  // Director's chosen player, validated against the session's actual
  // player roster, once the store is ready. Standalone selection (via
  // ScratchPlayerSelector) is unchanged — the player can still switch it.
  useEffect(() => {
    if (!storeHydrated || !hydrated || !players || !round) return;
    if (round.status !== "intro" || round.playerId) return;
    if (returnTo !== "/night/play" || !player || !players[player]) return;
    setRound((r) => (r ? choosePlayer(r, player) : r));
  }, [storeHydrated, hydrated, players, round, returnTo, player]);

  const buzz = useCallback(
    (ms: number) => {
      if (!settings.haptics) return;
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(ms);
    },
    [settings.haptics],
  );

  const selectPlayer = useCallback((slot: PlayerSlot) => {
    setRound((r) => (r ? choosePlayer(r, slot) : r));
  }, []);

  const startPaid = useCallback(() => {
    if (actionLockRef.current) return;
    if (!deck || !round || !round.playerId || round.tokenConsumed) return;
    const slot = round.playerId;
    const tokens = wallets[slot].scratch_tokens;
    if (tokens < SCRATCH_TOKEN_COST && !DEV_BYPASS) return;
    actionLockRef.current = true;
    setBusy(true);
    if (tokens >= SCRATCH_TOKEN_COST) {
      spendCurrency(slot, "scratch_tokens", SCRATCH_TOKEN_COST);
    }
    // else: DEV-only bypass — no wallet mutation, token requirement skipped.
    const result = startPaidRound(deck, round);
    setDeck(result.deck);
    setRound(result.round);
    setBusy(false);
    // A no-op domain guard (stale/blocked transition) returns the same
    // round reference — React then skips the re-render that would
    // otherwise unlock us via the effect below, so unlock right here.
    if (result.round === round) actionLockRef.current = false;
  }, [deck, round, wallets, spendCurrency]);

  const pick = useCallback(
    (index: number) => {
      if (actionLockRef.current) return;
      if (!deck || !round) return;
      const id = round.candidateIds[index];
      if (id === undefined) return;
      actionLockRef.current = true;
      setBusy(true);
      const result = selectScratchCandidate(deck, round, id);
      setDeck(result.deck);
      setRound(result.round);
      setImageError(false);
      setBusy(false);
      if (result.round === round) actionLockRef.current = false;
    },
    [deck, round],
  );

  const onProgress = useCallback((p: number) => {
    setRound((prev) => {
      if (!prev) return prev;
      const wasScratching = prev.status === "scratching";
      const next = updateScratchProgress(prev, p);
      if (wasScratching && p >= 0.5 && prev.scratchProgress < 0.5) buzz(10);
      if (wasScratching && next.status === "revealed") buzz(40);
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onFallbackReveal = useCallback(() => {
    setRound((prev) => (prev ? forceReveal(prev) : prev));
  }, []);

  const redraw = useCallback(() => {
    if (actionLockRef.current) return;
    if (!deck || !round) return;
    actionLockRef.current = true;
    setBusy(true);
    const result = redrawScratch(deck, round);
    setDeck(result.deck);
    setRound(result.round);
    setImageError(false);
    setBusy(false);
    if (result.round === round) actionLockRef.current = false;
  }, [deck, round]);

  const accept = useCallback(() => {
    if (actionLockRef.current) return;
    if (!round) return;
    actionLockRef.current = true;
    setBusy(true);
    const next = acceptScratchResult(round);
    setRound(next);
    setBusy(false);
    if (next === round) actionLockRef.current = false;
  }, [round]);

  const newRound = useCallback(() => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    setRound((prev) => {
      const fresh = createIntroRound();
      fresh.playerId = prev?.playerId ?? null;
      return fresh;
    });
    setImageError(false);
  }, []);

  const handleImageError = useCallback(() => setImageError(true), []);

  const handleImageErrorRetry = useCallback(() => {
    if (!round?.redrawUsed) {
      redraw();
      return;
    }
    if (actionLockRef.current) return;
    if (!deck) return;
    actionLockRef.current = true;
    const result = returnToChoosing(deck, round);
    setDeck(result.deck);
    setRound(result.round);
    setImageError(false);
    if (result.round === round) actionLockRef.current = false;
  }, [deck, round, redraw]);

  if (!storeHydrated || !hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  if (!players || !round) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  const card = selectedScratchCard(round);
  const selectedTokens = round.playerId ? wallets[round.playerId].scratch_tokens : 0;

  return (
    <>
      <Screen>
        <GameHeader
          title={t("scratch_title")}
          exitLabel={t("know_me_exit")}
          onExit={() => setConfirmExit(true)}
        />

        <div className="space-y-5">
          {!hasCards ? (
            <PositionEmptyState />
          ) : round.status === "intro" ? (
            <div className="space-y-5">
              <ScreenHeader title={t("scratch_who_opens")} />
              <ScratchPlayerSelector
                players={players}
                wallets={wallets}
                selected={round.playerId}
                onSelect={selectPlayer}
              />
              {round.playerId ? (
                selectedTokens < SCRATCH_TOKEN_COST && !DEV_BYPASS ? (
                  <ScratchNoTokens onBack={() => navigate({ to: returnTo })} />
                ) : (
                  <div className="space-y-2 text-center">
                    <p className="text-xs font-semibold text-muted-foreground">
                      {t("scratch_you_have")} {selectedTokens} {t("scratch_tokens")}
                    </p>
                    <AhButton block disabled={busy} onClick={startPaid}>
                      {t("scratch_start")}
                    </AhButton>
                    {DEV_BYPASS && selectedTokens < SCRATCH_TOKEN_COST ? (
                      <p className="text-[10px] font-semibold text-destructive">
                        {t("scratch_dev_bypass")}
                      </p>
                    ) : null}
                  </div>
                )
              ) : null}
            </div>
          ) : round.status === "choosing" ? (
            <div className="space-y-4">
              <ScreenHeader title={t("position_intro_title")} subtitle={t("position_intro_body")} />
              <PositionHandGrid count={round.candidateIds.length} disabled={busy} onSelect={pick} />
            </div>
          ) : (
            <div className="space-y-4">
              {round.status !== "accepted" ? (
                <ScreenHeader title={t("position_result_title")} />
              ) : null}

              {round.status === "scratching" ? <ScratchResumeHint /> : null}

              {imageError && card ? (
                <ScratchLoadError onRetry={handleImageErrorRetry} />
              ) : card ? (
                <ScratchCard
                  key={card.id}
                  imageUrl={card.imageUrl}
                  cardNumber={card.id}
                  revealed={round.status !== "scratching"}
                  reduceMotion={!!reduceMotion}
                  onProgress={onProgress}
                  onImageError={handleImageError}
                  onFallbackReveal={onFallbackReveal}
                />
              ) : null}

              {round.status === "revealed" && !imageError ? (
                <div className="grid gap-2">
                  <AhButton block disabled={busy} onClick={accept}>
                    {t("position_accept")}
                  </AhButton>
                  {!round.redrawUsed ? (
                    <AhButton variant="outline" size="md" block disabled={busy} onClick={redraw}>
                      {t("position_redraw")}
                    </AhButton>
                  ) : null}
                </div>
              ) : null}

              {round.status === "accepted" ? (
                isDirector ? (
                  <AhButton block onClick={backToDirector}>
                    {t("director_back_to_director")}
                  </AhButton>
                ) : (
                  <div className="grid gap-2">
                    <AhButton block onClick={newRound}>
                      {t("scratch_new_round")}
                    </AhButton>
                    <AhButton
                      variant="outline"
                      size="md"
                      block
                      onClick={() => navigate({ to: returnTo })}
                    >
                      {t("position_back_hub")}
                    </AhButton>
                  </div>
                )
              ) : null}
            </div>
          )}
        </div>
      </Screen>

      <ConfirmDialog
        open={confirmExit}
        onOpenChange={setConfirmExit}
        title={t("position_exit_confirm")}
        body={t("position_exit_body")}
        confirmLabel={t("know_me_exit")}
        destructive
        onConfirm={() => navigate({ to: returnTo })}
      />
    </>
  );
}
