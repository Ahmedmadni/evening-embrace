import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Crown, Heart, Repeat2, RotateCcw, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AhButton, ConfirmDialog, Panel, Screen, ScreenHeader } from "@/components/afterhours/base";
import { GameHeader } from "@/components/afterhours/nav";
import {
  createCommandNightState,
  loadCommandDeckState,
  loadCommandNightState,
  saveCommandDeckState,
  saveCommandNightState,
  type CommandCard,
  type CommandDeckState,
  type CommandNightState,
  type CommandSourceFilter,
} from "@/lib/game/commandDeck";
import {
  appendCommandHistoryEntry,
  historyEntryFromCommandExecution,
} from "@/lib/game/commandHistory";
import {
  clearCommandSessionState,
  createCommandSession,
  currentCommandSessionId,
  dealCommandSessionCandidates,
  finishCurrentCommand,
  forceCommandSessionReady,
  loadCommandSessionState,
  saveCommandSessionState,
  selectCommandSessionCard,
  startCommandSessionExecution,
  type CommandOutcome,
  type CommandSessionState,
} from "@/lib/game/commandSession";
import { useStore } from "@/lib/game/store";
import type { PlayerSlot } from "@/lib/game/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/night/commands")({
  head: () => ({
    meta: [
      { title: "ليلة الأحكام — AFTER HOURS" },
      {
        name: "description",
        content: "اختاروا أحكامكم بالتبادل، وبعدها نفذوها واحدة واحدة من غير تكرار في نفس الليلة.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CommandNightRoute,
});

type CommandLayout = "fan" | "grid" | "row" | "stack";

const LAYOUTS: { value: CommandLayout; label: string }[] = [
  { value: "fan", label: "مروحة" },
  { value: "grid", label: "شبكة" },
  { value: "row", label: "صف" },
  { value: "stack", label: "رصة" },
];

const SOURCES: { value: CommandSourceFilter; label: string }[] = [
  { value: "all", label: "من الكل" },
  { value: "mine", label: "من أحكامي" },
  { value: "partner", label: "من أحكام الطرف التاني" },
];

function CommandNightRoute() {
  const navigate = useNavigate();
  const { state, hydrated } = useStore();
  const [deck, setDeck] = useState<CommandDeckState | null>(null);
  const [sharedNight, setSharedNight] = useState<CommandNightState | null>(null);
  const [commandSession, setCommandSession] = useState<CommandSessionState | null>(null);
  const [layout, setLayout] = useState<CommandLayout>("fan");
  const [busy, setBusy] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [favorite, setFavorite] = useState(false);
  const [repeat, setRepeat] = useState(false);

  const gameSession = state.session;
  const players = state.players;
  const couple = state.couple;

  useEffect(() => {
    if (!hydrated || !gameSession) return;
    setDeck(loadCommandDeckState());
    setSharedNight(loadCommandNightState(gameSession.id) ?? createCommandNightState(gameSession.id));
    setCommandSession(loadCommandSessionState(gameSession.id));
  }, [hydrated, gameSession]);

  useEffect(() => {
    if (deck) saveCommandDeckState(deck);
  }, [deck]);

  useEffect(() => {
    if (sharedNight) saveCommandNightState(sharedNight);
  }, [sharedNight]);

  useEffect(() => {
    saveCommandSessionState(commandSession);
  }, [commandSession]);

  useEffect(() => {
    setFavorite(false);
    setRepeat(false);
  }, [commandSession?.executionIndex]);

  const activeCards = useMemo(() => deck?.cards.filter((card) => card.active) ?? [], [deck?.cards]);
  const candidateCards = useMemo(() => {
    if (!deck || !commandSession) return [];
    const ids = new Set(commandSession.currentCandidateIds);
    return deck.cards.filter((card) => ids.has(card.id));
  }, [deck, commandSession]);
  const selectedCards = useMemo(() => {
    if (!deck || !commandSession) return [];
    const byId = new Map(deck.cards.map((card) => [card.id, card]));
    return commandSession.selectedIds
      .map((id) => byId.get(id))
      .filter((card): card is CommandCard => !!card);
  }, [deck, commandSession]);
  const currentId = commandSession ? currentCommandSessionId(commandSession) : null;
  const currentCard = currentId ? deck?.cards.find((card) => card.id === currentId) ?? null : null;

  const dealNext = useCallback(
    (
      baseSession: CommandSessionState,
      baseDeck: CommandDeckState,
      baseSharedNight: CommandNightState,
      source: CommandSourceFilter = baseSession.source,
    ) => {
      const result = dealCommandSessionCandidates(
        baseDeck,
        baseSharedNight,
        baseSession,
        source,
      );
      setDeck(result.deck);
      setSharedNight(result.sharedNight);
      setCommandSession(result.session);
    },
    [],
  );

  const startNight = useCallback(
    (count: number) => {
      if (!deck || !sharedNight || !gameSession) return;
      clearCommandSessionState();
      const created = createCommandSession(gameSession.id, count);
      dealNext(created, deck, sharedNight, "all");
    },
    [deck, sharedNight, gameSession, dealNext],
  );

  const changeSource = useCallback(
    (source: CommandSourceFilter) => {
      if (!deck || !sharedNight || !commandSession || busy) return;
      setBusy(true);
      dealNext(commandSession, deck, sharedNight, source);
      setBusy(false);
    },
    [deck, sharedNight, commandSession, busy, dealNext],
  );

  const pick = useCallback(
    (id: string) => {
      if (!deck || !sharedNight || !commandSession || busy) return;
      setBusy(true);
      const result = selectCommandSessionCard(deck, sharedNight, commandSession, id);
      setDeck(result.deck);
      setSharedNight(result.sharedNight);
      setCommandSession(result.session);
      if (result.card && result.session.status === "choosing") {
        window.setTimeout(
          () => dealNext(result.session, result.deck, result.sharedNight, result.session.source),
          220,
        );
      }
      setBusy(false);
    },
    [deck, sharedNight, commandSession, busy, dealNext],
  );

  const finish = useCallback(
    (outcome: CommandOutcome) => {
      if (!commandSession || !currentCard || !gameSession || busy) return;
      setBusy(true);
      const next = finishCurrentCommand(commandSession, { outcome, favorite, repeat });
      const execution = next.executions[next.executions.length - 1];
      if (execution && players) {
        appendCommandHistoryEntry(
          historyEntryFromCommandExecution(execution, currentCard, {
            nightId: next.id,
            sessionId: gameSession.id,
            coupleId: couple?.id ?? null,
            playerNames: [players.player1.name, players.player2.name],
          }),
        );
      }
      setCommandSession(next);
      setFavorite(false);
      setRepeat(false);
      setBusy(false);
    }, [commandSession, currentCard, gameSession, busy, favorite, repeat, players, couple?.id]);

  if (!hydrated || (gameSession && (!deck || !sharedNight))) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">جاري تجهيز ليلة الأحكام…</p>
      </Screen>
    );
  }

  if (!gameSession || !players) {
    return (
      <Screen>
        <GameHeader title="ليلة الأحكام" exitLabel="رجوع" onExit={() => navigate({ to: "/night" })} />
        <Panel className="space-y-3 text-center">
          <Crown className="mx-auto size-8 text-plum" />
          <p className="font-black">ابدأوا سهرة الأول</p>
          <p className="text-sm text-muted-foreground">ليلة الأحكام بتشتغل جوه جلسة لعب نشطة.</p>
          <AhButton block onClick={() => navigate({ to: "/night/setup" })}>ابدأ سهرة</AhButton>
        </Panel>
      </Screen>
    );
  }

  return (
    <>
      <Screen>
        <GameHeader title="ليلة الأحكام" exitLabel="خروج" onExit={() => setConfirmExit(true)} />

        <div className="space-y-5">
          {activeCards.length === 0 ? (
            <Panel className="space-y-4 text-center">
              <Crown className="mx-auto size-8 text-plum" />
              <div>
                <p className="font-black">لسه مفيش أحكام مفعّلة</p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  كل طرف يضيف أحكامه بنفسه من «بطاقاتنا». التطبيق مش بيضيف أحكام جاهزة من عنده.
                </p>
              </div>
              <AhButton block onClick={() => navigate({ to: "/deck" })}>افتح بطاقاتنا</AhButton>
            </Panel>
          ) : !commandSession ? (
            <div className="animate-rise space-y-5 py-7 text-center">
              <ScreenHeader
                title="هنختار كام حكم الليلة؟"
                subtitle="كل واحد يختار بالتبادل. الأحكام تفضل مقلوبة لحد ما يبدأ التنفيذ."
              />
              <div className="grid grid-cols-2 gap-3">
                {[3, 5, 7, 10].map((count) => (
                  <AhButton key={count} variant="outline" size="lg" onClick={() => startNight(count)}>
                    {count} أحكام
                  </AhButton>
                ))}
              </div>
              <Panel className="text-sm leading-6 text-muted-foreground">
                أي حكم يظهر في مجموعة اختيار مش هيظهر تاني في نفس السهرة حتى لو ما اتختارش. والحكم
                المختار يخرج من دورة السحب لحد ما باقي الأحكام تاخد دورها.
              </Panel>
            </div>
          ) : commandSession.status === "choosing" ? (
            <div className="space-y-4">
              <ScreenHeader
                title={`دور ${commandSession.turn === "player1" ? players.player1.name : players.player2.name}`}
                subtitle={`اخترتوا ${commandSession.selectedIds.length} من ${commandSession.targetCount}`}
              />

              <div className="space-y-2">
                <p className="text-xs font-bold text-muted-foreground">مصدر الأحكام في السحبة دي</p>
                <div className="grid grid-cols-3 gap-2">
                  {SOURCES.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      disabled={busy}
                      onClick={() => changeSource(item.value)}
                      className={cn(
                        "min-h-11 rounded-xl border px-2 text-[11px] font-bold press disabled:opacity-50",
                        commandSession.source === item.value
                          ? "border-coral bg-coral/10 text-coral-strong"
                          : "border-border bg-surface",
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
                {LAYOUTS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setLayout(item.value)}
                    className={cn(
                      "shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold",
                      layout === item.value
                        ? "border-plum bg-plum text-primary-foreground"
                        : "border-border bg-surface text-muted-foreground",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {candidateCards.length > 0 ? (
                <CommandCandidateHand
                  cards={candidateCards}
                  layout={layout}
                  disabled={busy}
                  onPick={pick}
                />
              ) : (
                <Panel className="space-y-3 text-center">
                  <p className="font-black">مفيش أحكام جديدة متاحة بالاختيار ده.</p>
                  <p className="text-sm leading-6 text-muted-foreground">
                    جرّب مصدر تاني. ولو اخترتوا أحكام بالفعل تقدروا تبدأوا بيها دلوقتي.
                  </p>
                  {commandSession.selectedIds.length > 0 ? (
                    <AhButton block onClick={() => setCommandSession(forceCommandSessionReady(commandSession))}>
                      ابدأ بالأحكام المختارة
                    </AhButton>
                  ) : null}
                </Panel>
              )}

              <CommandTray cards={selectedCards} />
            </div>
          ) : commandSession.status === "ready" ? (
            <div className="space-y-5 py-6 text-center">
              <ScreenHeader
                title="أحكام الليلة جاهزة"
                subtitle={`اخترتوا ${commandSession.selectedIds.length} حكم. دلوقتي هنكشفهم واحد واحد.`}
              />
              <CommandTray cards={selectedCards} large />
              <AhButton
                block
                size="lg"
                onClick={() => setCommandSession(startCommandSessionExecution(commandSession))}
              >
                يلا نبدأ الأحكام
              </AhButton>
            </div>
          ) : commandSession.status === "executing" && currentCard ? (
            <div className="space-y-4">
              <Panel className="text-center">
                <p className="text-sm text-muted-foreground">
                  الحكم {commandSession.executionIndex + 1} من {commandSession.selectedIds.length}
                </p>
                <p className="mt-1 font-black">اقروا الحكم مع بعض وبعدها سجّلوا النتيجة</p>
              </Panel>

              <CommandRevealCard
                card={currentCard}
                ownerName={
                  currentCard.createdBy === "player1" ? players.player1.name : players.player2.name
                }
              />

              <Panel className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <ToggleButton
                    active={favorite}
                    label="من المفضلة"
                    icon={<Heart className="size-4" />}
                    onClick={() => setFavorite((value) => !value)}
                  />
                  <ToggleButton
                    active={repeat}
                    label="نكررها"
                    icon={<Repeat2 className="size-4" />}
                    onClick={() => setRepeat((value) => !value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-border pt-4">
                  <AhButton block disabled={busy} onClick={() => finish("done")}>
                    تم التنفيذ
                  </AhButton>
                  <AhButton variant="outline" block disabled={busy} onClick={() => finish("skip")}>
                    <X className="size-4" />
                    عدّيناه
                  </AhButton>
                </div>
              </Panel>

              <CommandTray
                cards={selectedCards}
                executionIndex={commandSession.executionIndex}
              />
            </div>
          ) : commandSession.status === "completed" ? (
            <CommandSummary
              session={commandSession}
              cards={selectedCards}
              onNewNight={() => {
                clearCommandSessionState();
                setCommandSession(null);
              }}
              onBack={() => navigate({ to: "/night" })}
            />
          ) : null}
        </div>
      </Screen>

      <ConfirmDialog
        open={confirmExit}
        onOpenChange={setConfirmExit}
        title="تخرج من ليلة الأحكام؟"
        body="اختياراتكم محفوظة، وتقدروا ترجعوا تكملوا من نفس المكان."
        confirmLabel="خروج"
        destructive
        onConfirm={() => navigate({ to: "/night" })}
      />
    </>
  );
}

function CommandCandidateHand({
  cards,
  layout,
  disabled,
  onPick,
}: {
  cards: CommandCard[];
  layout: CommandLayout;
  disabled: boolean;
  onPick: (id: string) => void;
}) {
  if (layout === "grid") {
    return (
      <div className="grid grid-cols-2 gap-3">
        {cards.map((card, index) => (
          <CommandBack key={card.id} index={index} disabled={disabled} onClick={() => onPick(card.id)} />
        ))}
      </div>
    );
  }

  if (layout === "row") {
    return (
      <div className="flex gap-3 overflow-x-auto pb-3">
        {cards.map((card, index) => (
          <CommandBack
            key={card.id}
            index={index}
            disabled={disabled}
            onClick={() => onPick(card.id)}
            className="w-36 shrink-0"
          />
        ))}
      </div>
    );
  }

  if (layout === "stack") {
    return (
      <div className="relative mx-auto h-[290px] max-w-xs">
        {cards.map((card, index) => (
          <CommandBack
            key={card.id}
            index={index}
            disabled={disabled}
            onClick={() => onPick(card.id)}
            className="absolute left-1/2 top-4 w-44 -translate-x-1/2"
            style={{
              transform: `translateX(-50%) translateY(${index * 9}px) rotate(${(index - cards.length / 2) * 1.5}deg)`,
              zIndex: index + 1,
            }}
          />
        ))}
      </div>
    );
  }

  const mid = (cards.length - 1) / 2;
  return (
    <div className="relative mx-auto h-[310px] w-full max-w-md">
      {cards.map((card, index) => {
        const offset = index - mid;
        return (
          <CommandBack
            key={card.id}
            index={index}
            disabled={disabled}
            onClick={() => onPick(card.id)}
            className="absolute bottom-3 left-1/2 w-[42%]"
            style={{
              transform: `translateX(calc(-50% + ${offset * 48}px)) translateY(${Math.abs(offset) * 10}px) rotate(${offset * 7}deg)`,
              zIndex: 20 - Math.abs(offset),
            }}
          />
        );
      })}
    </div>
  );
}

function CommandBack({
  index,
  disabled,
  onClick,
  className,
  style,
}: {
  index: number;
  disabled: boolean;
  onClick: () => void;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={`كارت حكم ${index + 1}`}
      className={cn(
        "relative aspect-[4/5] overflow-hidden rounded-2xl border-[3px] border-plum bg-plum p-3 text-primary-foreground shadow-elegant press transition-transform enabled:hover:-translate-y-1 disabled:opacity-60",
        className,
      )}
      style={style}
    >
      <span className="absolute inset-2 rounded-xl border border-coral/50" />
      <span className="absolute inset-0 grid place-items-center">
        <span className="grid size-12 place-items-center rounded-full border border-coral/50 text-coral">
          <Sparkles className="size-5" />
        </span>
      </span>
      <span className="absolute inset-x-3 bottom-3 text-center text-[10px] font-bold text-primary-foreground/70">
        حكم {index + 1}
      </span>
    </button>
  );
}

function CommandRevealCard({ card, ownerName }: { card: CommandCard; ownerName: string }) {
  return (
    <Panel className="animate-flip-in space-y-5 rounded-3xl border-2 border-coral/45 p-6 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-coral/12 text-coral-strong">
        <Crown className="size-7" />
      </span>
      <div>
        <p className="text-xs font-bold text-muted-foreground">
          من أحكام {ownerName} · {intensityLabel(card.intensity)}
        </p>
        <p className="mt-4 whitespace-pre-wrap text-xl font-black leading-9">{card.text}</p>
      </div>
    </Panel>
  );
}

function CommandTray({
  cards,
  executionIndex,
  large = false,
}: {
  cards: CommandCard[];
  executionIndex?: number;
  large?: boolean;
}) {
  if (cards.length === 0) return null;
  return (
    <Panel className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-black">أحكام الليلة</p>
        <span className="text-xs text-muted-foreground">{cards.length} مختارين</span>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {cards.map((card, index) => {
          const done = executionIndex !== undefined && index < executionIndex;
          const current = executionIndex === index;
          return (
            <div
              key={card.id}
              className={cn(
                "relative grid aspect-[4/5] shrink-0 place-items-center overflow-hidden rounded-xl border-2 bg-plum text-primary-foreground",
                large ? "w-28" : "w-20",
                current ? "border-coral" : "border-plum",
                done && "opacity-50",
              )}
            >
              <Crown className={large ? "size-7 text-coral" : "size-5 text-coral"} />
              <span className="absolute bottom-1.5 text-[9px] font-bold">حكم {index + 1}</span>
              {done ? (
                <span className="absolute inset-0 grid place-items-center bg-background/65 text-xs font-black text-foreground">
                  تم
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function ToggleButton({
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
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 px-3 text-sm font-bold press",
        active
          ? "border-coral bg-coral/10 text-coral-strong"
          : "border-border bg-surface text-muted-foreground",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function CommandSummary({
  session,
  cards,
  onNewNight,
  onBack,
}: {
  session: CommandSessionState;
  cards: CommandCard[];
  onNewNight: () => void;
  onBack: () => void;
}) {
  const byId = new Map(cards.map((card) => [card.id, card]));
  const doneCount = session.executions.filter((item) => item.outcome === "done").length;
  const skipCount = session.executions.filter((item) => item.outcome === "skip").length;
  const favoriteCount = session.executions.filter((item) => item.favorite).length;
  const repeatCount = session.executions.filter((item) => item.repeat).length;

  return (
    <div className="space-y-5 py-5 text-center">
      <ScreenHeader
        title="خلصتوا ليلة الأحكام"
        subtitle={`اتنفذ ${doneCount} واتعدّى ${skipCount}. النتائج محفوظة على الجهاز.`}
      />

      <div className="grid grid-cols-2 gap-2">
        <MiniStat label="اتنفذ" value={doneCount} />
        <MiniStat label="اتعدّى" value={skipCount} />
        <MiniStat label="المفضلة" value={favoriteCount} />
        <MiniStat label="نكررها" value={repeatCount} />
      </div>

      <div className="space-y-2 text-start">
        {session.executions.map((execution, index) => {
          const card = byId.get(execution.commandId);
          return (
            <Panel key={`${execution.commandId}-${execution.completedAt}`} className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-muted-foreground">حكم {index + 1}</span>
                <span className="text-xs font-black">
                  {execution.outcome === "done" ? "تم التنفيذ" : "اتعدّى"}
                </span>
              </div>
              <p className="text-sm font-bold leading-6">{card?.text ?? "الحكم المحفوظ"}</p>
              <div className="flex gap-2 text-[11px] text-muted-foreground">
                {execution.favorite ? <span className="inline-flex items-center gap-1"><Heart className="size-4" aria-hidden /> مفضلة</span> : null}
                {execution.repeat ? <span>↻ نكررها</span> : null}
              </div>
            </Panel>
          );
        })}
      </div>

      <AhButton block onClick={onNewNight}>
        <RotateCcw className="size-4" />
        ليلة أحكام جديدة
      </AhButton>
      <AhButton variant="outline" block onClick={onBack}>ارجع للألعاب</AhButton>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <Panel className="text-center">
      <p className="text-2xl font-black tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </Panel>
  );
}

function intensityLabel(value: CommandCard["intensity"]): string {
  if (value === "romantic") return "خفيف";
  if (value === "very_bold") return "جريء جدًا";
  return "جريء";
}
