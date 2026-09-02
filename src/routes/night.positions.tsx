import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Pause, Play, RotateCcw, Timer, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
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
  toPositionCard,
  type PositionDeckState,
} from "@/lib/game/positionDeck";
import {
  clearPositionNightState,
  createPositionNight,
  currentPositionNightCard,
  dealPositionNightCandidates,
  elapsedPositionNightMs,
  finishCurrentPosition,
  loadPositionNightState,
  pausePositionNightTimer,
  savePositionNightState,
  selectPositionNightCard,
  startPositionNightExecution,
  startPositionNightTimer,
  type PositionNightState,
  type PositionRating,
} from "@/lib/game/positionNight";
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
      { title: "كروت الوضعيات — AFTER HOURS" },
      { name: "description", content: "اختاروا كروت الليلة الأول، وبعدها نفّذوها واحدة واحدة." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PositionCardsRoute,
});

function PositionCardsRoute() {
  const { returnTo } = Route.useSearch();
  return returnTo === "/night/play" ? (
    <DirectorPositionCards returnTo={returnTo} />
  ) : (
    <PositionNightCards returnTo={returnTo} />
  );
}

function PositionNightCards({ returnTo }: { returnTo: "/night" }) {
  const navigate = useNavigate();
  const [deck, setDeck] = useState<PositionDeckState | null>(null);
  const [night, setNight] = useState<PositionNightState | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [, forceTick] = useState(0);

  const hasCards = activePositionIds().length > 0;

  useEffect(() => {
    setDeck(loadPositionDeckState());
    setNight(loadPositionNightState());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || !deck) return;
    savePositionDeckState(deck);
  }, [hydrated, deck]);

  useEffect(() => {
    if (!hydrated) return;
    savePositionNightState(night);
  }, [hydrated, night]);

  useEffect(() => {
    if (!night?.timer.runningSince) return;
    const id = window.setInterval(() => forceTick((v) => v + 1), 250);
    return () => window.clearInterval(id);
  }, [night?.timer.runningSince]);

  const dealNext = useCallback(
    (baseNight: PositionNightState, baseDeck: PositionDeckState) => {
      const dealt = dealPositionNightCandidates(baseDeck, baseNight);
      setDeck(dealt.deck);
      setNight(dealt.night);
    },
    [],
  );

  const startNight = useCallback(
    (count: number) => {
      if (!deck) return;
      clearPositionNightState();
      const created = createPositionNight(count);
      dealNext(created, deck);
    },
    [deck, dealNext],
  );

  const pick = useCallback(
    (index: number) => {
      if (!deck || !night || busy) return;
      const id = night.currentCandidateIds[index];
      if (id === undefined) return;
      setBusy(true);
      const picked = selectPositionNightCard(deck, night, id);
      setDeck(picked.deck);
      setNight(picked.night);
      setImageError(false);
      if (picked.night.status === "choosing") {
        window.setTimeout(() => dealNext(picked.night, picked.deck), 260);
      }
      setBusy(false);
    },
    [deck, night, busy, dealNext],
  );

  const selectedCards = useMemo(
    () => (night?.selectedIds ?? []).map((id) => toPositionCard(id)),
    [night?.selectedIds],
  );
  const activeCard = night ? currentPositionNightCard(night) : null;
  const elapsedMs = night ? elapsedPositionNightMs(night) : 0;
  const elapsedLabel = formatDuration(elapsedMs);

  const finishWithRating = useCallback(
    (rating: PositionRating) => {
      if (!night || busy) return;
      setBusy(true);
      setNight(finishCurrentPosition(night, rating));
      setImageError(false);
      setBusy(false);
    },
    [night, busy],
  );

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">جاري التحميل…</p>
      </Screen>
    );
  }

  return (
    <>
      <Screen>
        <GameHeader
          title="كروت الوضعيات"
          exitLabel="خروج"
          onExit={() => setConfirmExit(true)}
        />

        <div className="space-y-5">
          {!hasCards ? (
            <PositionEmptyState />
          ) : !night ? (
            <div className="animate-rise space-y-5 py-8 text-center">
              <ScreenHeader
                title="هنختار كام كارت الليلة؟"
                subtitle="اختاروا العدد الأول. كل واحد هيسحب بالتبادل، وبعدها تنفّذوا الكروت واحدة واحدة."
              />
              <div className="grid grid-cols-2 gap-3">
                {[3, 5, 7, 10].map((count) => (
                  <AhButton key={count} variant="outline" size="lg" onClick={() => startNight(count)}>
                    {count} كروت
                  </AhButton>
                ))}
              </div>
              <Panel className="text-sm leading-6 text-muted-foreground">
                أي كارت يظهر قدامكم في مجموعة اختيار مش هيظهر تاني في نفس الليلة، والكارت اللي تختاروه
                بيتأخر من الظهور لحد ما دورة كل الوضعيات تخلص.
              </Panel>
            </div>
          ) : night.status === "choosing" ? (
            <div className="space-y-4">
              <ScreenHeader
                title={night.turn === "player1" ? "دور الطرف الأول" : "دور الطرف التاني"}
                subtitle={`اخترتوا ${night.selectedIds.length} من ${night.targetCount}`}
              />

              {night.currentCandidateIds.length > 0 ? (
                <PositionHandGrid
                  key={night.currentCandidateIds.join("-")}
                  count={night.currentCandidateIds.length}
                  disabled={busy}
                  onSelect={pick}
                />
              ) : (
                <Panel className="space-y-3 text-center">
                  <p className="font-bold">مفيش كروت جديدة كفاية من غير تكرار الليلة دي.</p>
                  <p className="text-sm text-muted-foreground">
                    نقدر نبدأ بالكروت اللي اخترتوها بالفعل، أو نبدأ ليلة جديدة بعدين.
                  </p>
                  {night.selectedIds.length > 0 ? (
                    <AhButton block onClick={() => setNight({ ...night, status: "ready" })}>
                      ابدأ بالكروت المختارة
                    </AhButton>
                  ) : null}
                </Panel>
              )}

              <SelectedTray cards={selectedCards} />
            </div>
          ) : night.status === "ready" ? (
            <div className="space-y-5 py-6 text-center">
              <ScreenHeader
                title="اختيارات الليلة جاهزة"
                subtitle={`اخترتوا ${night.selectedIds.length} كارت. دلوقتي نبدأ التنفيذ كارت كارت.`}
              />
              <SelectedTray cards={selectedCards} large />
              <AhButton block size="lg" onClick={() => setNight(startPositionNightExecution(night))}>
                يلا نبدأ الليلة
              </AhButton>
            </div>
          ) : night.status === "executing" && activeCard ? (
            <div className="space-y-4">
              <Panel className="text-center">
                <p className="text-sm text-muted-foreground">
                  الكارت {night.executionIndex + 1} من {night.selectedIds.length}
                </p>
                <p className="mt-1 text-lg font-black">نفّذوا الكارت وبعدين سجّلوا المدة والتقييم</p>
              </Panel>

              {imageError ? (
                <PositionImageError onRetry={() => setImageError(false)} />
              ) : (
                <PositionRevealCard card={activeCard} onError={() => setImageError(true)} />
              )}

              <Panel className="space-y-4 text-center">
                <div className="flex items-center justify-center gap-2">
                  <Timer className="size-5 text-coral" />
                  <span className="text-3xl font-black tabular-nums">{elapsedLabel}</span>
                </div>

                {!night.timer.runningSince ? (
                  <AhButton
                    block
                    onClick={() => setNight(startPositionNightTimer(night))}
                  >
                    <Play className="size-4" />
                    {night.timer.accumulatedMs > 0 ? "كمّل المؤقت" : "ابدأ المؤقت"}
                  </AhButton>
                ) : (
                  <AhButton
                    variant="outline"
                    block
                    onClick={() => setNight(pausePositionNightTimer(night))}
                  >
                    <Pause className="size-4" />
                    وقف مؤقت
                  </AhButton>
                )}

                <div className="border-t border-border pt-4">
                  <p className="mb-3 text-sm font-bold">كانت عاملة إيه؟</p>
                  <div className="grid grid-cols-2 gap-2">
                    <RatingButton label="عجبتنا جدًا" onClick={() => finishWithRating("love")} />
                    <RatingButton label="حلوة" onClick={() => finishWithRating("good")} />
                    <RatingButton label="عادية" onClick={() => finishWithRating("okay")} />
                    <RatingButton label="مش بتاعتنا" onClick={() => finishWithRating("skip")} />
                  </div>
                </div>
              </Panel>

              <SelectedTray cards={selectedCards} executionIndex={night.executionIndex} />
            </div>
          ) : night.status === "completed" ? (
            <div className="space-y-5 py-6 text-center">
              <ScreenHeader
                title="خلصتوا كروت الليلة"
                subtitle={`نفّذتوا ${night.executions.length} كارت. المدة والتقييم محفوظين على الجهاز.`}
              />
              <div className="space-y-2">
                {night.executions.map((item, index) => (
                  <Panel key={`${item.positionId}-${item.completedAt}`} className="flex items-center justify-between gap-3">
                    <span className="font-bold">كارت #{item.positionId}</span>
                    <span className="text-sm text-muted-foreground">{formatDuration(item.durationMs)}</span>
                    <span className="text-sm">{ratingLabel(item.rating)}</span>
                  </Panel>
                ))}
              </div>
              <AhButton
                block
                onClick={() => {
                  clearPositionNightState();
                  setNight(null);
                }}
              >
                <RotateCcw className="size-4" />
                ليلة جديدة
              </AhButton>
              <AhButton variant="outline" block onClick={() => navigate({ to: returnTo })}>
                ارجع للألعاب
              </AhButton>
            </div>
          ) : null}
        </div>
      </Screen>

      <ConfirmDialog
        open={confirmExit}
        onOpenChange={setConfirmExit}
        title="تخرج من الليلة؟"
        body="اختياراتك محفوظة وهتقدر ترجع تكمل من نفس المكان."
        confirmLabel="خروج"
        destructive
        onConfirm={() => navigate({ to: returnTo })}
      />
    </>
  );
}

function SelectedTray({
  cards,
  executionIndex,
  large = false,
}: {
  cards: ReturnType<typeof toPositionCard>[];
  executionIndex?: number;
  large?: boolean;
}) {
  if (cards.length === 0) return null;
  return (
    <Panel className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold">كروت الليلة</p>
        <span className="text-xs text-muted-foreground">{cards.length} مختارين</span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {cards.map((card, index) => {
          const done = executionIndex !== undefined && index < executionIndex;
          const current = executionIndex === index;
          return (
            <div
              key={card.id}
              className={`relative shrink-0 overflow-hidden rounded-xl border-2 ${
                large ? "w-28" : "w-20"
              } ${current ? "border-coral" : "border-border"} ${done ? "opacity-50" : ""}`}
            >
              <img src={card.imageUrl} alt={`كارت ${card.id}`} className="aspect-[3/4] w-full object-cover" />
              {done ? (
                <span className="absolute inset-0 grid place-items-center bg-background/60 text-xs font-black">تم</span>
              ) : null}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function RatingButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-xl border-2 border-border bg-surface px-3 py-3 text-sm font-bold transition hover:border-coral"
    >
      {label}
    </button>
  );
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function ratingLabel(rating: PositionRating | null): string {
  if (rating === "love") return "عجبتنا جدًا";
  if (rating === "good") return "حلوة";
  if (rating === "okay") return "عادية";
  if (rating === "skip") return "مش بتاعتنا";
  return "—";
}

function DirectorPositionCards({ returnTo }: { returnTo: "/night/play" }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { state } = useStore();
  const [deck, setDeck] = useState<PositionDeckState | null>(null);
  const [round, setRound] = useState<PositionRoundState | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [busy, setBusy] = useState(false);

  const hasCards = activePositionIds().length > 0;

  useEffect(() => {
    setDeck(loadPositionDeckState());
    setRound(loadPositionRoundState());
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (!hydrated || !deck) return;
    savePositionDeckState(deck);
  }, [hydrated, deck]);
  useEffect(() => {
    if (!hydrated) return;
    savePositionRoundState(round);
  }, [hydrated, round]);

  const backToDirector = useCallback(() => {
    if (state.session) {
      reportDirectorRoundResult(state.session.id, { gameType: "position_cards", completed: true });
    }
    navigate({ to: returnTo });
  }, [state.session, navigate, returnTo]);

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

  if (!hydrated) return <Screen />;
  const card = round ? selectedCard(round) : null;

  return (
    <>
      <Screen>
        <GameHeader title={t("position_title")} exitLabel={t("know_me_exit")} onExit={() => setConfirmExit(true)} />
        <div className="space-y-5">
          {!hasCards ? (
            <PositionEmptyState />
          ) : !round ? (
            <div className="flex min-h-[60vh] items-center justify-center">
              <AhButton onClick={beginRound}>{t("position_start")}</AhButton>
            </div>
          ) : round.status === "choosing" ? (
            <PositionHandGrid count={round.candidateIds.length} disabled={busy} onSelect={pick} />
          ) : (
            <div className="space-y-4">
              {imageError && card ? (
                <PositionImageError onRetry={redraw} />
              ) : card ? (
                <PositionRevealCard card={card} onError={() => setImageError(true)} />
              ) : null}
              {round.status === "revealed" ? (
                <div className="grid gap-2">
                  <AhButton block onClick={() => setRound(acceptCurrent(round))}>{t("position_accept")}</AhButton>
                  {!round.redrawUsed ? (
                    <AhButton variant="outline" block onClick={redraw}>{t("position_redraw")}</AhButton>
                  ) : null}
                </div>
              ) : null}
              {round.status === "accepted" ? <AhButton block onClick={backToDirector}>{t("director_back_to_director")}</AhButton> : null}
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
