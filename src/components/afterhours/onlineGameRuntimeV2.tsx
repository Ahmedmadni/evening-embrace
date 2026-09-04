import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Dices, DoorOpen, Layers3, Play, ScrollText } from "lucide-react";
import { AhButton, Panel, SectionTitle } from "@/components/afterhours/base";
import { PositionRevealCard } from "@/components/afterhours/positions";
import { BOARD, tileToCell } from "@/lib/game/board";
import { activePositionIds, toPositionCard } from "@/lib/game/positionDeck";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import { useRemoteGameLobby, type RemoteLobbyGameId } from "@/lib/remote/gameLobby";
import { useRemoteGameRuntimeV2, type RemoteGameRuntimeV2 } from "@/lib/remote/gameRuntimeV2";

const GAME_LABELS: Record<RemoteLobbyGameId, { ar: string; en: string }> = {
  board: { ar: "لوحة اللعب", en: "Game Board" },
  know_me: { ar: "اعرفني", en: "Know Me" },
  truth: { ar: "الصراحة", en: "Truth" },
  dare: { ar: "التحديات", en: "Dares" },
  positions: { ar: "الوضعيات", en: "Positions" },
  commands: { ar: "الأحكام", en: "Commands" },
  mixed: { ar: "ليلة مختلطة", en: "Mixed Night" },
};

export function OnlineGameRuntimeV2Panel({
  session,
  lang,
}: {
  session: RemoteNightSessionV2;
  lang: "ar" | "en";
}) {
  const lobby = useRemoteGameLobby(session.currentGame ? null : session.sessionId, session.revision);
  const runtimeApi = useRemoteGameRuntimeV2(session.sessionId, session.revision);
  const [busy, setBusy] = useState(false);

  const lockedGame = lobby.status?.lockedGame ?? null;
  const runtime = runtimeApi.runtime;
  const startable = lockedGame && !["know_me", "dare", "truth"].includes(lockedGame);

  const start = async () => {
    if (!lockedGame || busy) return;
    setBusy(true);
    const config: Record<string, unknown> = {};
    if (lockedGame === "positions") {
      config.targetCount = 5;
      config.layout = "fan";
      config.activePositionIds = activePositionIds();
    }
    if (lockedGame === "commands") config.targetCount = 5;
    if (lockedGame === "mixed") {
      config.targetCount = 5;
      config.activePositionIds = activePositionIds();
    }
    await runtimeApi.start(session.revision, config);
    setBusy(false);
  };

  if (!session.currentGame && session.phase === "game_selected") {
    if (!lockedGame) return null;
    return (
      <section className="mt-5">
        <SectionTitle>{lang === "ar" ? "ابدأوا اللعبة" : "Start the game"}</SectionTitle>
        <Panel className="space-y-4 border-accent/35 text-center">
          <p className="text-lg font-bold">{GAME_LABELS[lockedGame][lang]}</p>
          {startable ? (
            <>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {lang === "ar"
                  ? "الاختيار اتأكد من الطرفين. أول ضغطة بدء تنشئ Runtime مشتركة ومزامنة بين الجهازين."
                  : "Both partners confirmed this game. Starting creates one shared synchronized runtime."}
              </p>
              <AhButton block size="lg" disabled={busy} onClick={() => void start()}>
                <Play className="size-4" />
                {busy ? (lang === "ar" ? "جاري البدء…" : "Starting…") : (lang === "ar" ? "ابدأ اللعبة" : "Start game")}
              </AhButton>
            </>
          ) : (
            <Panel className="bg-muted text-xs leading-relaxed text-muted-foreground">
              {lockedGame === "truth"
                ? (lang === "ar" ? "الصراحة لها محرك مستقل في R9، وهنفعّلها بعد اكتمال نقل الألعاب الحالية." : "Truth gets its dedicated engine in R9.")
                : (lang === "ar" ? "اللعبة دي هتنتقل إلى Runtime V2 في R8B مباشرة بعد هذه المرحلة." : "This game moves to Runtime V2 in R8B immediately after this phase.")}
            </Panel>
          )}
          {runtimeApi.error || lobby.error ? <ErrorText text={runtimeApi.error ?? lobby.error ?? ""} /> : null}
        </Panel>
      </section>
    );
  }

  if (!session.currentGame) return null;

  if (runtimeApi.loading && !runtime) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري مزامنة اللعبة…" : "Syncing game…"}</Panel>;
  }

  if (!runtime) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "مستنيين حالة اللعبة المشتركة…" : "Waiting for shared game state…"}</Panel>;
  }

  return (
    <section className="mt-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle>{GAME_LABELS[runtime.gameId][lang]}</SectionTitle>
        <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
          {runtime.mySlot === "player1" ? (lang === "ar" ? "اللاعب 1" : "Player 1") : (lang === "ar" ? "اللاعب 2" : "Player 2")}
        </span>
      </div>

      {runtime.gameId === "board" ? <RemoteBoard runtime={runtime} lang={lang} api={runtimeApi} /> : null}
      {runtime.gameId === "positions" ? <RemotePositions runtime={runtime} lang={lang} api={runtimeApi} /> : null}
      {runtime.gameId === "commands" ? <RemoteCommands runtime={runtime} lang={lang} api={runtimeApi} /> : null}
      {runtime.gameId === "mixed" ? <RemoteMixed runtime={runtime} lang={lang} api={runtimeApi} /> : null}

      {runtime.status === "completed" ? (
        <Panel className="space-y-3 border-primary/40 text-center">
          <CheckCircle2 className="mx-auto size-7 text-primary" />
          <p className="font-bold">{lang === "ar" ? "الجولة خلصت" : "Round complete"}</p>
          <p className="text-xs text-muted-foreground">{lang === "ar" ? "ارجعوا للّوبي واختاروا لعبة تانية لو حابين تكملوا." : "Return to the lobby and choose another game if you want to continue."}</p>
        </Panel>
      ) : null}

      <AhButton
        variant="outline"
        size="sm"
        block
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await runtimeApi.endGame(session.revision);
          setBusy(false);
        }}
      >
        <DoorOpen className="size-4" />
        {runtime.status === "completed"
          ? (lang === "ar" ? "العودة لاختيار لعبة" : "Back to game lobby")
          : (lang === "ar" ? "إنهاء اللعبة والعودة للّوبي" : "End game and return to lobby")}
      </AhButton>

      {runtimeApi.error ? <ErrorText text={runtimeApi.error} /> : null}
    </section>
  );
}

type RuntimeApi = ReturnType<typeof useRemoteGameRuntimeV2>;

function RemoteBoard({ runtime, lang, api }: { runtime: RemoteGameRuntimeV2; lang: "ar" | "en"; api: RuntimeApi }) {
  const st = runtime.state;
  const awaitingPick = bool(st, "awaitingPick");
  const die = numberOrNull(st["lastDie"]);
  const myTurn = runtime.currentTurn === runtime.mySlot;
  const positions = {
    p1a: numberValue(st, "p1a", -1),
    p1b: numberValue(st, "p1b", -1),
    p2a: numberValue(st, "p2a", -1),
    p2b: numberValue(st, "p2b", -1),
  };
  const cells = useMemo(() => [...BOARD].sort((a, b) => {
    const ac = tileToCell(a.index);
    const bc = tileToCell(b.index);
    return ac.row * 6 + ac.col - (bc.row * 6 + bc.col);
  }), []);

  return (
    <div className="space-y-4">
      <Panel className="space-y-3">
        <div className="grid grid-cols-2 gap-2 text-center text-xs">
          <ScoreBox label={lang === "ar" ? "اللاعب 1" : "Player 1"} value={numberValue(st, "scoreP1", 0)} active={runtime.currentTurn === "player1"} />
          <ScoreBox label={lang === "ar" ? "اللاعب 2" : "Player 2"} value={numberValue(st, "scoreP2", 0)} active={runtime.currentTurn === "player2"} />
        </div>
        <div className="grid grid-cols-6 gap-1" dir="ltr">
          {cells.map((tile) => {
            const pieces = Object.entries(positions).filter(([, pos]) => pos === tile.index).map(([key]) => key);
            return (
              <div key={tile.index} className="relative flex aspect-square min-w-0 flex-col items-center justify-center rounded-lg border border-border bg-surface text-[10px]">
                <span>{tile.emoji}</span>
                <span className="text-[9px] text-muted-foreground">{tile.index}</span>
                {pieces.length ? (
                  <div className="absolute -bottom-1 flex gap-0.5">
                    {pieces.map((piece) => <span key={piece} className={`size-3 rounded-full border border-background ${piece.startsWith("p1") ? "bg-primary" : "bg-accent"}`} />)}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
          <p>{lang === "ar" ? `قطع اللاعب 1: ${formatPiece(positions.p1a)}, ${formatPiece(positions.p1b)}` : `P1 pieces: ${formatPiece(positions.p1a)}, ${formatPiece(positions.p1b)}`}</p>
          <p>{lang === "ar" ? `قطع اللاعب 2: ${formatPiece(positions.p2a)}, ${formatPiece(positions.p2b)}` : `P2 pieces: ${formatPiece(positions.p2a)}, ${formatPiece(positions.p2b)}`}</p>
        </div>
      </Panel>

      {runtime.status === "active" ? (
        <Panel className="space-y-3 text-center">
          <div className="mx-auto flex size-20 items-center justify-center rounded-2xl border border-primary/30 bg-primary/[0.06] text-3xl font-bold">
            {die ?? "—"}
          </div>
          <p className="text-xs text-muted-foreground">
            {myTurn ? (lang === "ar" ? "دورك دلوقتي" : "Your turn") : (lang === "ar" ? "مستنيين حركة الطرف التاني" : "Waiting for your partner")}
          </p>
          {myTurn && !awaitingPick ? (
            <AhButton block onClick={() => void api.boardRoll()}><Dices className="size-4" />{lang === "ar" ? "ارمِ النرد" : "Roll dice"}</AhButton>
          ) : null}
          {myTurn && awaitingPick ? (
            <div className="grid grid-cols-2 gap-2">
              <AhButton variant="outline" disabled={pieceFinished(runtime.mySlot, "a", positions)} onClick={() => void api.boardMove("a")}>{lang === "ar" ? "حرّك القطعة A" : "Move piece A"}</AhButton>
              <AhButton variant="outline" disabled={pieceFinished(runtime.mySlot, "b", positions)} onClick={() => void api.boardMove("b")}>{lang === "ar" ? "حرّك القطعة B" : "Move piece B"}</AhButton>
            </div>
          ) : null}
          {typeof st["lastEvent"] === "string" ? <p className="text-[11px] text-muted-foreground">{boardEvent(st["lastEvent"] as string, lang)}</p> : null}
        </Panel>
      ) : null}

      {typeof st["winner"] === "string" ? (
        <Panel className="text-center font-bold">🏆 {lang === "ar" ? `الفائز: ${st["winner"] === "player1" ? "اللاعب 1" : "اللاعب 2"}` : `Winner: ${st["winner"] === "player1" ? "Player 1" : "Player 2"}`}</Panel>
      ) : null}
    </div>
  );
}

function RemotePositions({ runtime, lang, api }: { runtime: RemoteGameRuntimeV2; lang: "ar" | "en"; api: RuntimeApi }) {
  const st = runtime.state;
  const status = stringValue(st, "status");
  const candidates = numberArray(st["candidateIds"]);
  const selected = numberArray(st["selectedIds"]);
  const myTurn = runtime.currentTurn === runtime.mySlot;
  const index = numberValue(st, "executionIndex", 0);
  const activeId = selected[index];
  const card = activeId ? toPositionCard(activeId) : null;

  useEffect(() => {
    if (status === "choosing" && myTurn && candidates.length === 0) void api.positionsDeal();
  }, [api.positionsDeal, candidates.length, myTurn, runtime.runtimeRevision, status]);

  if (status === "choosing") {
    return (
      <Panel className="space-y-4">
        <p className="text-sm font-bold">{myTurn ? (lang === "ar" ? "دورك تختار بطاقة" : "Pick a card") : (lang === "ar" ? "دور الطرف التاني" : "Partner's turn")}</p>
        <p className="text-xs text-muted-foreground">{lang === "ar" ? `تم اختيار ${selected.length} من ${numberValue(st,"targetCount",5)}` : `${selected.length} of ${numberValue(st,"targetCount",5)} selected`}</p>
        {candidates.length ? (
          <div className="grid grid-cols-3 gap-2">
            {candidates.map((id, index) => (
              <button key={id} type="button" disabled={!myTurn} onClick={() => void api.positionsSelect(id)} className="aspect-[3/4] rounded-xl border border-primary/25 bg-muted text-sm font-bold disabled:opacity-50">
                🎴<br />{lang === "ar" ? `بطاقة ${index+1}` : `Card ${index+1}`}
              </button>
            ))}
          </div>
        ) : <p className="text-center text-xs text-muted-foreground">{lang === "ar" ? "جاري تجهيز البطاقات…" : "Preparing cards…"}</p>}
      </Panel>
    );
  }

  if (status === "ready") {
    return <Panel className="space-y-3 text-center"><p className="font-bold">{lang === "ar" ? "البطاقات جاهزة" : "Cards are ready"}</p><AhButton block onClick={() => void api.positionsStartExecution()}><Play className="size-4" />{lang === "ar" ? "ابدأ العرض" : "Start reveal"}</AhButton></Panel>;
  }

  if (status === "executing" && card) {
    return (
      <div className="space-y-3">
        <Panel className="text-center text-xs text-muted-foreground">{lang === "ar" ? `البطاقة ${index+1} من ${selected.length}` : `Card ${index+1} of ${selected.length}`}</Panel>
        <PositionRevealCard card={card} />
        <div className="grid grid-cols-2 gap-2">
          <AhButton variant="outline" onClick={() => void api.positionsFinish("love", true, true)}>❤️ {lang === "ar" ? "عجبتنا" : "Loved it"}</AhButton>
          <AhButton variant="outline" onClick={() => void api.positionsFinish("good")}>👍 {lang === "ar" ? "حلوة" : "Good"}</AhButton>
          <AhButton variant="outline" onClick={() => void api.positionsFinish("okay")}>{lang === "ar" ? "عادية" : "Okay"}</AhButton>
          <AhButton variant="outline" onClick={() => void api.positionsFinish("skip")}>{lang === "ar" ? "تخطي" : "Skip"}</AhButton>
        </div>
      </div>
    );
  }

  return <Panel className="text-center text-sm">{lang === "ar" ? "تمت جولة الوضعيات." : "Position round complete."}</Panel>;
}

function RemoteCommands({ runtime, lang, api }: { runtime: RemoteGameRuntimeV2; lang: "ar" | "en"; api: RuntimeApi }) {
  const st = runtime.state;
  const round = objectValue(st["round"]);
  const myTurn = runtime.currentTurn === runtime.mySlot;
  if (!round) {
    return (
      <Panel className="space-y-3 text-center">
        <ScrollText className="mx-auto size-7 text-primary" />
        <p className="font-bold">{myTurn ? (lang === "ar" ? "دورك تسحب حكم" : "Draw your command") : (lang === "ar" ? "مستنيين الطرف التاني" : "Waiting for partner")}</p>
        <p className="text-xs text-muted-foreground">{lang === "ar" ? `${numberValue(st,"completedCount",0)} من ${numberValue(st,"targetCount",5)}` : `${numberValue(st,"completedCount",0)} of ${numberValue(st,"targetCount",5)}`}</p>
        {myTurn && runtime.status === "active" ? <AhButton block onClick={() => void api.commandsDraw()}>{lang === "ar" ? "اسحب الحكم" : "Draw command"}</AhButton> : null}
      </Panel>
    );
  }
  const targetIsMe = round["targetSlot"] === runtime.mySlot;
  return (
    <Panel className="space-y-4 text-center border-accent/35">
      <p className="text-xs font-semibold text-muted-foreground">{lang === "ar" ? "حكم الجولة" : "Round command"}</p>
      <p className="text-lg font-bold leading-relaxed">{String(round["text"] ?? "")}</p>
      <span className="inline-block rounded-full bg-muted px-3 py-1 text-[11px]">{String(round["intensity"] ?? "")}</span>
      {targetIsMe ? (
        <div className="grid grid-cols-2 gap-2">
          <AhButton onClick={() => void api.commandsFinish(true)}>{lang === "ar" ? "تم" : "Done"}</AhButton>
          <AhButton variant="outline" onClick={() => void api.commandsFinish(false)}>{lang === "ar" ? "تخطي" : "Skip"}</AhButton>
        </div>
      ) : <p className="text-xs text-muted-foreground">{lang === "ar" ? "القرار عند الطرف التاني، والتخطي متاح بدون عقوبة." : "Your partner decides; skipping has no penalty."}</p>}
    </Panel>
  );
}

function RemoteMixed({ runtime, lang, api }: { runtime: RemoteGameRuntimeV2; lang: "ar" | "en"; api: RuntimeApi }) {
  const st = runtime.state;
  const round = objectValue(st["round"]);
  const myTurn = runtime.currentTurn === runtime.mySlot;
  if (!round) {
    return (
      <Panel className="space-y-3 text-center">
        <Layers3 className="mx-auto size-7 text-primary" />
        <p className="font-bold">{myTurn ? (lang === "ar" ? "دورك تسحب بطاقة مفاجأة" : "Draw a mixed card") : (lang === "ar" ? "مستنيين الطرف التاني" : "Waiting for partner")}</p>
        <p className="text-xs text-muted-foreground">{lang === "ar" ? `${numberValue(st,"completedCount",0)} من ${numberValue(st,"targetCount",5)}` : `${numberValue(st,"completedCount",0)} of ${numberValue(st,"targetCount",5)}`}</p>
        {myTurn && runtime.status === "active" ? <AhButton block onClick={() => void api.mixedDraw()}>{lang === "ar" ? "اسحب البطاقة" : "Draw card"}</AhButton> : null}
      </Panel>
    );
  }

  const targetIsMe = round["targetSlot"] === runtime.mySlot;
  const kind = String(round["kind"] ?? "");
  const positionId = numberOrNull(round["positionId"]);
  const positionCard = positionId ? toPositionCard(positionId) : null;

  return (
    <div className="space-y-3">
      {kind === "position" && positionCard ? <PositionRevealCard card={positionCard} /> : null}
      {kind === "command" ? <Panel className="space-y-3 text-center border-accent/35"><ScrollText className="mx-auto size-6 text-primary" /><p className="text-lg font-bold leading-relaxed">{String(round["text"] ?? "")}</p></Panel> : null}
      {targetIsMe ? (
        kind === "position" ? (
          <div className="grid grid-cols-2 gap-2">
            <AhButton variant="outline" onClick={() => void api.mixedFinish(true,"love")}>❤️ {lang === "ar" ? "عجبتنا" : "Loved it"}</AhButton>
            <AhButton variant="outline" onClick={() => void api.mixedFinish(false,"skip")}>{lang === "ar" ? "تخطي" : "Skip"}</AhButton>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <AhButton onClick={() => void api.mixedFinish(true)}>{lang === "ar" ? "تم" : "Done"}</AhButton>
            <AhButton variant="outline" onClick={() => void api.mixedFinish(false)}>{lang === "ar" ? "تخطي" : "Skip"}</AhButton>
          </div>
        )
      ) : <Panel className="text-center text-xs text-muted-foreground">{lang === "ar" ? "الدور عند الطرف التاني." : "It's your partner's turn."}</Panel>}
    </div>
  );
}

function ScoreBox({ label, value, active }: { label: string; value: number; active: boolean }) {
  return <div className={`rounded-xl border px-3 py-2 ${active ? "border-primary/40 bg-primary/[0.06]" : "border-border bg-muted"}`}><p className="font-semibold">{label}</p><p className="mt-1 text-lg font-bold">❤️ {value}</p></div>;
}

function objectValue(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function numberValue(obj: Record<string, unknown>, key: string, fallback: number) { const value = obj[key]; return typeof value === "number" && Number.isFinite(value) ? value : fallback; }
function numberOrNull(value: unknown) { return typeof value === "number" && Number.isFinite(value) ? value : null; }
function bool(obj: Record<string, unknown>, key: string) { return obj[key] === true; }
function stringValue(obj: Record<string, unknown>, key: string) { return typeof obj[key] === "string" ? obj[key] as string : ""; }
function numberArray(value: unknown): number[] { return Array.isArray(value) ? value.filter((v): v is number => typeof v === "number" && Number.isInteger(v)) : []; }
function formatPiece(pos: number) { return pos < 0 ? "Home" : pos >= 35 ? "Finish" : String(pos); }
function pieceFinished(slot: "player1" | "player2", piece: "a" | "b", positions: Record<string, number>) { return positions[`${slot === "player1" ? "p1" : "p2"}${piece}`] === 35; }
function boardEvent(event: string, lang: "ar" | "en") {
  if (event.startsWith("rolled_")) return lang === "ar" ? `نتيجة النرد: ${event.split("_")[1]}` : `Die: ${event.split("_")[1]}`;
  const ar: Record<string,string> = { heart:"وقفت على قلب ❤️", question:"سؤال 🧠", dare:"تحدي 🎯", scratch:"Scratch Token 🎴", crown:"تاج 👑", fire:"Fire Token 🔥", back:"رجوع للخلف", forward:"تقدم للأمام", swap:"تبديل أماكن", swap_bonus:"مكافأة بدل التبديل", collision:"تصادم! +20 نقطة", first_finish:"أول قطعة وصلت! +50 نقطة" };
  return lang === "ar" ? (ar[event] ?? event.replaceAll("_"," ")) : event.replaceAll("_"," ");
}
function ErrorText({ text }: { text: string }) { return <p className="rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">{text}</p>; }
