import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { AhButton, ConfirmDialog, Panel, Screen, ScreenHeader } from "@/components/afterhours/base";
import { GameHeader } from "@/components/afterhours/nav";
import {
  PositionEmptyState,
  PositionHandGrid,
  PositionImageError,
  PositionRevealCard,
} from "@/components/afterhours/positions";
import { reportDirectorRoundResult } from "@/lib/game/directorReturn";
import {
  activePositionIds,
  loadPositionDeckState,
  savePositionDeckState,
  type PositionDeckState,
} from "@/lib/game/positionDeck";
import {
  acceptCurrent,
  loadPositionRoundState,
  redrawCurrent,
  savePositionRoundState,
  selectCandidate,
  selectedCard,
  startPositionRound,
  type PositionRoundState,
} from "@/lib/game/positionRound";
import { useStore } from "@/lib/game/store";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/night/positions")({
  validateSearch: (search: Record<string, unknown>) => ({
    returnTo: (search["returnTo"] === "/night/play" ? "/night/play" : "/night") as
      "/night" | "/night/play",
  }),
  head: () => ({
    meta: [
      { title: "Position Cards — AFTER HOURS" },
      { name: "description", content: "بطاقات مصورة خاصة — اختارا واحدة ودعا الحظ يقرر." },
      { property: "og:title", content: "Position Cards — AFTER HOURS" },
      { property: "og:description", content: "بطاقة واحدة، مفاجأة واحدة." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PositionCardsRoute,
});

function PositionCardsRoute() {
  const { returnTo } = Route.useSearch();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { state } = useStore();
  const isDirector = returnTo === "/night/play";

  const backToDirector = useCallback(() => {
    if (isDirector && state.session) {
      reportDirectorRoundResult(state.session.id, { gameType: "position_cards", completed: true });
    }
    navigate({ to: returnTo });
  }, [isDirector, state.session, navigate, returnTo]);

  const [deck, setDeck] = useState<PositionDeckState | null>(null);
  const [round, setRound] = useState<PositionRoundState | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [busy, setBusy] = useState(false); // guards double-click / rapid-tap

  const hasCards = activePositionIds().length > 0;

  // Hydrate once on mount.
  useEffect(() => {
    setDeck(loadPositionDeckState());
    setRound(loadPositionRoundState());
    setHydrated(true);
  }, []);

  // Persist on every change (resume works after reload).
  useEffect(() => {
    if (!hydrated || !deck) return;
    savePositionDeckState(deck);
  }, [hydrated, deck]);
  useEffect(() => {
    if (!hydrated) return;
    savePositionRoundState(round);
  }, [hydrated, round]);

  const beginRound = useCallback(() => {
    if (!deck) return;
    const started = startPositionRound(deck);
    setDeck(started.deck);
    setRound(started.round);
    setImageError(false);
  }, [deck]);

  const pick = useCallback(
    (index: number) => {
      if (!deck || !round || busy) return;
      const id = round.candidateIds[index];
      if (id === undefined) return;
      setBusy(true);
      const result = selectCandidate(deck, round, id);
      setDeck(result.deck);
      setRound(result.round);
      setImageError(false);
      setBusy(false);
    },
    [deck, round, busy],
  );

  const redraw = useCallback(() => {
    if (!deck || !round || busy) return;
    setBusy(true);
    const result = redrawCurrent(deck, round);
    setDeck(result.deck);
    setRound(result.round);
    setImageError(false);
    setBusy(false);
  }, [deck, round, busy]);

  const accept = useCallback(() => {
    if (!round || busy) return;
    setBusy(true);
    setRound(acceptCurrent(round));
    setBusy(false);
  }, [round, busy]);

  const handleImageError = useCallback(() => setImageError(true), []);

  const handleImageErrorRetry = useCallback(() => {
    if (!round) return;
    if (!round.redrawUsed) {
      redraw();
    } else {
      beginRound();
    }
  }, [round, redraw, beginRound]);

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  const card = round ? selectedCard(round) : null;

  return (
    <>
      <Screen>
        <GameHeader
          title={t("position_title")}
          exitLabel={t("know_me_exit")}
          onExit={() => setConfirmExit(true)}
        />

        <div className="space-y-5">
          {!hasCards ? (
            <PositionEmptyState />
          ) : !round ? (
            <div className="animate-rise flex min-h-[60vh] flex-col items-center justify-center gap-5 text-center">
              <ScreenHeader title={t("position_intro_title")} subtitle={t("position_intro_body")} />
              <AhButton onClick={beginRound}>{t("position_start")}</AhButton>
            </div>
          ) : round.status === "choosing" ? (
            <div className="space-y-4">
              <ScreenHeader title={t("position_intro_title")} subtitle={t("position_intro_body")} />
              <PositionHandGrid count={round.candidateIds.length} disabled={busy} onSelect={pick} />
            </div>
          ) : (
            <div className="space-y-4">
              <Panel className="animate-rise p-4 text-center">
                <p className="text-base font-bold">{t("position_result_title")}</p>
              </Panel>

              {imageError && card ? (
                <PositionImageError onRetry={handleImageErrorRetry} />
              ) : card ? (
                <PositionRevealCard card={card} onError={handleImageError} />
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
                    <AhButton block onClick={beginRound}>
                      {t("position_new_round")}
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
