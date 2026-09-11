import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Check,
  Crown,
  RefreshCw,
  ShieldCheck,
  SkipForward,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AhButton,
  ConfirmDialog,
  EmptyState,
  Panel,
  Screen,
  ScreenHeader,
} from "@/components/afterhours/base";
import { GameHeader } from "@/components/afterhours/nav";
import { PositionHandGrid } from "@/components/afterhours/positions";
import {
  LuckyActionPanel,
  LuckyPlayerSelector,
  LuckyScoreboard,
  LuckyWheel,
  computeActionRotation,
} from "@/components/afterhours/lucky";
import { reportDirectorRoundResult } from "@/lib/game/directorReturn";
import {
  beginLuckySpin,
  changeLuckyResult,
  chooseLuckyStarter,
  completeLuckyDuel,
  createLuckyDuel,
  finishLuckyTurn,
  loadLuckyDuel,
  luckyWinner,
  saveLuckyDuel,
  settleLuckySpin,
  stopLuckySpin,
  type LuckyDuelState,
} from "@/lib/game/luckyDuel";
import { refreshLuckyWheel } from "@/lib/game/luckyAi";
import {
  customRulesToLuckyActions,
  detailedActionsForCategory,
  eligibleLuckyActions,
  getLuckyAction,
  LUCKY_CATEGORIES,
  pickDetailedLuckyAction,
  pickLuckyAction,
  type LuckyAction,
  type LuckyCategory,
} from "@/lib/game/luckyWheel";
import {
  loadPositionDeckState,
  savePositionDeckState,
  type PositionDeckState,
} from "@/lib/game/positionDeck";
import {
  createPositionNight,
  dealPositionNightCandidates,
  loadPositionNightState,
  savePositionNightState,
  selectPositionNightCard,
  type PositionNightState,
} from "@/lib/game/positionNight";
import { useStore } from "@/lib/game/store";
import type { PlayerSlot } from "@/lib/game/types";

export const Route = createFileRoute("/night/lucky")({
  validateSearch: (search: Record<string, unknown>) => ({
    source: (search["source"] === "director" || search["source"] === "board"
      ? search["source"]
      : "standalone") as LuckyDuelState["source"],
    returnTo: (search["returnTo"] === "/night/play" ||
    search["returnTo"] === "/night/board"
      ? search["returnTo"]
      : "/night") as LuckyDuelState["returnTo"],
    player: (search["player"] === "player1" || search["player"] === "player2"
      ? search["player"]
      : null) as PlayerSlot | null,
  }),
  head: () => ({
    meta: [
      { title: "مبارزة عجلة الحظ — AFTER HOURS" },
      {
        name: "description",
        content: "ست لفات جريئة، ثم يختار الفائز ثلاث وضعيات.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LuckyRoute,
});

function LuckyRoute() {
  const { source, returnTo, player: presetPlayer } = Route.useSearch();
  const navigate = useNavigate();
  const { state, hydrated: storeHydrated } = useStore();
  const { session, players, settings } = state;
  const sessionId = session?.id;
  const [duel, setDuel] = useState<LuckyDuelState | null>(null);
  const [rotation, setRotation] = useState(0);
  const [deck, setDeck] = useState<PositionDeckState | null>(null);
  const [rewardNight, setRewardNight] = useState<PositionNightState | null>(
    null,
  );
  const [hydrated, setHydrated] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [detailPool, setDetailPool] = useState<LuckyAction[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshSource, setRefreshSource] = useState<"ai" | "local" | null>(
    null,
  );
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lockRef = useRef(false);

  const actionLibrary = useMemo(
    () =>
      session
        ? [
            ...eligibleLuckyActions(
              session.game_level ?? "romantic",
              session.mutual_preference_ids,
            ),
            ...customRulesToLuckyActions(state.deck),
          ]
        : [],
    [session, state.deck],
  );
  const reduceMotion =
    !settings.animations ||
    (typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    if (!storeHydrated || !sessionId) return;
    const saved = loadLuckyDuel();
    let next =
      saved && saved.source === source && saved.status !== "completed"
        ? saved
        : createLuckyDuel(source, returnTo);
    if (next.status === "spinning")
      next = { ...next, status: "ready", actionId: null, categoryId: null };
    if (next.status === "stopping") next = settleLuckySpin(next);
    if (next.status === "intro" && presetPlayer)
      next = chooseLuckyStarter(next, presetPlayer);
    setDuel(next);
    setDeck(loadPositionDeckState());
    if (next.status === "choosing_cards")
      setRewardNight(loadPositionNightState());
    setHydrated(true);
  }, [storeHydrated, sessionId, source, returnTo, presetPlayer]);

  useEffect(() => {
    if (hydrated) saveLuckyDuel(duel);
  }, [hydrated, duel]);
  useEffect(() => {
    if (hydrated && deck) savePositionDeckState(deck);
  }, [hydrated, deck]);
  useEffect(() => {
    if (hydrated && rewardNight) savePositionNightState(rewardNight);
  }, [hydrated, rewardNight]);
  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (detailPool.length === 0 && actionLibrary.length > 0)
      setDetailPool(actionLibrary);
  }, [actionLibrary, detailPool.length]);

  useEffect(() => {
    if (!duel || duel.status !== "choosing_cards" || !deck || rewardNight)
      return;
    const chooser = luckyWinner(duel) ?? duel.startingPlayer ?? "player1";
    const dealt = dealPositionNightCandidates(
      deck,
      createPositionNight(3, chooser, "fan"),
    );
    setDeck(dealt.deck);
    setRewardNight(dealt.night);
  }, [duel, deck, rewardNight]);

  const startSpin = useCallback(() => {
    if (!duel || duel.status !== "ready" || lockRef.current) return;
    lockRef.current = true;
    setDuel(beginLuckySpin(duel));
    window.setTimeout(() => {
      lockRef.current = false;
    }, 120);
  }, [duel]);

  const stopSpin = useCallback(() => {
    if (!duel || duel.status !== "spinning" || lockRef.current) return;
    const category = pickLuckyAction(LUCKY_CATEGORIES) as LuckyCategory | null;
    if (!category) return;
    const preferred = detailPool.length ? detailPool : actionLibrary;
    const action =
      pickDetailedLuckyAction(category.id, preferred) ??
      pickDetailedLuckyAction(category.id, actionLibrary);
    if (!action) return;
    lockRef.current = true;
    setRotation((current) =>
      computeActionRotation(category.id, LUCKY_CATEGORIES, current),
    );
    setDuel(stopLuckySpin(duel, action.id, category.id));
    const duration = reduceMotion ? 550 : 2300;
    timerRef.current = setTimeout(() => {
      setDuel((current) => (current ? settleLuckySpin(current) : current));
      lockRef.current = false;
    }, duration);
  }, [duel, detailPool, actionLibrary, reduceMotion]);

  const refreshActions = useCallback(async () => {
    if (refreshing || duel?.status !== "ready") return;
    setRefreshing(true);
    try {
      const result = await refreshLuckyWheel({
        data: { previousIds: detailPool.map((action) => action.id) },
      });
      const next = result.actionIds
        .map((id) => getLuckyAction(id))
        .filter((action): action is LuckyAction => Boolean(action));
      setDetailPool(next.length ? next : actionLibrary);
      setRefreshSource(result.source);
      setRotation(0);
    } finally {
      setRefreshing(false);
    }
  }, [refreshing, duel?.status, detailPool, actionLibrary]);

  const resolveTurn = useCallback(
    (skipped: boolean) => {
      if (!duel || duel.status !== "result" || !duel.actionId) return;
      const action = getLuckyAction(duel.actionId);
      if (!action) return;
      setDuel(finishLuckyTurn(duel, action.points, skipped));
    },
    [duel],
  );

  const changeResult = useCallback(() => {
    if (!duel || duel.status !== "result" || !duel.categoryId || !duel.actionId)
      return;
    const alternatives = detailedActionsForCategory(
      duel.categoryId,
      actionLibrary,
    ).filter((action) => action.id !== duel.actionId);
    const next = pickLuckyAction(alternatives);
    if (next) setDuel(changeLuckyResult(duel, next.id));
  }, [duel, actionLibrary]);

  const pickPosition = useCallback(
    (index: number) => {
      if (
        !deck ||
        !rewardNight ||
        rewardNight.status !== "choosing" ||
        lockRef.current
      )
        return;
      const id = rewardNight.currentCandidateIds[index];
      if (id === undefined) return;
      lockRef.current = true;
      const picked = selectPositionNightCard(deck, rewardNight, id);
      const chooser = duel
        ? (luckyWinner(duel) ?? duel.startingPlayer ?? "player1")
        : "player1";
      const keptTurn = { ...picked.night, turn: chooser };
      setDeck(picked.deck);
      setRewardNight(keptTurn);
      if (keptTurn.status === "choosing") {
        window.setTimeout(() => {
          const dealt = dealPositionNightCandidates(picked.deck, keptTurn);
          setDeck(dealt.deck);
          setRewardNight({ ...dealt.night, turn: chooser });
          lockRef.current = false;
        }, 280);
      } else lockRef.current = false;
    },
    [deck, rewardNight, duel],
  );

  const launchPositions = useCallback(() => {
    if (!duel || !rewardNight || rewardNight.status !== "ready") return;
    savePositionNightState(rewardNight);
    setDuel(completeLuckyDuel(duel));
    if (source === "director" && session) {
      const winner = luckyWinner(duel);
      reportDirectorRoundResult(session.id, {
        gameType: "lucky",
        completed: true,
        ...(winner ? { playerIds: [winner] } : {}),
      });
    }
    navigate({
      to: "/night/positions",
      search: { returnTo: "/night" } as never,
    });
  }, [duel, rewardNight, source, session, navigate]);

  if (!storeHydrated || !hydrated || !duel)
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">جاري التحميل…</p>
      </Screen>
    );
  if (!session || !players)
    return (
      <Screen>
        <EmptyState
          emoji="CircleDashed"
          title="ابدأ ليلة الأول"
          body="عجلة الحظ محتاجة جلسة مشتركة علشان تحفظ الأدوار والنقاط."
        />
      </Screen>
    );

  const currentAction = duel.actionId ? getLuckyAction(duel.actionId) : null;
  const currentCategory = LUCKY_CATEGORIES.find(
    (category) => category.id === duel.categoryId,
  );
  const winner = luckyWinner(duel);
  const chooserName = winner ? players[winner].name : "أنتما الاثنين";
  const wheelPhase =
    duel.status === "ready"
      ? "ready"
      : duel.status === "spinning"
        ? "spinning"
        : duel.status === "stopping"
          ? "stopping"
          : "locked";

  return (
    <>
      <Screen>
        <GameHeader
          title="مبارزة عجلة الحظ"
          exitLabel="خروج"
          onExit={() => setConfirmExit(true)}
        />
        <div className="space-y-5">
          {actionLibrary.length < 2 ? (
            <EmptyState
              emoji="ShieldCheck"
              title="بنجهّز اختيارات العجلة"
              body="مكتبة الاختيارات غير متاحة مؤقتًا. ارجعوا للألعاب وحاولوا مرة ثانية."
              action={
                <AhButton onClick={() => navigate({ to: "/night" })}>
                  الرجوع للألعاب
                </AhButton>
              }
            />
          ) : duel.status === "intro" ? (
            <div className="animate-rise space-y-5 py-6">
              <ScreenHeader
                eyebrow="6 لفّات · 3 لكل طرف"
                title="مين يبدأ المبارزة؟"
                subtitle="كل لفة تمنح نقاط حظ. بعد النهاية، صاحب أعلى مجموع يختار 3 كروت وضعيات مقلوبة."
              />
              <LuckyPlayerSelector
                players={players}
                selected={duel.startingPlayer}
                onSelect={(slot) => setDuel(chooseLuckyStarter(duel, slot))}
              />
              <Panel className="flex gap-3 text-sm leading-6 text-muted-foreground">
                <ShieldCheck className="mt-1 size-5 shrink-0 text-success" />
                <p>
                  كل نتيجة اقتراح فقط، والتنفيذ يحتاج موافقة لحظية. «غير موافق»
                  ينهي النتيجة فورًا من غير خصم أو نقاط لأي طرف.
                </p>
              </Panel>
            </div>
          ) : duel.status === "choosing_cards" ? (
            <div className="animate-rise space-y-5 py-4 text-center">
              <Crown className="mx-auto size-12 text-accent" />
              <ScreenHeader
                title={
                  winner
                    ? `${chooserName} كسب المبارزة`
                    : "تعادل — الاختيار ليكما"
                }
                subtitle={`اختاروا 3 كروت مقلوبة للتنفيذ · تم اختيار ${rewardNight?.selectedIds.length ?? 0} من 3`}
              />
              {rewardNight?.status === "choosing" &&
              rewardNight.currentCandidateIds.length ? (
                <PositionHandGrid
                  key={rewardNight.currentCandidateIds.join("-")}
                  count={rewardNight.currentCandidateIds.length}
                  onSelect={pickPosition}
                  layout="fan"
                />
              ) : rewardNight?.status === "ready" ? (
                <Panel className="space-y-4 border-accent/40 py-7">
                  <Check className="mx-auto size-10 text-success" />
                  <p className="text-xl font-black">الكروت الثلاثة جاهزة</p>
                  <p className="text-sm text-muted-foreground">
                    ستظهر واحدة واحدة داخل شاشة التنفيذ.
                  </p>
                  <AhButton block onClick={launchPositions}>
                    ابدأ تنفيذ الوضعيات
                  </AhButton>
                </Panel>
              ) : (
                <p className="text-sm text-muted-foreground">بنجهّز الكروت…</p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <LuckyScoreboard
                players={players}
                scores={duel.scores}
                turn={duel.turn}
              />
              <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
                <span>
                  اللفة {Math.min(duel.spinIndex + 1, duel.totalSpins)} من{" "}
                  {duel.totalSpins}
                </span>
                <span>دور {duel.turn ? players[duel.turn].name : "—"}</span>
              </div>
              {duel.status === "result" && currentAction && duel.turn ? (
                <LuckyActionPanel
                  action={currentAction}
                  categoryLabel={currentCategory?.label.replace("\n", " ")}
                  playerName={players[duel.turn].name}
                >
                  <div className="grid gap-2">
                    <AhButton block onClick={() => resolveTurn(false)}>
                      <Check className="size-4" /> موافق — اللفة التالية
                    </AhButton>
                    <AhButton variant="outline" block onClick={changeResult}>
                      <RefreshCw className="size-4" /> غيّر الحكم
                    </AhButton>
                    <AhButton
                      variant="outline"
                      block
                      onClick={() => resolveTurn(true)}
                    >
                      <SkipForward className="size-4" /> غير موافق — بدون نقاط
                      أو عقوبة
                    </AhButton>
                  </div>
                </LuckyActionPanel>
              ) : (
                <>
                  <LuckyWheel
                    actions={LUCKY_CATEGORIES}
                    rotation={rotation}
                    phase={wheelPhase}
                    reduceMotion={reduceMotion}
                    onSpin={startSpin}
                    onStop={stopSpin}
                  />
                  {duel.status === "ready" ? (
                    <div className="space-y-2 text-center">
                      <p className="text-sm font-bold">
                        اضغط على منتصف العجلة لتبدأ
                      </p>
                      <AhButton
                        variant="outline"
                        size="md"
                        onClick={refreshActions}
                        disabled={refreshing}
                      >
                        {refreshing ? (
                          <Sparkles className="size-4 animate-pulse" />
                        ) : (
                          <RefreshCw className="size-4" />
                        )}
                        {refreshing
                          ? "الذكاء بيجهّز نتائج جديدة…"
                          : "تجديد النتائج التفصيلية بالذكاء الاصطناعي"}
                      </AhButton>
                      {refreshSource ? (
                        <p className="text-[11px] text-muted-foreground">
                          {refreshSource === "ai"
                            ? "تم تنسيق المجموعة بالذكاء الاصطناعي"
                            : "تم التجديد من المكتبة الجاهزة"}
                        </p>
                      ) : null}
                    </div>
                  ) : duel.status === "stopping" ? (
                    <p className="animate-pulse text-center text-sm font-bold">
                      السهم بيحدد النتيجة…
                    </p>
                  ) : null}
                </>
              )}
            </div>
          )}
        </div>
      </Screen>
      <ConfirmDialog
        open={confirmExit}
        onOpenChange={setConfirmExit}
        title="تخرج من المبارزة؟"
        body="تقدمك محفوظ وتقدر ترجع تكمل."
        confirmLabel="خروج"
        destructive
        onConfirm={() => navigate({ to: returnTo })}
      />
    </>
  );
}
