import { useState } from "react";
import { CheckCircle2, DoorOpen, MessageCircleQuestion, Play, SkipForward } from "lucide-react";
import { AhButton, Panel, SectionTitle } from "@/components/afterhours/base";
import { OnlineGameRuntimeV2Panel as R8BRuntimePanel } from "@/components/afterhours/onlineGameRuntimeV2R8B";
import { truthText } from "@/lib/game/truth";
import { useRemoteGameLobby } from "@/lib/remote/gameLobby";
import { useRemoteGameRuntimeV2, type RemoteGameRuntimeV2 } from "@/lib/remote/gameRuntimeV2";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import {
  drawTruthV2,
  finishTruthV2,
  getTruthQuestionV2,
  pickTruthQuestionV2,
  startRemoteTruthV2,
} from "@/lib/remote/remoteTruthV2";

type Lang = "ar" | "en";
type JsonObject = Record<string, unknown>;

export function OnlineGameRuntimeV2Panel({ session, lang }: { session: RemoteNightSessionV2; lang: Lang }) {
  const lobby = useRemoteGameLobby(session.currentGame ? null : session.sessionId, session.revision);
  const api = useRemoteGameRuntimeV2(session.sessionId, session.revision);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const locked = lobby.status?.lockedGame ?? null;
  const isTruthSelection = !session.currentGame && locked === "truth";
  const isTruthRuntime = session.currentGame === "truth";

  const run = async (action: () => Promise<{ error: string | null }>) => {
    if (busy) return;
    setBusy(true);
    const result = await action();
    setLocalError(result.error);
    if (!result.error) await api.refresh();
    setBusy(false);
  };

  if (!isTruthSelection && !isTruthRuntime) {
    return <R8BRuntimePanel session={session} lang={lang} />;
  }

  if (isTruthSelection) {
    return (
      <section className="mt-5">
        <SectionTitle>{lang === "ar" ? "ابدأوا الصراحة" : "Start Truth"}</SectionTitle>
        <Panel className="space-y-4 border-accent/35 text-center">
          <MessageCircleQuestion className="mx-auto size-8 text-primary" />
          <p className="text-lg font-bold">{lang === "ar" ? "الصراحة" : "Truth"}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {lang === "ar"
              ? "أسئلة مباشرة بالتبادل. الإجابة تكون بينكم شفهيًا ولا يتم حفظ نص أي إجابة على السيرفر. التخطي متاح دائمًا بدون عقوبة."
              : "Direct alternating questions. Answers stay spoken between you and are never stored on the server. Skip is always available without penalty."}
          </p>
          <AhButton
            block
            size="lg"
            disabled={busy}
            onClick={() => void run(() => startRemoteTruthV2(session.sessionId, session.revision, 5))}
          >
            <Play className="size-4" />
            {busy ? (lang === "ar" ? "جاري البدء…" : "Starting…") : (lang === "ar" ? "ابدأ لعبة الصراحة" : "Start Truth")}
          </AhButton>
          {localError || lobby.error ? <ErrorText text={localError ?? lobby.error ?? ""} /> : null}
        </Panel>
      </section>
    );
  }

  const runtime = api.runtime;

  if (api.loading && !runtime) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري مزامنة الصراحة…" : "Syncing Truth…"}</Panel>;
  }

  if (!runtime || runtime.gameId !== "truth") {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "مستنيين حالة لعبة الصراحة المشتركة…" : "Waiting for shared Truth state…"}</Panel>;
  }

  return (
    <section className="mt-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle>{lang === "ar" ? "الصراحة" : "Truth"}</SectionTitle>
        <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
          {runtime.mySlot === "player1" ? (lang === "ar" ? "اللاعب 1" : "Player 1") : (lang === "ar" ? "اللاعب 2" : "Player 2")}
        </span>
      </div>

      <TruthProgress runtime={runtime} lang={lang} />
      <TruthRound runtime={runtime} lang={lang} busy={busy} run={run} />

      {runtime.status === "completed" ? (
        <Panel className="space-y-2 border-primary/40 text-center">
          <CheckCircle2 className="mx-auto size-7 text-primary" />
          <p className="font-bold">{lang === "ar" ? "جولة الصراحة خلصت" : "Truth is complete"}</p>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? `تمت الإجابة على ${numberValue(runtime.state, "answeredRounds", 0)} وتخطي ${numberValue(runtime.state, "skippedRounds", 0)}. مفيش نقاط أو عقوبة مرتبطة بالإفصاح.`
              : `${numberValue(runtime.state, "answeredRounds", 0)} answered and ${numberValue(runtime.state, "skippedRounds", 0)} skipped. Disclosure has no score or penalty.`}
          </p>
        </Panel>
      ) : null}

      <AhButton
        variant="outline"
        size="sm"
        block
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const result = await api.endGame(session.revision);
          setLocalError(result.error);
          setBusy(false);
        }}
      >
        <DoorOpen className="size-4" />
        {runtime.status === "completed"
          ? (lang === "ar" ? "العودة لاختيار لعبة" : "Back to game lobby")
          : (lang === "ar" ? "إنهاء الصراحة بدون عقوبة" : "End Truth without penalty")}
      </AhButton>

      {localError || api.error ? <ErrorText text={localError ?? api.error ?? ""} /> : null}
    </section>
  );
}

function TruthProgress({ runtime, lang }: { runtime: RemoteGameRuntimeV2; lang: Lang }) {
  const done = numberValue(runtime.state, "completedRounds", 0);
  const target = numberValue(runtime.state, "targetCount", 5);
  return (
    <Panel className="grid grid-cols-3 gap-2 text-center text-xs">
      <Stat label={lang === "ar" ? "الجولات" : "Rounds"} value={`${done}/${target}`} />
      <Stat label={lang === "ar" ? "تمت الإجابة" : "Answered"} value={String(numberValue(runtime.state, "answeredRounds", 0))} />
      <Stat label={lang === "ar" ? "تم التخطي" : "Skipped"} value={String(numberValue(runtime.state, "skippedRounds", 0))} />
    </Panel>
  );
}

function TruthRound({
  runtime,
  lang,
  busy,
  run,
}: {
  runtime: RemoteGameRuntimeV2;
  lang: Lang;
  busy: boolean;
  run: (action: () => Promise<{ error: string | null }>) => Promise<void>;
}) {
  if (runtime.status === "completed") return null;

  const round = objectValue(runtime.state["round"]);
  const myTurn = runtime.currentTurn === runtime.mySlot;

  if (!round) {
    return (
      <Panel className="space-y-4 text-center">
        <MessageCircleQuestion className="mx-auto size-7 text-primary" />
        <p className="text-sm font-bold">
          {myTurn
            ? (lang === "ar" ? "دورك في سؤال الصراحة" : "Your Truth question")
            : (lang === "ar" ? "مستنيين الطرف التاني يبدأ سؤاله" : "Waiting for your partner to start their question")}
        </p>
        {myTurn ? (
          <AhButton
            block
            disabled={busy}
            onClick={() => {
              const question = pickTruthQuestionV2(runtime);
              if (question) void run(() => drawTruthV2(runtime, question.id));
            }}
          >
            {lang === "ar" ? "اظهر سؤال الصراحة" : "Show Truth question"}
          </AhButton>
        ) : null}
      </Panel>
    );
  }

  const questionId = stringOrNull(round["questionId"]);
  const targetSlot = slotOrNull(round["targetSlot"]);
  const question = getTruthQuestionV2(questionId);

  if (!question) {
    return <Panel className="text-center text-sm text-destructive">{lang === "ar" ? "السؤال غير موجود في مكتبة الصراحة." : "Truth question is missing from the library."}</Panel>;
  }

  const mine = runtime.mySlot === targetSlot;

  return (
    <Panel className="space-y-4 text-center">
      <p className="text-[11px] font-semibold text-muted-foreground">
        {mine
          ? (lang === "ar" ? "السؤال ليك" : "This question is for you")
          : (lang === "ar" ? "السؤال للطرف التاني" : "This question is for your partner")}
      </p>
      <p className="text-lg font-bold leading-relaxed">{truthText(question, lang)}</p>
      <p className="rounded-xl bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">
        {lang === "ar"
          ? "جاوب بصوتك لو حابب. التطبيق لا يطلب ولا يحفظ نص إجابتك. ومن حقك التخطي في أي وقت."
          : "Answer aloud if you want. The app never asks for or stores your answer. You can skip at any time."}
      </p>
      {mine ? (
        <div className="grid gap-2 sm:grid-cols-2">
          <AhButton disabled={busy} onClick={() => void run(() => finishTruthV2(runtime, false))}>
            <CheckCircle2 className="size-4" />
            {lang === "ar" ? "تمت الإجابة" : "Answered"}
          </AhButton>
          <AhButton variant="outline" disabled={busy} onClick={() => void run(() => finishTruthV2(runtime, true))}>
            <SkipForward className="size-4" />
            {lang === "ar" ? "تخطي بدون عقوبة" : "Skip without penalty"}
          </AhButton>
        </div>
      ) : null}
    </Panel>
  );
}

function objectValue(value: unknown): JsonObject | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function slotOrNull(value: unknown): "player1" | "player2" | null {
  return value === "player1" || value === "player2" ? value : null;
}

function numberValue(object: JsonObject, key: string, fallback: number) {
  const value = object[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted px-2 py-3">
      <p className="text-base font-bold">{value}</p>
      <p className="mt-0.5 text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}

function ErrorText({ text }: { text: string }) {
  return <p className="text-xs font-medium text-destructive">{text}</p>;
}
