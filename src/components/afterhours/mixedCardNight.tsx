import { localPlayStorage } from "@/lib/game/localPlayStorage";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Crown,
  Heart,
  Images,
  Pause,
  Play,
  Repeat2,
  RotateCcw,
  Sparkles,
  Timer,
  X,
} from "lucide-react";
import { AhButton, Panel, ScreenHeader } from "./base";
import {
  PositionHandGrid,
  PositionImageError,
  PositionRevealCard,
} from "./positions";
import {
  activePositionIds,
  consumeCandidate,
  loadPositionDeckState,
  peekCandidateHand,
  savePositionDeckState,
  toPositionCard,
  type PositionDeckState,
} from "@/lib/game/positionDeck";
import {
  createCommandNightState,
  dealCommandCandidates,
  loadCommandDeckState,
  loadCommandNightState,
  saveCommandDeckState,
  saveCommandNightState,
  selectCommandCard,
  type CommandCard,
  type CommandDeckState,
  type CommandNightState,
} from "@/lib/game/commandDeck";
import {
  clearMixedCardNight,
  createMixedCardNight,
  currentMixedSelection,
  elapsedMixedTimerMs,
  finishMixedCommand,
  finishMixedPosition,
  forceMixedCardNightReady,
  loadMixedCardNight,
  pauseMixedTimer,
  saveMixedCardNight,
  selectMixedCommand,
  selectMixedPosition,
  setMixedCommandCandidates,
  setMixedPositionCandidates,
  startMixedCardNightExecution,
  startMixedTimer,
  type MixedCardExecution,
  type MixedCardNightState,
} from "@/lib/game/mixedCardNight";
import { appendPositionHistoryEntry } from "@/lib/game/positionHistory";
import { appendCommandHistoryEntry } from "@/lib/game/commandHistory";
import type { PositionRating } from "@/lib/game/positionNight";
import type { AppState } from "@/lib/game/types";
import { cn } from "@/lib/utils";

const POSITION_SHARED_OFFER_PREFIX = "after-hours:position-reward-offers:v1:";

function loadSharedPositionOffers(sessionId: string): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localPlayStorage.getItem(
      `${POSITION_SHARED_OFFER_PREFIX}${sessionId}`,
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { offeredIds?: unknown };
    return Array.isArray(parsed.offeredIds)
      ? parsed.offeredIds.filter((id): id is number => typeof id === "number")
      : [];
  } catch {
    return [];
  }
}

function saveSharedPositionOffers(sessionId: string, ids: number[]) {
  if (typeof window === "undefined") return;
  try {
    localPlayStorage.setItem(
      `${POSITION_SHARED_OFFER_PREFIX}${sessionId}`,
      JSON.stringify({
        version: 1,
        sessionId,
        offeredIds: Array.from(new Set(ids)),
      }),
    );
  } catch {
    /* mixed state still protects this screen from repeats */
  }
}

export function MixedCardNight({
  appState,
  onExit,
}: {
  appState: AppState;
  onExit: () => void;
}) {
  const session = appState.session;
  const sessionId = session?.id;
  const players = appState.players;
  const [positionDeck, setPositionDeck] = useState<PositionDeckState | null>(
    null,
  );
  const [commandDeck, setCommandDeck] = useState<CommandDeckState | null>(null);
  const [commandNight, setCommandNight] = useState<CommandNightState | null>(
    null,
  );
  const [night, setNight] = useState<MixedCardNightState | null>(null);
  const [commandCandidates, setCommandCandidates] = useState<CommandCard[]>([]);
  const [imageError, setImageError] = useState(false);
  const [rating, setRating] = useState<PositionRating | null>(null);
  const [favorite, setFavorite] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [, forceTick] = useState(0);

  useEffect(() => {
    if (!sessionId) return;
    setPositionDeck(loadPositionDeckState());
    setCommandDeck(loadCommandDeckState());
    setCommandNight(
      loadCommandNightState(sessionId) ?? createCommandNightState(sessionId),
    );
    setNight(loadMixedCardNight(sessionId));
  }, [sessionId]);

  useEffect(() => {
    if (positionDeck) savePositionDeckState(positionDeck);
  }, [positionDeck]);
  useEffect(() => {
    if (commandDeck) saveCommandDeckState(commandDeck);
  }, [commandDeck]);
  useEffect(() => {
    if (commandNight) saveCommandNightState(commandNight);
  }, [commandNight]);
  useEffect(() => {
    saveMixedCardNight(night);
  }, [night]);

  useEffect(() => {
    if (!night?.timer.runningSince) return;
    const id = window.setInterval(() => forceTick((value) => value + 1), 250);
    return () => window.clearInterval(id);
  }, [night?.timer.runningSince]);

  useEffect(() => {
    setRating(null);
    setFavorite(false);
    setRepeat(false);
    setImageError(false);
  }, [night?.executionIndex]);

  const dealPosition = useCallback(
    (baseNight: MixedCardNightState, baseDeck: PositionDeckState) => {
      if (!session) return;
      const advanced = peekCandidateHand(baseDeck, 6).state;
      const alreadyOffered = new Set([
        ...baseNight.positionOfferedIds,
        ...loadSharedPositionOffers(session.id),
      ]);
      const ids = advanced.remainingIds
        .filter((id) => !alreadyOffered.has(id))
        .slice(0, 6);
      const nextNight = setMixedPositionCandidates(baseNight, ids);
      saveSharedPositionOffers(session.id, [
        ...loadSharedPositionOffers(session.id),
        ...nextNight.positionOfferedIds,
      ]);
      setPositionDeck(advanced);
      setNight(nextNight);
    },
    [session],
  );

  const dealCommand = useCallback(
    (
      baseNight: MixedCardNightState,
      baseDeck: CommandDeckState,
      baseSharedNight: CommandNightState,
    ) => {
      const result = dealCommandCandidates(
        baseDeck,
        baseSharedNight,
        baseNight.turn,
        "all",
        6,
      );
      setCommandDeck(result.deck);
      setCommandNight(result.night);
      setCommandCandidates(result.cards);
      setNight(
        setMixedCommandCandidates(
          baseNight,
          result.cards.map((card) => card.id),
        ),
      );
    },
    [],
  );

  useEffect(() => {
    if (
      !night ||
      night.status !== "choosing" ||
      !positionDeck ||
      !commandDeck ||
      !commandNight
    )
      return;
    if (
      night.candidateKind === "position" &&
      night.currentPositionCandidateIds.length === 0
    ) {
      dealPosition(night, positionDeck);
    }
    if (
      night.candidateKind === "command" &&
      night.currentCommandCandidateIds.length === 0
    ) {
      dealCommand(night, commandDeck, commandNight);
    }
    // The candidate kind/current hand are the domain trigger; hydrated deck refs are intentionally omitted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    night?.candidateKind,
    night?.currentPositionCandidateIds.length,
    night?.currentCommandCandidateIds.length,
  ]);

  const commandById = useMemo(
    () => new Map((commandDeck?.cards ?? []).map((card) => [card.id, card])),
    [commandDeck?.cards],
  );

  if (!session || !players || !positionDeck || !commandDeck || !commandNight) {
    return (
      <Panel className="text-center text-sm text-muted-foreground">
        جاري تجهيز ليلة الكروت…
      </Panel>
    );
  }

  if (!night) {
    const activeCommands = commandDeck.cards.filter(
      (card) => card.active,
    ).length;
    return (
      <div className="space-y-5 py-6 text-center">
        <ScreenHeader
          title="ليلة مكس"
          subtitle="هنبدّل بين كارت وضعية وكارت حكم. كل واحد يختار بالتبادل، وبعدها تنفّذوا اللي اخترتوه بالترتيب."
        />
        <div className="grid grid-cols-2 gap-3">
          {[3, 5, 7, 10].map((count) => (
            <AhButton
              key={count}
              variant="outline"
              size="lg"
              disabled={
                activePositionIds().length === 0 || activeCommands === 0
              }
              onClick={() => {
                clearMixedCardNight();
                setNight(createMixedCardNight(session.id, count));
              }}
            >
              {count} كروت
            </AhButton>
          ))}
        </div>
        <Panel className="space-y-2 text-sm leading-6 text-muted-foreground">
          <p>
            أي كارت يظهر في مجموعة اختيار مش هيظهر تاني في نفس الليلة حتى لو ما
            اخترتوش.
          </p>
          <p>
            الكارت اللي تختاروه بيتشال من دورة الدِك لحد ما باقي الكروت ياخدوا
            دورهم.
          </p>
        </Panel>
        {activePositionIds().length === 0 || activeCommands === 0 ? (
          <Panel className="text-sm text-destructive">
            المكس محتاج كروت وضعيات وأحكام مفعّلة مع بعض.
          </Panel>
        ) : null}
      </div>
    );
  }

  const activeSelection = currentMixedSelection(night);
  const activePosition =
    activeSelection?.kind === "position" &&
    activeSelection.positionId !== undefined
      ? toPositionCard(activeSelection.positionId)
      : null;
  const activeCommand =
    activeSelection?.kind === "command" && activeSelection.commandId
      ? (commandById.get(activeSelection.commandId) ?? null)
      : null;
  const elapsed = elapsedMixedTimerMs(night);

  const pickPosition = (index: number) => {
    const id = night.currentPositionCandidateIds[index];
    if (id === undefined) return;
    const consumed = consumeCandidate(positionDeck, id);
    setPositionDeck(consumed.state);
    setNight(selectMixedPosition(night, id));
  };

  const pickCommand = (id: string) => {
    const result = selectCommandCard(commandDeck, commandNight, id);
    if (!result.card) return;
    setCommandDeck(result.deck);
    setCommandNight(result.night);
    setCommandCandidates([]);
    setNight(selectMixedCommand(night, id));
  };

  const completePosition = () => {
    if (!activePosition || !rating) return;
    const next = finishMixedPosition(night, { rating, favorite, repeat });
    const execution = next.executions.at(-1);
    if (
      execution?.kind === "position" &&
      next.executions.length > night.executions.length
    ) {
      appendPositionHistoryEntry({
        id: `${night.id}:${execution.key}`,
        positionId: execution.positionId,
        sessionId: session.id,
        coupleId: appState.couple?.id ?? session.couple_id ?? null,
        playerNames: [players.player1.name, players.player2.name],
        source: "position_night",
        durationMs: execution.durationMs,
        rating: execution.rating,
        favorite: execution.favorite,
        repeat: execution.repeat,
        completedAt: execution.completedAt,
      });
    }
    setNight(next);
  };

  const completeCommand = (outcome: "done" | "skip") => {
    if (!activeCommand) return;
    const next = finishMixedCommand(night, { outcome, favorite, repeat });
    const execution = next.executions.at(-1);
    if (
      execution?.kind === "command" &&
      next.executions.length > night.executions.length
    ) {
      appendCommandHistoryEntry({
        id: `${night.id}:${execution.key}`,
        commandId: activeCommand.id,
        text: activeCommand.text,
        createdBy: activeCommand.createdBy,
        intensity: activeCommand.intensity,
        sessionId: session.id,
        coupleId: appState.couple?.id ?? session.couple_id ?? null,
        playerNames: [players.player1.name, players.player2.name],
        outcome: execution.outcome,
        favorite: execution.favorite,
        repeat: execution.repeat,
        completedAt: execution.completedAt,
      });
    }
    setNight(next);
  };

  if (night.status === "choosing") {
    const noCandidates =
      (night.candidateKind === "position" &&
        night.currentPositionCandidateIds.length === 0) ||
      (night.candidateKind === "command" &&
        night.currentCommandCandidateIds.length === 0);
    return (
      <div className="space-y-4">
        <ScreenHeader
          eyebrow={night.candidateKind === "position" ? "وضعية" : "حكم"}
          title={`دور ${night.turn === "player1" ? players.player1.name : players.player2.name}`}
          subtitle={`اخترتوا ${night.selections.length} من ${night.targetCount}`}
        />

        {night.candidateKind === "position" &&
        night.currentPositionCandidateIds.length > 0 ? (
          <PositionHandGrid
            key={night.currentPositionCandidateIds.join("-")}
            count={night.currentPositionCandidateIds.length}
            onSelect={pickPosition}
            layout="fan"
          />
        ) : null}

        {night.candidateKind === "command" && commandCandidates.length > 0 ? (
          <div
            className="grid grid-cols-2 gap-3"
            role="group"
            aria-label="كروت أحكام مقلوبة"
          >
            {commandCandidates.map((card, index) => (
              <button
                key={card.id}
                type="button"
                onClick={() => pickCommand(card.id)}
                className="relative aspect-[4/5] overflow-hidden rounded-2xl border-[3px] border-plum bg-plum p-3 text-primary-foreground shadow-elegant press"
                aria-label={`كارت حكم ${index + 1}`}
              >
                <span className="absolute inset-2 rounded-xl border border-coral/50" />
                <span className="absolute inset-0 grid place-items-center">
                  <Crown className="size-9 text-coral" />
                </span>
                <span className="absolute inset-x-3 bottom-3 text-center text-[10px] font-bold text-primary-foreground/70">
                  اختارني
                </span>
              </button>
            ))}
          </div>
        ) : null}

        {noCandidates ? (
          <Panel className="space-y-3 text-center">
            <p className="font-bold">
              مفيش كروت جديدة من النوع ده من غير تكرار.
            </p>
            {night.selections.length > 0 ? (
              <AhButton
                block
                onClick={() => setNight(forceMixedCardNightReady(night))}
              >
                ابدأوا باللي اخترتوه
              </AhButton>
            ) : null}
          </Panel>
        ) : null}

        <MixedTray night={night} commandById={commandById} />
      </div>
    );
  }

  if (night.status === "ready") {
    return (
      <div className="space-y-5 py-6 text-center">
        <ScreenHeader
          title="المكس جاهز"
          subtitle={`${night.selections.length} كارت مترتبين. هننفذهم واحد واحد بنفس ترتيب الاختيار.`}
        />
        <MixedTray night={night} commandById={commandById} large />
        <AhButton
          block
          size="lg"
          onClick={() => setNight(startMixedCardNightExecution(night))}
        >
          يلا نبدأ
        </AhButton>
      </div>
    );
  }

  if (night.status === "executing" && activeSelection) {
    return (
      <div className="space-y-4">
        <Panel className="text-center">
          <p className="text-xs text-muted-foreground">
            {night.executionIndex + 1} من {night.selections.length}
          </p>
          <p className="mt-1 text-lg font-black">
            {activeSelection.kind === "position" ? "كارت وضعية" : "كارت حكم"}
          </p>
        </Panel>

        {activePosition ? (
          <>
            {imageError ? (
              <PositionImageError onRetry={() => setImageError(false)} />
            ) : (
              <PositionRevealCard
                card={activePosition}
                onError={() => setImageError(true)}
              />
            )}
            <Panel className="space-y-4 text-center">
              <div className="flex items-center justify-center gap-2">
                <Timer className="size-5 text-coral" />
                <span className="text-3xl font-black tabular-nums">
                  {formatDuration(elapsed)}
                </span>
              </div>
              {night.timer.runningSince ? (
                <AhButton
                  variant="outline"
                  block
                  onClick={() => setNight(pauseMixedTimer(night))}
                >
                  <Pause className="size-4" /> وقف مؤقت
                </AhButton>
              ) : (
                <AhButton
                  block
                  onClick={() => setNight(startMixedTimer(night))}
                >
                  <Play className="size-4" />{" "}
                  {night.timer.accumulatedMs > 0
                    ? "كمّل المؤقت"
                    : "ابدأ المؤقت"}
                </AhButton>
              )}
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["love", "عجبتنا جدًا"],
                    ["good", "حلوة"],
                    ["okay", "عادية"],
                    ["skip", "مش بتاعتنا"],
                  ] as [PositionRating, string][]
                ).map(([value, label]) => (
                  <ChoiceButton
                    key={value}
                    active={rating === value}
                    onClick={() => setRating(value)}
                  >
                    {label}
                  </ChoiceButton>
                ))}
              </div>
              <FeedbackRow
                favorite={favorite}
                repeat={repeat}
                setFavorite={setFavorite}
                setRepeat={setRepeat}
              />
              <AhButton block disabled={!rating} onClick={completePosition}>
                احفظ وهات اللي بعده
              </AhButton>
            </Panel>
          </>
        ) : activeCommand ? (
          <>
            <Panel className="animate-flip-in space-y-4 rounded-3xl border-2 border-coral/45 text-center">
              <Crown className="mx-auto size-8 text-coral-strong" />
              <p className="text-xs font-bold text-muted-foreground">
                من{" "}
                {activeCommand.createdBy === "player1"
                  ? players.player1.name
                  : players.player2.name}
              </p>
              <p className="text-xl font-black leading-9">
                {activeCommand.text}
              </p>
            </Panel>
            <Panel className="space-y-4">
              <FeedbackRow
                favorite={favorite}
                repeat={repeat}
                setFavorite={setFavorite}
                setRepeat={setRepeat}
              />
              <div className="grid grid-cols-2 gap-2">
                <AhButton block onClick={() => completeCommand("done")}>
                  <Check className="size-4" /> تم
                </AhButton>
                <AhButton
                  variant="outline"
                  block
                  onClick={() => completeCommand("skip")}
                >
                  <X className="size-4" /> تخطي
                </AhButton>
              </div>
            </Panel>
          </>
        ) : (
          <Panel className="text-center text-sm text-muted-foreground">
            الكارت ده مش متاح دلوقتي. تقدروا تكملوا للي بعده بعد تحديث الدِك.
          </Panel>
        )}

        <MixedTray night={night} commandById={commandById} />
      </div>
    );
  }

  return (
    <MixedSummary
      executions={night.executions}
      commandById={commandById}
      onNewNight={() => {
        clearMixedCardNight();
        setNight(null);
      }}
      onExit={onExit}
    />
  );
}

function FeedbackRow({
  favorite,
  repeat,
  setFavorite,
  setRepeat,
}: {
  favorite: boolean;
  repeat: boolean;
  setFavorite: (value: boolean) => void;
  setRepeat: (value: boolean) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <ChoiceButton active={favorite} onClick={() => setFavorite(!favorite)}>
        <Heart className="size-4" /> مفضلة
      </ChoiceButton>
      <ChoiceButton active={repeat} onClick={() => setRepeat(!repeat)}>
        <Repeat2 className="size-4" /> نكررها
      </ChoiceButton>
    </div>
  );
}

function ChoiceButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 px-3 text-sm font-bold transition",
        active
          ? "border-coral bg-coral/10 text-coral-strong"
          : "border-border bg-surface text-muted-foreground",
      )}
    >
      {children}
    </button>
  );
}

function MixedTray({
  night,
  commandById,
  large = false,
}: {
  night: MixedCardNightState;
  commandById: Map<string, CommandCard>;
  large?: boolean;
}) {
  if (night.selections.length === 0) return null;
  return (
    <Panel className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold">كروت الليلة</p>
        <span className="text-xs text-muted-foreground">
          {night.status === "executing" || night.status === "completed"
            ? `${Math.min(night.executionIndex, night.selections.length)}/${night.selections.length} خلصوا`
            : `${night.selections.length} مختارين`}
        </span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {night.selections.map((selection, index) => {
          const done = index < night.executionIndex;
          const current =
            night.status === "executing" && index === night.executionIndex;
          if (
            selection.kind === "position" &&
            selection.positionId !== undefined
          ) {
            const card = toPositionCard(selection.positionId);
            return (
              <div
                key={selection.key}
                className={cn(
                  "relative shrink-0 overflow-hidden rounded-xl border-2",
                  large ? "w-28" : "w-20",
                  current ? "border-coral shadow-accent" : "border-border",
                  done && "opacity-50",
                )}
              >
                <img
                  src={card.imageUrl}
                  alt={`كارت ${card.id}`}
                  className="aspect-[3/4] w-full object-cover"
                />
                <TrayStatus done={done} current={current} />
              </div>
            );
          }
          const command = selection.commandId
            ? commandById.get(selection.commandId)
            : null;
          return (
            <div
              key={selection.key}
              className={cn(
                "relative flex aspect-[3/4] shrink-0 items-center justify-center rounded-xl border-2 bg-plum p-2 text-center text-primary-foreground",
                large ? "w-28" : "w-20",
                current ? "border-coral shadow-accent" : "border-plum/60",
                done && "opacity-50",
              )}
            >
              <Crown className="size-5 text-coral" />
              {large && command ? (
                <span className="absolute inset-x-2 bottom-2 line-clamp-2 text-[9px]">
                  {command.text}
                </span>
              ) : null}
              <TrayStatus done={done} current={current} />
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function TrayStatus({ done, current }: { done: boolean; current: boolean }) {
  if (!done && !current) return null;
  return (
    <span
      className={cn(
        "absolute inset-x-1 bottom-1 rounded-full px-2 py-1 text-center text-[9px] font-black",
        done
          ? "bg-background/75 text-foreground"
          : "bg-coral text-primary-foreground",
      )}
    >
      {done ? "تم" : "دلوقتي"}
    </span>
  );
}

function MixedSummary({
  executions,
  commandById,
  onNewNight,
  onExit,
}: {
  executions: MixedCardExecution[];
  commandById: Map<string, CommandCard>;
  onNewNight: () => void;
  onExit: () => void;
}) {
  const positions = executions.filter((item) => item.kind === "position");
  const commands = executions.filter((item) => item.kind === "command");
  const favorites = executions.filter((item) => item.favorite).length;
  return (
    <div className="space-y-5 py-6 text-center">
      <ScreenHeader
        title="خلصت ليلة المكس"
        subtitle={`${executions.length} كارت اتنفذ أو اتراجع. كل التقييمات محفوظة في تاريخها.`}
      />
      <div className="grid grid-cols-3 gap-2">
        <MiniStat
          label="وضعيات"
          value={String(positions.length)}
          Icon={Images}
        />
        <MiniStat label="أحكام" value={String(commands.length)} Icon={Crown} />
        <MiniStat label="مفضلة" value={String(favorites)} Icon={Heart} />
      </div>
      <div className="space-y-2 text-start">
        {executions.map((execution, index) => (
          <Panel key={execution.key} className="flex items-start gap-3 p-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              {execution.kind === "position" ? (
                <Images className="size-4" />
              ) : (
                <Crown className="size-4" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">
                {index + 1}.{" "}
                {execution.kind === "position"
                  ? `وضعية #${execution.positionId}`
                  : (commandById.get(execution.commandId)?.text ?? "حكم")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {execution.kind === "position"
                  ? `${formatDuration(execution.durationMs)} · ${ratingLabel(execution.rating)}`
                  : execution.outcome === "done"
                    ? "تم التنفيذ"
                    : "تم التخطي"}
              </p>
            </div>
          </Panel>
        ))}
      </div>
      <AhButton block onClick={onNewNight}>
        <RotateCcw className="size-4" /> مكس جديد
      </AhButton>
      <AhButton variant="outline" block onClick={onExit}>
        ارجع للألعاب
      </AhButton>
    </div>
  );
}

function MiniStat({
  label,
  value,
  Icon,
}: {
  label: string;
  value: string;
  Icon: typeof Images;
}) {
  return (
    <Panel className="space-y-1 p-3 text-center">
      <Icon className="mx-auto size-4 text-coral" />
      <p className="text-lg font-black">{value}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </Panel>
  );
}

function formatDuration(ms: number) {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

function ratingLabel(rating: PositionRating) {
  if (rating === "love") return "عجبتنا جدًا";
  if (rating === "good") return "حلوة";
  if (rating === "okay") return "عادية";
  return "مش بتاعتنا";
}
