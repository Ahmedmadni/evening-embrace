import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AhButton, EmptyState, Panel, Screen } from "@/components/afterhours/base";
import { GameHeader } from "@/components/afterhours/nav";
import {
  ChoiceGrid,
  KnowMeResult as KnowMeResultCard,
  QuestionCard,
  SecretAnswerInput,
  ThisOrThatChoice,
} from "@/components/afterhours/knowme";
import { useAuth } from "@/lib/auth/auth";
import { useCouple } from "@/lib/auth/couple";
import { useRemoteSession } from "@/lib/remote/remoteSession";
import {
  computeRemoteResult,
  fetchRevealedAnswer,
  finalizeRemoteKnowMeRound,
  getQuestionById,
  myRemoteRole,
  parseRemoteKnowMeState,
  pickNextQuestion,
  startRemoteKnowMeRound,
  submitRemoteKnowMeAnswer,
  submitRemoteKnowMeGuess,
} from "@/lib/remote/games/remoteKnowMe";
import { questionOptions } from "@/lib/game/questions";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/night/remote/know-me")({
  head: () => ({
    meta: [{ title: "اعرفني — اللعب عن بعد — AFTER HOURS" }],
  }),
  component: RemoteKnowMePage,
});

function RemoteKnowMePage() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { user, remoteAvailable } = useAuth();
  const { couple, partner } = useCouple();
  const { session, mySlot, createOrResumeSession, refresh } = useRemoteSession();

  const [draft, setDraft] = useState("");
  const [draftGuess, setDraftGuess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const finalizing = useRef(false);

  useEffect(() => {
    if (couple?.partnerId && !session) void createOrResumeSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [couple?.partnerId, session]);

  const state = parseRemoteKnowMeState(session);
  const question = state ? getQuestionById(state.questionId) : undefined;
  const role = myRemoteRole(state, mySlot);

  // Once both sides can see the reveal, compute-and-finalize is attempted
  // by whoever's client gets there first; the loser's write is rejected
  // by revision matching and simply refreshes to read the winner's result.
  useEffect(() => {
    if (!session || !state || !question) return;
    if (state.status !== "reveal" || finalizing.current) return;
    finalizing.current = true;
    void (async () => {
      const { answer } = await fetchRevealedAnswer(session.id, state.roundId, state.answeringSlot);
      if (answer === null || state.guess === undefined) {
        finalizing.current = false;
        return;
      }
      const result = computeRemoteResult(
        question,
        answer,
        state.guess,
        session.updated_at,
        session.updated_at,
      );
      await finalizeRemoteKnowMeRound(session.id, session.revision, state.roundId, result);
      await refresh();
      finalizing.current = false;
    })();
  }, [session, state, question, refresh]);

  if (!remoteAvailable || !user || !couple?.partnerId) {
    return (
      <Screen>
        <div className="pt-16">
          <EmptyState
            emoji="🧠"
            title={t("remote_know_me_cta")}
            body={t("couple_no_couple_body")}
            action={
              <Link to="/night/remote" className="text-sm font-semibold text-primary">
                {t("remote_lobby_title")}
              </Link>
            }
          />
        </div>
      </Screen>
    );
  }

  if (!session) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  const exit = () => navigate({ to: "/night/remote" });

  // No know_me round on this session yet: offer to start one.
  if (!state) {
    return (
      <Screen>
        <GameHeader title={t("know_me_title")} exitLabel={t("know_me_exit")} onExit={exit} />
        <div className="animate-rise flex min-h-[50vh] flex-col items-center justify-center gap-5 text-center">
          <p className="text-sm text-muted-foreground">{t("know_me_desc")}</p>
          <AhButton
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const q = pickNextQuestion("romantic", []);
              if (q) await startRemoteKnowMeRound(session.id, session.revision, q.id);
              await refresh();
              setBusy(false);
            }}
          >
            {t("remote_know_me_start")}
          </AhButton>
        </div>
      </Screen>
    );
  }

  if (!question) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("know_me_no_question")}</p>
      </Screen>
    );
  }

  const prompt = lang === "ar" ? question.promptAr : question.promptEn;

  return (
    <Screen>
      <GameHeader title={t("know_me_title")} exitLabel={t("know_me_exit")} onExit={exit} />
      <div className="space-y-5">
        {role === "answering" ? (
          <div className="space-y-4">
            <QuestionCard
              eyebrow={`🔒 ${t("know_me_answer_label")}`}
              prompt={prompt}
              type={question.type}
              category={question.category}
            />
            {question.type === "free_answer" ? (
              <SecretAnswerInput
                value={draft}
                onChange={setDraft}
                placeholder={t("know_me_answer_placeholder")}
              />
            ) : question.type === "this_or_that" ? (
              <ThisOrThatChoice
                options={questionOptions(question, lang) as [string, string]}
                selected={draft || null}
                onSelect={setDraft}
              />
            ) : (
              <ChoiceGrid
                options={questionOptions(question, lang)}
                selected={draft || null}
                onSelect={setDraft}
              />
            )}
            <AhButton
              block
              disabled={draft.trim().length === 0 || busy}
              onClick={async () => {
                setBusy(true);
                await submitRemoteKnowMeAnswer(
                  session.id,
                  session.revision,
                  state.roundId,
                  question,
                  draft.trim(),
                  lang,
                );
                setDraft("");
                await refresh();
                setBusy(false);
              }}
            >
              {t("know_me_save_answer")}
            </AhButton>
          </div>
        ) : null}

        {role === "guessing" && state.generatedOptions ? (
          <div className="space-y-4">
            <QuestionCard
              eyebrow="🔓"
              prompt={prompt}
              type={question.type}
              category={question.category}
            />
            {question.type === "this_or_that" ? (
              <ThisOrThatChoice
                options={state.generatedOptions as [string, string]}
                selected={draftGuess}
                onSelect={setDraftGuess}
              />
            ) : (
              <ChoiceGrid
                options={state.generatedOptions}
                selected={draftGuess}
                onSelect={setDraftGuess}
              />
            )}
            <AhButton
              block
              disabled={draftGuess === null || busy}
              onClick={async () => {
                if (!draftGuess) return;
                setBusy(true);
                await submitRemoteKnowMeGuess(
                  session.id,
                  session.revision,
                  state.roundId,
                  draftGuess,
                );
                setDraftGuess(null);
                await refresh();
                setBusy(false);
              }}
            >
              {t("know_me_confirm_guess")}
            </AhButton>
          </div>
        ) : null}

        {role === "waiting" && state.status === "answering" ? (
          <Panel className="text-center">
            <p className="text-sm text-muted-foreground">{t("remote_know_me_waiting_answer")}</p>
          </Panel>
        ) : null}

        {role === "waiting" && state.status === "waiting_guess" ? (
          <Panel className="text-center">
            <p className="text-sm text-muted-foreground">{t("remote_know_me_waiting_guess")}</p>
          </Panel>
        ) : null}

        {state.status === "reveal" && !state.result ? (
          <Panel className="text-center">
            <p className="text-sm text-muted-foreground">{t("loading")}</p>
          </Panel>
        ) : null}

        {state.status === "completed" && state.result ? (
          <div className="space-y-4">
            <KnowMeResultCard
              correct={state.result.correct}
              correctAnswer={state.result.correctAnswerDisplay}
              revealed
              guesserName={
                mySlot === state.guessingSlot
                  ? t("know_me_answer_label")
                  : partner?.displayName || ""
              }
              answererName={
                mySlot === state.answeringSlot
                  ? t("know_me_answer_label")
                  : partner?.displayName || ""
              }
              guesserPoints={state.result.guesserPoints}
              answererPoints={state.result.answererPoints}
              speedBonus={state.result.speedBonus}
              perfectMatch={state.result.perfectMatch}
            />
            <AhButton
              block
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const usedIds = state.usedQuestionIds ?? [];
                const q = pickNextQuestion("romantic", usedIds);
                if (q) await startRemoteKnowMeRound(session.id, session.revision, q.id);
                await refresh();
                setBusy(false);
              }}
            >
              {t("know_me_play_again")}
            </AhButton>
            <AhButton variant="outline" size="md" block onClick={exit}>
              {t("know_me_back_to_hub")}
            </AhButton>
          </div>
        ) : null}
      </div>
    </Screen>
  );
}
