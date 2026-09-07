import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Heart, Pause, Play, Repeat2, RotateCcw, Timer } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AhButton, ConfirmDialog, Panel, Screen, ScreenHeader } from "@/components/afterhours/base";
import { GameHeader } from "@/components/afterhours/nav";
import {
  POSITION_HAND_LAYOUTS,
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
  appendPositionHistoryEntry,
  historyEntryFromExecution,
} from "@/lib/game/positionHistory";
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
  setPositionNightLayout,
  startPositionNightExecution,
  startPositionNightTimer,
  type PositionHandLayout,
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
    returnTo: (
      search["returnTo"] === "/night/play"
        ? "/night/play"
        : search["returnTo"] === "/"
          ? "/"
          : "/night"
    ) as "/" | "/night" | "/night/play",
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

function PositionNightCards({ returnTo }: { returnTo: "/" | "/night" }) {
  const navigate = useNavigate();
  const { state } = useStore();
  const [deck, setDeck] = useState<PositionDeckState | null>(null);
  const [night, setNight] = useState<PositionNightState | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [setupLayout, setSetupLayout] = useState<PositionHandLayout>("fan");
  const [ratingDraft, setRatingDraft] = useState<PositionRating | null>(null);
  const [favoriteDraft, setFavoriteDraft] = useState(false);
  const [repeatDraft, setRepeatDraft] = useState(false);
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

  useEffect(() => {
    setRatingDraft(null);
    setFavoriteDraft(false);
    setRepeatDraft(false);
  }, [night?.executionIndex]);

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
      const created = createPositionNight(count, "player1", setupLayout);
      dealNext(created, deck);
    },
    [deck, dealNext, setupLayout],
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

  const finishCurrent = useCallback(() => {
    if (!night || !ratingDraft || busy) return;
    setBusy(true);
    const completedNight = finishCurrentPosition(night, ratingDraft, {
      favorite: favoriteDraft,
      repeat: repeatDraft,
    });
    const execution = completedNight.executions.at(-1);
    if (execution && completedNight.executions.length > night.executions.length) {
      const playerNames: [string, string] | null = state.players
        ? [state.players.player1.name, state.players.player2.name]
        : null;
      appendPositionHistoryEntry(
        historyEntryFromExecution(execution, {
          nightId: night.id,
          sessionId: night.sessionId ?? state.session?.id ?? null,
          coupleId: state.couple?.id ?? state.session?.couple_id ?? null,
          playerNames,
          source: "position_night",
        }),
      );
    }
    setNight(completedNight);
    setImageError(false);
    setBusy(false);
  }, [night, ratingDraft, favoriteDraft, repeatDraft, busy, state]);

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
                subtitle="اختاروا شكل السحب والعدد الأول. كل واحد هيسحب بالتبادل، وبعدها تنفّذوا الكروت واحدة واحدة."
              />

              <LayoutPicker value={setupLayout} onChange={setSetupLayout} />

              <div className="grid grid-cols-2 gap-3">
                {[3, 5, 7, 10].map((count) => (
                  <AhButton
                    key={count}
                    variant="outline"
                    size="lg"
                    onClick={() => startNight(count)}
                  >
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

              <LayoutPicker
                value={night.layout}
                compact
                onChange={(layout) => setNight(setPositionNightLayout(night, layout))}
              />

              {night.currentCandidateIds.length > 0 ? (
                <PositionHandGrid
                  key={`${night.layout}-${night.currentCandidateIds.join("-")}`}
                  count={night.currentCandidateIds.length}
                  disabled={busy}
                  onSelect={pick}
                  layout={night.layout}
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
                <p className="mt-1 text-lg font-black">نفّذوا الكارت وسجّلوا إحساسكم بعده</p>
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
                  <AhButton block onClick={() => setNight(startPositionNightTimer(night))}>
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
                    <RatingButton
                      label="عجبتنا جدًا"
                      selected={ratingDraft === "love"}
                      onClick={() => setRatingDraft("love")}
                    />
                    <RatingButton
                      label="حلوة"
                      selected={ratingDraft === "good"}
                      onClick={() => setRatingDraft("good")}
                    />
                    <RatingButton
                      label="عادية"
                      selected={ratingDraft === "okay"}
                      onClick={() => setRatingDraft("okay")}
                    />
                    <RatingButton
                      label="مش بتاعتنا"
                      selected={ratingDraft === "skip"}
                      onClick={() => setRatingDraft("skip")}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <FeedbackToggle
                    active={favoriteDraft}
                    label="من المفضلة"
                    icon={<Heart className="size-4" />}
                    onClick={() => setFavoriteDraft((value) => !value)}
                  />
                  <FeedbackToggle
                    active={repeatDraft}
                    label="نكررها"
                    icon={<Repeat2 className="size-4" />}
                    onClick={() => setRepeatDraft((value) => !value)}
                  />
                </div>

                <AhButton block size="lg" disabled={!ratingDraft || busy} onClick={finishCurrent}>
                  {night.executionIndex + 1 === night.selectedIds.length
                    ? "احفظ وخلّص الليلة"
                    : "احفظ وهات اللي بعده"}
                </AhButton>
              </Panel>

              <SelectedTray cards={selectedCards} executionIndex={night.executionIndex} />
            </div>
          ) : night.status === "completed" ? (
            <PositionNightSummary
              night={night}
              onNewNight={() => {
                clearPositionNightState();
                setNight(null);
              }}
              onExit={() => navigate({ to: returnTo })}
            />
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

function LayoutPicker({
  value,
  onChange,
  compact = false,
}: {
  value: PositionHandLayout;
  onChange: (layout: PositionHandLayout) => void;
  compact?: boolean;
}) {
  return (
    <Panel className={compact ? "space-y-2 p-3" : "space-y-3"}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold">شكل الكروت</p>
        <span className="text-xs text-muted-foreground">غيّروه في أي وقت</span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {POSITION_HAND_LAYOUTS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange(item.value)}
            className={`rounded-xl border-2 px-2 py-2 text-xs font-bold transition ${
              value === item.value
                ? "border-coral bg-coral/10 text-coral-strong"
                : "border-border bg-surface text-muted-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </Panel>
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
  const completed = executionIndex === undefined ? 0 : Math.min(executionIndex, cards.length);
  return (
    <Panel className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold">كروت الليلة</p>
        <span className="text-xs text-muted-foreground">
          {executionIndex === undefined ? `${cards.length} مختارين` : `${completed}/${cards.length} خلصوا`}
        </span>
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
              } ${current ? "border-coral shadow-accent" : "border-border"} ${done ? "opacity-50" : ""}`}
            >
              <img src={card.imageUrl} alt={`كارت ${card.id}`} className="aspect-[3/4] w-full object-cover" />
              {done ? (
                <span className="absolute inset-0 grid place-items-center bg-background/60 text-xs font-black">
                  تم
                </span>
              ) : current ? (
                <span className="absolute inset-x-1 bottom-1 rounded-full bg-coral px-2 py-1 text-[9px] font-black text-primary-foreground">
                  دلوقتي
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function RatingButton({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border-2 px-3 py-3 text-sm font-bold transition ${
        selected
          ? "border-coral bg-coral/10 text-coral-strong"
          : "border-border bg-surface hover:border-coral"
      }`}
    >
      {label}
    </button>
  );
}

function FeedbackToggle({
  active,
  label,
  icon,
  onClick,
}: {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-3 text-sm font-bold transition ${
        active
          ? "border-coral bg-coral/10 text-coral-strong"
          : "border-border bg-surface text-muted-foreground"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function PositionNightSummary({
  night,
  onNewNight,
  onExit,
}: {
  night: PositionNightState;
  onNewNight: () => void;
  onExit: () => void;
}) {
  const totalDuration = night.executions.reduce((sum, item) => sum + item.durationMs, 0);
  const favorites = night.executions.filter((item) => item.favorite).length;
  const repeats = night.executions.filter((item) => item.repeat).length;

  return (
    <div className="space-y-5 py-6 text-center">
      <ScreenHeader
        title="خلصتوا كروت الليلة"
        subtitle={`نفّذتوا ${night.executions.length} كارت. التقييمات والمفضلة والمدة محفوظين على الجهاز.`}
      />

      <div className="grid grid-cols-3 gap-2">
        <SummaryStat label="الوقت" value={formatDuration(totalDuration)} />
        <SummaryStat label="مفضلة" value={String(favorites)} />
        <SummaryStat label="نكررها" value={String(repeats)} />
      </div>

      <div className="space-y-2 text-start">
        {night.executions.map((item, index) => (
          <Panel key={`${item.positionId}-${item.completedAt}`} className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="font-bold">
                {index + 1}. كارت #{item.positionId}
              </span>
              <span className="text-sm tabular-nums text-muted-foreground">
                {formatDuration(item.durationMs)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-muted px-2 py-1">{ratingLabel(item.rating)}</span>
              {item.favorite ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-coral/10 px-2 py-1 text-coral-strong">
                  <Heart className="size-3" /> مفضلة
                </span>
              ) : null}
              {item.repeat ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-coral/10 px-2 py-1 text-coral-strong">
                  <Repeat2 className="size-3" /> نكررها
                </span>
              ) : null}
            </div>
          </Panel>
        ))}
      </div>

      <AhButton block onClick={onNewNight}>
        <RotateCcw className="size-4" />
        ليلة جديدة
      </AhButton>
      <AhButton variant="outline" block onClick={onExit}>
        ارجع للألعاب
      </AhButton>
    </div>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <Panel className="space-y-1 p-3 text-center">
      <p className="text-lg font-black tabular-nums">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </Panel>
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

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">جاري التحميل…</p>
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
                  <AhButton block onClick={() => setRound(acceptCurrent(round))}>
                    {t("position_accept")}
                  </AhButton>
                  {!round.redrawUsed ? (
                    <AhButton variant="outline" block onClick={redraw}>
                      {t("position_redraw")}
                    </AhButton>
                  ) : null}
                </div>
              ) : null}
              {round.status === "accepted" ? (
                <AhButton block onClick={backToDirector}>
                  {t("director_back_to_director")}
                </AhButton>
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
