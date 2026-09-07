import { localPlayStorage } from "@/lib/game/localPlayStorage";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Check } from "lucide-react";
import {
  AhButton,
  ConfirmDialog,
  EmptyState,
  Screen,
  ScreenHeader,
} from "@/components/afterhours/base";
import { GameHeader } from "@/components/afterhours/nav";
import { PassPhoneScreen } from "@/components/afterhours/game";
import {
  ChoiceGrid,
  KnowMeProgress,
  KnowMeResult,
  QuestionCard,
  SecretAnswerInput,
  ThisOrThatChoice,
} from "@/components/afterhours/knowme";
import {
  BOARD_STORAGE_KEY,
  normalizeBoardState,
  resumeBoardAfterMiniGame,
  type BoardState,
} from "@/lib/game/board";
import {
  computeResult,
  buildOptionsForRound,
  loadKnowMeState,
  saveKnowMeState,
  startRound,
  type KnowMeSessionState,
} from "@/lib/game/knowMe";
import { reportDirectorRoundResult } from "@/lib/game/directorReturn";
import { getQuestionById, questionOptions, type Question } from "@/lib/game/questions";
import { useStore } from "@/lib/game/store";
import { useI18n } from "@/lib/i18n";
import type { PlayerSlot } from "@/lib/game/types";

export const Route = createFileRoute("/night/know-me")({
  validateSearch: (search: Record<string, unknown>) => ({
    source: search["source"] === "board" ? ("board" as const) : ("standalone" as const),
    returnTo: (search["returnTo"] === "/night/play" ? "/night/play" : "/night") as
      "/night" | "/night/play",
    player: (search["player"] === "player1" || search["player"] === "player2"
      ? search["player"]
      : null) as PlayerSlot | null,
  }),
  head: () => ({
    meta: [
      { title: "Know Me — AFTER HOURS" },
      { name: "description", content: "هل تعرف حقًا ما سيختاره شريكك؟" },
      { property: "og:title", content: "Know Me — AFTER HOURS" },
      { property: "og:description", content: "سؤال سرّي، تخمين، ونقاط." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: KnowMeRoute,
});

function loadBoard(sessionId: string): BoardState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localPlayStorage.getItem(BOARD_STORAGE_KEY);
    if (!raw) return null;
    return normalizeBoardState(JSON.parse(raw), sessionId);
  } catch {
    return null;
  }
}

function saveBoard(board: BoardState) {
  try {
    localPlayStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(board));
  } catch {
    /* storage unavailable */
  }
}

function KnowMeRoute() {
  const { source, returnTo, player } = Route.useSearch();
  const { state, hydrated, addPoints } = useStore();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { session, players, settings } = state;

  const [km, setKm] = useState<KnowMeSessionState | null>(null);
  const [invalidReason, setInvalidReason] = useState<"no_question" | "board_not_pending" | null>(
    null,
  );
  const [draft, setDraft] = useState("");
  const [draftGuess, setDraftGuess] = useState<string | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);

  const buzz = useCallback(
    (ms: number) => {
      if (!settings.haptics) return;
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(ms);
    },
    [settings.haptics],
  );

  const beginFreshRound = useCallback(
    (base: KnowMeSessionState) => {
      if (!session) return;
      const level = session.game_level ?? "romantic";
      let answeringSlot: PlayerSlot;
      if (source === "board") {
        const board = loadBoard(session.id);
        if (!board || !board.pendingMiniGame) {
          setInvalidReason("board_not_pending");
          setKm(base);
          return;
        }
        answeringSlot = board.pendingMiniGame.triggeredByPlayerId;
      } else {
        // Director-launched rounds: the answering player is the Director's
        // chosen player for this round, validated against the session's
        // actual player roster. Standalone alternation is unchanged.
        const directorPlayer =
          returnTo === "/night/play" && player && players?.[player] ? player : null;
        answeringSlot =
          directorPlayer ?? (base.standaloneRoundNumber % 2 === 1 ? "player1" : "player2");
      }
      const started = startRound(session.id, source, answeringSlot, level, base.usedQuestionIds);
      if (!started) {
        setInvalidReason("no_question");
        setKm(base);
        return;
      }
      setInvalidReason(null);
      setKm({ ...base, round: started.round });
    },
    [session, source, returnTo, player, players],
  );

  // Load or start a round for the current session.
  useEffect(() => {
    if (!hydrated || !session || km) return;
    const loaded = loadKnowMeState(session.id);
    if (
      loaded.round &&
      loaded.round.status !== "completed" &&
      getQuestionById(loaded.round.questionId)
    ) {
      setKm(loaded);
      return;
    }
    beginFreshRound(loaded);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, session?.id, km]);

  // Persist on every change (resume works after reload).
  useEffect(() => {
    if (!km) return;
    saveKnowMeState(km);
  }, [km]);

  const round = km?.round ?? null;
  const question: Question | undefined = round ? getQuestionById(round.questionId) : undefined;

  const finishRound = useCallback(
    (currentKm: KnowMeSessionState, questionId: string): KnowMeSessionState => ({
      ...currentKm,
      usedQuestionIds: currentKm.usedQuestionIds.includes(questionId)
        ? currentKm.usedQuestionIds
        : [...currentKm.usedQuestionIds, questionId],
      round: null,
    }),
    [],
  );

  const saveAnswer = useCallback(() => {
    if (!km || !round || draft.trim().length === 0) return;
    const now = new Date().toISOString();
    setKm({
      ...km,
      round: { ...round, answer: draft.trim(), status: "pass_phone", updatedAt: now },
    });
    setDraft("");
  }, [km, round, draft]);

  const startGuessing = useCallback(() => {
    if (!km || !round || !question) return;
    const now = new Date().toISOString();
    const options =
      round.generatedOptions ?? buildOptionsForRound(question, round.answer ?? "", lang);
    setKm({
      ...km,
      round: {
        ...round,
        generatedOptions: options,
        status: "guessing",
        guessStartedAt: round.guessStartedAt ?? now,
        updatedAt: now,
      },
    });
    setDraftGuess(null);
  }, [km, round, question, lang]);

  const confirmGuess = useCallback(() => {
    if (!km || !round || !question || draftGuess === null) return;
    const now = new Date().toISOString();
    const submittedRound = { ...round, selectedGuess: draftGuess, guessSubmittedAt: now };
    const result = computeResult(submittedRound, question);

    if (!round.rewardCommitted) {
      if (result.guesserPoints > 0) addPoints(round.guessingPlayerId, result.guesserPoints);
      if (result.answererPoints > 0) addPoints(round.answeringPlayerId, result.answererPoints);
      buzz(result.correct ? 40 : 15);
    }

    setKm({
      ...km,
      round: {
        ...submittedRound,
        status: "result",
        rewardCommitted: true,
        awardedPoints: {
          [round.guessingPlayerId]: result.guesserPoints,
          [round.answeringPlayerId]: result.answererPoints,
        },
        updatedAt: now,
      },
    });
  }, [km, round, question, draftGuess, addPoints, buzz]);

  const continueToBoard = useCallback(() => {
    if (!km || !round || !session) return;
    const board = loadBoard(session.id);
    if (board?.pendingMiniGame) {
      saveBoard(resumeBoardAfterMiniGame(board));
    }
    setKm(finishRound(km, round.questionId));
    navigate({ to: "/night/board", search: { source: "standalone", returnTo: "/night" } });
  }, [km, round, session, finishRound, navigate]);

  const playAgain = useCallback(() => {
    if (!km || !round) return;
    const advanced = finishRound(km, round.questionId);
    beginFreshRound({
      ...advanced,
      standaloneRoundNumber: advanced.standaloneRoundNumber + 1,
    });
  }, [km, round, finishRound, beginFreshRound]);

  const backToHub = useCallback(() => {
    if (km && round) setKm(finishRound(km, round.questionId));
    if (returnTo === "/night/play" && session) {
      reportDirectorRoundResult(session.id, { gameType: "know_me", completed: true });
    }
    navigate({ to: returnTo });
  }, [km, round, finishRound, navigate, returnTo, session]);

  /* ------------------------------------------------------------- guards */

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  if (!session || !players) {
    return (
      <Screen>
        <div className="pt-16">
          <EmptyState
            emoji="Brain"
            title={t("no_session")}
            body={t("no_session_sub")}
            action={
              <AhButton className="mt-2" onClick={() => navigate({ to: "/night/setup" })}>
                {t("start_new_night")}
              </AhButton>
            }
          />
        </div>
      </Screen>
    );
  }

  if (!km) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  if (invalidReason || !round || !question) {
    const reason = invalidReason ?? "no_question";
    return (
      <Screen>
        <div className="pt-16">
          <EmptyState
            emoji="CircleHelp"
            title={t("know_me_recovery_title")}
            body={t(
              reason === "board_not_pending"
                ? "know_me_recovery_board_not_pending"
                : "know_me_no_question",
            )}
            action={
              <div className="flex w-full flex-col gap-2">
                {reason === "no_question" ? (
                  <AhButton onClick={() => beginFreshRound(km)}>
                    {t("know_me_recovery_new")}
                  </AhButton>
                ) : null}
                <AhButton
                  variant="outline"
                  size="md"
                  onClick={() => navigate({ to: source === "board" ? "/night/board" : returnTo })}
                >
                  {t("know_me_recovery_back")}
                </AhButton>
              </div>
            }
          />
        </div>
      </Screen>
    );
  }

  const answeringPlayer = players[round.answeringPlayerId];
  const guessingPlayer = players[round.guessingPlayerId];
  const prompt = lang === "ar" ? question.promptAr : question.promptEn;

  const exitConfirm = () => setConfirmExit(true);
  const exitNow = () => navigate({ to: source === "board" ? "/night/board" : returnTo });

  return (
    <>
      <Screen>
        <GameHeader title={t("know_me_title")} exitLabel={t("know_me_exit")} onExit={exitConfirm} />

        <div className="space-y-5">
          {source === "standalone" ? <KnowMeProgress round={km.standaloneRoundNumber} /> : null}

          {round.status === "intro" ? (
            <div className="animate-rise flex min-h-[60vh] flex-col items-center justify-center gap-5 text-center">
              <ScreenHeader
                eyebrow="خاص"
                title={t("know_me_your_turn").replace("{name}", answeringPlayer.name)}
                subtitle={t("know_me_secret_instruction")}
              />
              <AhButton
                onClick={() =>
                  setKm({
                    ...km,
                    round: { ...round, status: "answering", updatedAt: new Date().toISOString() },
                  })
                }
              >
                {t("know_me_begin")}
              </AhButton>
            </div>
          ) : null}

          {round.status === "answering" ? (
            <div className="space-y-4">
              <QuestionCard
                eyebrow={answeringPlayer.name}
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
              <AhButton block disabled={draft.trim().length === 0} onClick={saveAnswer}>
                {t("know_me_save_answer")}
              </AhButton>
            </div>
          ) : null}

          {round.status === "pass_phone" ? (
            <div className="space-y-3">
              <p className="text-center text-sm font-semibold text-success">
                <Check className="size-4" aria-hidden /> {t("know_me_answer_saved")}
              </p>
              <PassPhoneScreen player={guessingPlayer} onReady={startGuessing} />
            </div>
          ) : null}

          {round.status === "guessing" && round.generatedOptions ? (
            <div className="space-y-4">
              <QuestionCard
                eyebrow={guessingPlayer.name}
                prompt={`${t("know_me_guess_title").replace("{name}", answeringPlayer.name)}`}
                type={question.type}
                category={question.category}
              />
              <p className="text-center text-sm font-semibold text-muted-foreground">{prompt}</p>
              {question.type === "this_or_that" ? (
                <ThisOrThatChoice
                  options={round.generatedOptions as [string, string]}
                  selected={draftGuess}
                  onSelect={setDraftGuess}
                />
              ) : (
                <ChoiceGrid
                  options={round.generatedOptions}
                  selected={draftGuess}
                  onSelect={setDraftGuess}
                />
              )}
              <AhButton block disabled={draftGuess === null} onClick={confirmGuess}>
                {t("know_me_confirm_guess")}
              </AhButton>
            </div>
          ) : null}

          {round.status === "result"
            ? (() => {
                const result = computeResult(round, question);
                return (
                  <div className="space-y-4">
                    <KnowMeResult
                      correct={result.correct}
                      correctAnswer={result.correctAnswerDisplay}
                      revealed={round.status === "result"}
                      guesserName={guessingPlayer.name}
                      answererName={answeringPlayer.name}
                      guesserPoints={result.guesserPoints}
                      answererPoints={result.answererPoints}
                      speedBonus={result.speedBonus}
                      perfectMatch={result.perfectMatch}
                    />
                    {source === "board" ? (
                      <AhButton block onClick={continueToBoard}>
                        {t("know_me_continue_to_board")}
                      </AhButton>
                    ) : returnTo === "/night/play" ? (
                      <AhButton block onClick={backToHub}>
                        {t("director_back_to_director")}
                      </AhButton>
                    ) : (
                      <div className="grid gap-2">
                        <AhButton block onClick={playAgain}>
                          {t("know_me_play_again")}
                        </AhButton>
                        <AhButton variant="outline" size="md" block onClick={backToHub}>
                          {t("know_me_back_to_hub")}
                        </AhButton>
                      </div>
                    )}
                  </div>
                );
              })()
            : null}
        </div>
      </Screen>

      <ConfirmDialog
        open={confirmExit}
        onOpenChange={setConfirmExit}
        title={t("know_me_exit_confirm")}
        body={t("know_me_exit_body")}
        confirmLabel={t("know_me_exit")}
        destructive
        onConfirm={exitNow}
      />
    </>
  );
}
