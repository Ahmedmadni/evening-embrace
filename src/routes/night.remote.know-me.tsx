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
  getRemotePreferencesStatus,
  type RemotePreferencesStatus,
} from "@/lib/remote/remotePreferences";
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
import type { KnowMeResult } from "@/lib/game/knowMe";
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
  const [displayResult, setDisplayResult] = useState<KnowMeResult | null>(null);
  const [preferences, setPreferences] = useState<RemotePreferencesStatus | null>(null);
  const [preferencesLoading, setPreferencesLoading] = useState(true);
  const [preferencesError, setPreferencesError] = useState<string | null>(null);
  const finalizing = useRef(false);

  useEffect(() => {
    if (couple?.partnerId && !session) void createOrResumeSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [couple?.partnerId, session]);

  useEffect(() => {
    if (!remoteAvailable || !user || !couple?.partnerId || !session) {
      setPreferencesLoading(false);
      return;
    }

    let active = true;
    setPreferencesLoading(true);
    void (async () => {
      const result = await getRemotePreferencesStatus();
      if (!active) return;
      setPreferences(result.status);
      setPreferencesError(result.error);
      setPreferencesLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [remoteAvailable, user, couple?.partnerId, session?.id]);

  const state = parseRemoteKnowMeState(session);
  const question = state ? getQuestionById(state.questionId) : undefined;
  const role = myRemoteRole(state, mySlot);

  // Reconstruct the result from durable inputs for both reveal and completed
  // states. The result is never trusted from/persisted by the client.
  useEffect(() => {
    if (!session || !state || !question) {
      setDisplayResult(null);
      return;
    }
    if ((state.status !== "reveal" && state.status !== "completed") || state.guess === undefined) {
      setDisplayResult(null);
      return;
    }

    let active = true;
    void (async () => {
      const { answer } = await fetchRevealedAnswer(session.id, state.roundId, state.answeringSlot);
      if (!active || answer === null) return;

      const result = computeRemoteResult(question, answer, state.guess!);

      setDisplayResult(result);

      if (state.status !== "reveal" || finalizing.current) return;
      finalizing.current = true;
      await finalizeRemoteKnowMeRound(session.id, session.revision, state.roundId);
      await refresh();
      finalizing.current = false;
    })();

    return () => {
      active = false;
    };
  }, [session, state, question, refresh]);

  if (!remoteAvailable || !user || !couple?.partnerId) {
    return (
      <Screen>
        <div className="pt-16">
          <EmptyState
            emoji="Brain"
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
  const sharedLevel = preferences?.effectiveLevel ?? null;
  const otherGameActive =
    session.current_game !== null &&
    session.current_game !== "know_me" &&
    !["completed", "passed", "cancelled"].includes(session.phase ?? "");

  // No Know Me round on this session yet: respect the active-game guard and
  // use the effective level computed from both private preference submissions.
  if (!state) {
    if (otherGameActive) {
      return (
        <Screen>
          <GameHeader title={t("know_me_title")} exitLabel={t("know_me_exit")} onExit={exit} />
          <div className="pt-12">
            <EmptyState
              emoji="⏳"
              title={lang === "ar" ? "في لعبة شغالة دلوقتي" : "Another remote game is active"}
              body={
                lang === "ar"
                  ? "كمّلوا الجولة الحالية الأول، وبعدها افتحوا اعرفني."
                  : "Finish the current remote round before starting Know Me."
              }
              action={
                <AhButton variant="outline" onClick={exit}>
                  {lang === "ar" ? "ارجع للعب عن بعد" : "Back to Remote Play"}
                </AhButton>
              }
            />
          </div>
        </Screen>
      );
    }

    if (preferencesLoading) {
      return (
        <Screen className="flex items-center justify-center">
          <p className="text-sm text-muted-foreground">{t("loading")}</p>
        </Screen>
      );
    }

    if (!preferences?.bothSubmitted || !sharedLevel) {
      return (
        <Screen>
          <GameHeader title={t("know_me_title")} exitLabel={t("know_me_exit")} onExit={exit} />
          <div className="pt-12">
            <EmptyState
              emoji="LockKeyhole"
              title={lang === "ar" ? "اختيارات السهرة الأول" : "Set tonight's preferences first"}
              body={
                lang === "ar"
                  ? "اعرفني عن بعد بيستخدم أقل مستوى مشترك بينكم، فكل طرف لازم يحفظ اختياراته الأول."
                  : "Remote Know Me uses your shared effective level, so both partners need to save their preferences first."
              }
              action={
                <AhButton variant="outline" onClick={exit}>
                  {lang === "ar" ? "ارجع لاختياراتنا" : "Back to Remote Play"}
                </AhButton>
              }
            />
          </div>
        </Screen>
      );
    }

    return (
      <Screen>
        <GameHeader title={t("know_me_title")} exitLabel={t("know_me_exit")} onExit={exit} />
        <div className="animate-rise flex min-h-[50vh] flex-col items-center justify-center gap-5 text-center">
          <p className="text-sm text-muted-foreground">{t("know_me_desc")}</p>
          {preferencesError ? (
            <p className="text-sm font-semibold text-destructive">{preferencesError}</p>
          ) : null}
          <AhButton
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const q = pickNextQuestion(sharedLevel, []);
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
              eyebrow={t("know_me_answer_label")}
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
            <QuestionCard eyebrow={t("know_me_guess_label")} prompt={prompt} type={question.type} category={question.category} />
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

        {(state.status === "reveal" || state.status === "completed") && !displayResult ? (
          <Panel className="text-center">
            <p className="text-sm text-muted-foreground">{t("loading")}</p>
          </Panel>
        ) : null}

        {state.status === "completed" && displayResult ? (
          <div className="space-y-4">
            <KnowMeResultCard
              correct={displayResult.correct}
              correctAnswer={displayResult.correctAnswerDisplay}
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
              guesserPoints={displayResult.guesserPoints}
              answererPoints={displayResult.answererPoints}
              speedBonus={displayResult.speedBonus}
              perfectMatch={displayResult.perfectMatch}
            />
            <AhButton
              block
              disabled={busy || preferencesLoading || !sharedLevel}
              onClick={async () => {
                if (!sharedLevel) return;
                setBusy(true);
                const usedIds = Array.from(new Set([...(state.usedQuestionIds ?? []), state.questionId]));
                const q = pickNextQuestion(sharedLevel, usedIds);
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
