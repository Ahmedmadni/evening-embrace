import { useMemo, useState } from "react";
import { Brain, CheckCircle2, DoorOpen, Flame, Play, RefreshCw, SkipForward, Zap } from "lucide-react";
import { AhButton, Panel, SectionTitle } from "@/components/afterhours/base";
import { OnlineGameRuntimeV2Panel as R8ARuntimePanel } from "@/components/afterhours/onlineGameRuntimeV2";
import { dareText } from "@/lib/game/dares";
import type { Question } from "@/lib/game/questions";
import { useRemoteGameLobby } from "@/lib/remote/gameLobby";
import { useRemoteGameRuntimeV2, type RemoteGameRuntimeV2 } from "@/lib/remote/gameRuntimeV2";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import {
  advanceKnowMeV2,
  buildKnowMeGuessOptionsV2,
  drawDareV2,
  finishDareV2,
  getDareV2,
  getKnowMeAnswerChoicesV2,
  getKnowMeQuestionV2,
  pickDareV2,
  pickKnowMeQuestionV2,
  redrawDareV2,
  startKnowMeRoundV2,
  startRemoteKnowDareV2,
  submitKnowMeAnswerV2,
  submitKnowMeGuessV2,
} from "@/lib/remote/remoteKnowDareV2";

type Lang = "ar" | "en";
type RuntimeApi = ReturnType<typeof useRemoteGameRuntimeV2>;
type JsonObject = Record<string, unknown>;

export function OnlineGameRuntimeV2Panel({ session, lang }: { session: RemoteNightSessionV2; lang: Lang }) {
  const lobby = useRemoteGameLobby(session.currentGame ? null : session.sessionId, session.revision);
  const api = useRemoteGameRuntimeV2(session.sessionId, session.revision);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const locked = lobby.status?.lockedGame ?? null;
  const isR8BSelection = !session.currentGame && (locked === "know_me" || locked === "dare");
  const isR8BRuntime = session.currentGame === "know_me" || session.currentGame === "dare";

  const run = async (action: () => Promise<{ error: string | null }>) => {
    if (busy) return;
    setBusy(true);
    const result = await action();
    setLocalError(result.error);
    if (!result.error) await api.refresh();
    setBusy(false);
  };

  if (!isR8BSelection && !isR8BRuntime) {
    return <R8ARuntimePanel session={session} lang={lang} />;
  }

  if (isR8BSelection && locked) {
    const Icon = locked === "know_me" ? Brain : Flame;
    return (
      <section className="mt-5">
        <SectionTitle>{lang === "ar" ? "ابدأوا اللعبة" : "Start the game"}</SectionTitle>
        <Panel className="space-y-4 border-accent/35 text-center">
          <Icon className="mx-auto size-8 text-primary" />
          <p className="text-lg font-bold">
            {locked === "know_me"
              ? (lang === "ar" ? "اعرفني" : "Know Me")
              : (lang === "ar" ? "التحديات" : "Dares")}
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {lang === "ar"
              ? "اللعبة اتأكدت من الطرفين. الحالة والنقاط والأدوار هتتزامن بين الجهازين من السيرفر."
              : "Both partners confirmed the game. Turns, score and state will synchronize through the server."}
          </p>
          <AhButton
            block
            size="lg"
            disabled={busy}
            onClick={() => void run(() => startRemoteKnowDareV2(session.sessionId, session.revision, 5))}
          >
            <Play className="size-4" />
            {busy ? (lang === "ar" ? "جاري البدء…" : "Starting…") : (lang === "ar" ? "ابدأ اللعبة" : "Start game")}
          </AhButton>
          {localError || lobby.error ? <ErrorText text={localError ?? lobby.error ?? ""} /> : null}
        </Panel>
      </section>
    );
  }

  const runtime = api.runtime;
  if (api.loading && !runtime) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري مزامنة اللعبة…" : "Syncing game…"}</Panel>;
  }
  if (!runtime || (runtime.gameId !== "know_me" && runtime.gameId !== "dare")) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "مستنيين حالة اللعبة المشتركة…" : "Waiting for shared game state…"}</Panel>;
  }

  return (
    <section className="mt-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle>
          {runtime.gameId === "know_me"
            ? (lang === "ar" ? "اعرفني" : "Know Me")
            : (lang === "ar" ? "التحديات" : "Dares")}
        </SectionTitle>
        <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
          {runtime.mySlot === "player1" ? (lang === "ar" ? "اللاعب 1" : "Player 1") : (lang === "ar" ? "اللاعب 2" : "Player 2")}
        </span>
      </div>

      <ScoreStrip runtime={runtime} lang={lang} />
      {runtime.gameId === "know_me" ? <RemoteKnowMe runtime={runtime} lang={lang} api={api} busy={busy} run={run} /> : null}
      {runtime.gameId === "dare" ? <RemoteDare runtime={runtime} lang={lang} api={api} busy={busy} run={run} /> : null}

      {runtime.status === "completed" ? (
        <Panel className="space-y-2 border-primary/40 text-center">
          <CheckCircle2 className="mx-auto size-7 text-primary" />
          <p className="font-bold">{lang === "ar" ? "الجولة خلصت" : "Game complete"}</p>
          <p className="text-xs text-muted-foreground">{winnerLine(runtime, lang)}</p>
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
          : (lang === "ar" ? "إنهاء اللعبة بدون عقوبة" : "End game without penalty")}
      </AhButton>

      {localError || api.error ? <ErrorText text={localError ?? api.error ?? ""} /> : null}
    </section>
  );
}

function RemoteKnowMe({
  runtime,
  lang,
  busy,
  run,
}: {
  runtime: RemoteGameRuntimeV2;
  lang: Lang;
  api: RuntimeApi;
  busy: boolean;
  run: (action: () => Promise<{ error: string | null }>) => Promise<void>;
}) {
  const state = runtime.state;
  const round = objectValue(state["round"]);
  const [answer, setAnswer] = useState("");

  const questionId = stringOrNull(round?.["questionId"]);
  const question = getKnowMeQuestionV2(questionId);
  const status = stringOrNull(round?.["status"]);
  const answeringSlot = slotOrNull(round?.["answeringSlot"]);
  const guessingSlot = slotOrNull(round?.["guessingSlot"]);
  const myTurn = runtime.currentTurn === runtime.mySlot;

  if (runtime.status === "completed") return null;

  if (!round) {
    return (
      <Panel className="space-y-3 text-center">
        <Brain className="mx-auto size-7 text-primary" />
        <p className="text-sm font-bold">
          {myTurn ? (lang === "ar" ? "دورك تبدأ السؤال" : "Your turn to start a question") : (lang === "ar" ? "مستنيين الطرف التاني يبدأ السؤال" : "Waiting for your partner to start")}
        </p>
        <ProgressText runtime={runtime} lang={lang} />
        {myTurn ? (
          <AhButton
            block
            disabled={busy}
            onClick={() => {
              const next = pickKnowMeQuestionV2(runtime);
              if (next) void run(() => startKnowMeRoundV2(runtime, next.id));
            }}
          >
            {lang === "ar" ? "سؤال جديد" : "New question"}
          </AhButton>
        ) : null}
      </Panel>
    );
  }

  if (!question) {
    return <Panel className="text-center text-sm text-destructive">{lang === "ar" ? "السؤال غير موجود في مكتبة اللعبة." : "Question is missing from the game library."}</Panel>;
  }

  const prompt = lang === "ar" ? question.promptAr : question.promptEn;

  if (status === "answering") {
    const mine = runtime.mySlot === answeringSlot;
    return (
      <Panel className="space-y-4">
        <QuestionHeader prompt={prompt} lang={lang} role={mine ? "answer" : "wait"} />
        {mine ? (
          <AnswerEditor
            question={question}
            lang={lang}
            answer={answer}
            setAnswer={setAnswer}
            busy={busy}
            submit={(value) => {
              const roundId = stringOrNull(round["roundId"]);
              if (!roundId) return;
              const options = buildKnowMeGuessOptionsV2(question, value, lang);
              void run(async () => {
                const result = await submitKnowMeAnswerV2(runtime, roundId, value, options);
                if (!result.error) setAnswer("");
                return result;
              });
            }}
          />
        ) : null}
        <SkipQuestionButton runtime={runtime} round={round} lang={lang} busy={busy} run={run} />
      </Panel>
    );
  }

  if (status === "waiting_guess") {
    const mine = runtime.mySlot === guessingSlot;
    const options = stringArray(round["generatedOptions"]);
    return (
      <Panel className="space-y-4">
        <QuestionHeader prompt={prompt} lang={lang} role={mine ? "guess" : "wait_guess"} />
        {mine ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {options.map((option) => (
              <AhButton
                key={option}
                variant="outline"
                disabled={busy}
                onClick={() => {
                  const roundId = stringOrNull(round["roundId"]);
                  if (roundId) void run(() => submitKnowMeGuessV2(runtime, roundId, option));
                }}
              >
                {option}
              </AhButton>
            ))}
          </div>
        ) : null}
        <SkipQuestionButton runtime={runtime} round={round} lang={lang} busy={busy} run={run} />
      </Panel>
    );
  }

  if (status === "reveal") {
    const result = objectValue(round["result"]);
    const correct = result?.["correct"] === true;
    const roundId = stringOrNull(round["roundId"]);
    return (
      <Panel className="space-y-4 text-center">
        <p className="text-sm font-bold">{prompt}</p>
        <div className="rounded-xl bg-muted p-3 text-sm">
          <p><span className="text-muted-foreground">{lang === "ar" ? "الإجابة:" : "Answer:"}</span> {stringOrNull(round["answer"]) ?? "—"}</p>
          <p className="mt-1"><span className="text-muted-foreground">{lang === "ar" ? "التخمين:" : "Guess:"}</span> {stringOrNull(round["guess"]) ?? "—"}</p>
        </div>
        <p className={`font-bold ${correct ? "text-primary" : "text-muted-foreground"}`}>
          {correct ? (lang === "ar" ? "إجابة صحيحة" : "Correct") : (lang === "ar" ? "مش مطابقة المرة دي" : "Not a match this time")}
        </p>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <ResultPoints label={lang === "ar" ? "نقاط المُجيب" : "Answerer points"} value={numberValue(result, "answererPoints", 0)} />
          <ResultPoints label={lang === "ar" ? "نقاط المُخمّن" : "Guesser points"} value={numberValue(result, "guesserPoints", 0)} />
        </div>
        {result?.["speedBonus"] === true ? <p className="inline-flex items-center gap-1 text-xs font-semibold text-primary"><Zap className="size-4" aria-hidden /> {lang === "ar" ? "بونص سرعة +10" : "Speed bonus +10"}</p> : null}
        {roundId ? (
          <AhButton block disabled={busy} onClick={() => void run(() => advanceKnowMeV2(runtime, roundId, false))}>
            {lang === "ar" ? "الجولة التالية" : "Next round"}
          </AhButton>
        ) : null}
      </Panel>
    );
  }

  return <Panel className="text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري تحديث الجولة…" : "Updating round…"}</Panel>;
}

function AnswerEditor({
  question,
  lang,
  answer,
  setAnswer,
  busy,
  submit,
}: {
  question: Question;
  lang: Lang;
  answer: string;
  setAnswer: (value: string) => void;
  busy: boolean;
  submit: (value: string) => void;
}) {
  if (question.type !== "free_answer") {
    const choices = getKnowMeAnswerChoicesV2(question, lang);
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        {choices.map((choice) => (
          <AhButton key={choice} variant="outline" disabled={busy} onClick={() => submit(choice)}>{choice}</AhButton>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <input
        value={answer}
        maxLength={240}
        onChange={(event) => setAnswer(event.target.value)}
        placeholder={lang === "ar" ? "اكتب إجابتك الخاصة…" : "Type your private answer…"}
        className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm outline-none focus:border-primary"
      />
      <AhButton block disabled={busy || !answer.trim()} onClick={() => submit(answer.trim())}>
        {lang === "ar" ? "ثبّت إجابتي" : "Lock my answer"}
      </AhButton>
      <p className="text-[11px] text-muted-foreground">
        {lang === "ar" ? "إجابتك لا تظهر للطرف التاني قبل ما يرسل تخمينه." : "Your answer stays hidden until your partner submits a guess."}
      </p>
    </div>
  );
}

function SkipQuestionButton({
  runtime,
  round,
  lang,
  busy,
  run,
}: {
  runtime: RemoteGameRuntimeV2;
  round: JsonObject;
  lang: Lang;
  busy: boolean;
  run: (action: () => Promise<{ error: string | null }>) => Promise<void>;
}) {
  const roundId = stringOrNull(round["roundId"]);
  if (!roundId) return null;
  return (
    <AhButton variant="outline" size="sm" block disabled={busy} onClick={() => void run(() => advanceKnowMeV2(runtime, roundId, true))}>
      <SkipForward className="size-4" />
      {lang === "ar" ? "تخطي السؤال بدون عقوبة" : "Skip question without penalty"}
    </AhButton>
  );
}

function RemoteDare({
  runtime,
  lang,
  busy,
  run,
}: {
  runtime: RemoteGameRuntimeV2;
  lang: Lang;
  api: RuntimeApi;
  busy: boolean;
  run: (action: () => Promise<{ error: string | null }>) => Promise<void>;
}) {
  const round = objectValue(runtime.state["round"]);
  const myTurn = runtime.currentTurn === runtime.mySlot;
  const dareId = stringOrNull(round?.["dareId"]);
  const card = getDareV2(dareId);
  const targetSlot = slotOrNull(round?.["targetSlot"]);
  const redrawUsed = round?.["redrawUsed"] === true;

  if (runtime.status === "completed") return null;

  if (!round) {
    return (
      <Panel className="space-y-3 text-center">
        <Flame className="mx-auto size-7 text-primary" />
        <p className="text-sm font-bold">
          {myTurn ? (lang === "ar" ? "دورك تسحب تحدي" : "Your turn to draw a dare") : (lang === "ar" ? "مستنيين الطرف التاني يسحب تحدي" : "Waiting for your partner to draw")}
        </p>
        <ProgressText runtime={runtime} lang={lang} />
        {myTurn ? (
          <AhButton
            block
            disabled={busy}
            onClick={() => {
              const next = pickDareV2(runtime);
              if (next) void run(() => drawDareV2(runtime, next.id));
            }}
          >
            {lang === "ar" ? "اسحب تحدي" : "Draw dare"}
          </AhButton>
        ) : null}
      </Panel>
    );
  }

  if (!card) {
    return <Panel className="text-center text-sm text-destructive">{lang === "ar" ? "التحدي غير موجود في مكتبة اللعبة." : "Dare is missing from the game library."}</Panel>;
  }

  const mine = runtime.mySlot === targetSlot;
  return (
    <Panel className="space-y-4 text-center">
      <Flame className="mx-auto size-7 text-primary" />
      <p className="text-xs font-semibold text-muted-foreground">
        {mine ? (lang === "ar" ? "التحدي بتاعك" : "Your dare") : (lang === "ar" ? "تحدي الطرف التاني" : "Partner's dare")}
      </p>
      <p className="text-base font-bold leading-relaxed">{dareText(card, lang)}</p>
      <p className="text-xs text-muted-foreground">
        {lang === "ar" ? `المكافأة عند الإكمال: +${card.rewardPoints} نقطة` : `Reward if completed: +${card.rewardPoints} points`}
      </p>

      {mine ? (
        <div className="space-y-2">
          {!redrawUsed ? (
            <AhButton
              variant="outline"
              block
              disabled={busy}
              onClick={() => {
                const next = pickDareV2(runtime, dareId ? [dareId] : []);
                if (next) void run(() => redrawDareV2(runtime, next.id));
              }}
            >
              <RefreshCw className="size-4" />
              {lang === "ar" ? "غيّر التحدي مرة واحدة" : "Redraw once"}
            </AhButton>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <AhButton disabled={busy} onClick={() => void run(() => finishDareV2(runtime, true))}>
              <CheckCircle2 className="size-4" />{lang === "ar" ? "تم" : "Done"}
            </AhButton>
            <AhButton variant="outline" disabled={busy} onClick={() => void run(() => finishDareV2(runtime, false))}>
              <SkipForward className="size-4" />{lang === "ar" ? "تخطي بدون عقوبة" : "Pass — no penalty"}
            </AhButton>
          </div>
        </div>
      ) : (
        <p className="rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
          {lang === "ar" ? "الطرف صاحب الدور هو اللي يحدد تم أو تخطي." : "The target player controls Done or Pass."}
        </p>
      )}
    </Panel>
  );
}

function ScoreStrip({ runtime, lang }: { runtime: RemoteGameRuntimeV2; lang: Lang }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <ResultPoints label={lang === "ar" ? "اللاعب 1" : "Player 1"} value={numberValue(runtime.state, "scoreP1", 0)} />
      <ResultPoints label={lang === "ar" ? "اللاعب 2" : "Player 2"} value={numberValue(runtime.state, "scoreP2", 0)} />
    </div>
  );
}

function ProgressText({ runtime, lang }: { runtime: RemoteGameRuntimeV2; lang: Lang }) {
  const done = numberValue(runtime.state, "completedRounds", 0);
  const total = numberValue(runtime.state, "targetCount", 5);
  return <p className="text-xs text-muted-foreground">{lang === "ar" ? `الجولات: ${done} من ${total}` : `Rounds: ${done} of ${total}`}</p>;
}

function QuestionHeader({ prompt, lang, role }: { prompt: string; lang: Lang; role: "answer" | "guess" | "wait" | "wait_guess" }) {
  const roleText = role === "answer"
    ? (lang === "ar" ? "جاوب بشكل خاص" : "Answer privately")
    : role === "guess"
      ? (lang === "ar" ? "خمّن إجابة شريكك" : "Guess your partner's answer")
      : role === "wait_guess"
        ? (lang === "ar" ? "شريكك بيخمّن دلوقتي" : "Your partner is guessing")
        : (lang === "ar" ? "شريكك بيجاوب بشكل خاص" : "Your partner is answering privately");
  return <div className="space-y-2 text-center"><p className="text-xs font-semibold text-primary">{roleText}</p><p className="text-base font-bold leading-relaxed">{prompt}</p></div>;
}

function ResultPoints({ label, value }: { label: string; value: number }) {
  return <div className="rounded-xl border border-border bg-muted px-3 py-2 text-center"><p className="text-[11px] text-muted-foreground">{label}</p><p className="mt-1 font-bold">{value}</p></div>;
}

function winnerLine(runtime: RemoteGameRuntimeV2, lang: Lang) {
  const p1 = numberValue(runtime.state, "scoreP1", 0);
  const p2 = numberValue(runtime.state, "scoreP2", 0);
  if (p1 === p2) return lang === "ar" ? `تعادل ${p1} — ${p2}` : `Tie ${p1} — ${p2}`;
  const winner = p1 > p2 ? (lang === "ar" ? "اللاعب 1" : "Player 1") : (lang === "ar" ? "اللاعب 2" : "Player 2");
  return lang === "ar" ? `${winner} متقدم ${Math.max(p1,p2)} — ${Math.min(p1,p2)}` : `${winner} wins ${Math.max(p1,p2)} — ${Math.min(p1,p2)}`;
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

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function numberValue(value: JsonObject | null, key: string, fallback: number) {
  const raw = value?.[key];
  return typeof raw === "number" && Number.isFinite(raw) ? raw : fallback;
}

function ErrorText({ text }: { text: string }) {
  return <p className="text-xs text-destructive">{text}</p>;
}
