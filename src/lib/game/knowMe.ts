import { localPlayStorage } from "./localPlayStorage";
import type { PlayerSlot } from "./types";
import {
  buildGuessOptions,
  normalizeAnswer,
  pickWeightedType,
  questionOptions,
  selectQuestion,
  type Question,
  type QuestionType,
} from "./questions";
import type { GameLevel } from "./types";

/**
 * KNOW ME — round state machine, scoring and local persistence.
 * No React: the route owns effects/storage wiring, this module stays pure.
 */

export type KnowMeSource = "board" | "standalone";

export type KnowMeStatus =
  "intro" | "answering" | "locked" | "pass_phone" | "guessing" | "result" | "completed";

export interface KnowMeRoundState {
  id: string;
  gameSessionId: string;
  source: KnowMeSource;
  questionId: string;
  answeringPlayerId: PlayerSlot;
  guessingPlayerId: PlayerSlot;
  /** Secret — never rendered until the result screen. */
  answer: string | null;
  /** Shuffled options shown to the guesser (fixed once generated). */
  generatedOptions: string[] | null;
  selectedGuess: string | null;
  status: KnowMeStatus;
  awardedPoints: Partial<Record<PlayerSlot, number>>;
  rewardCommitted: boolean;
  guessStartedAt: string | null;
  guessSubmittedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface KnowMeSessionState {
  version: 1;
  gameSessionId: string;
  usedQuestionIds: string[];
  standaloneRoundNumber: number;
  round: KnowMeRoundState | null;
}

export const KNOW_ME_STORAGE_KEY = "after-hours:know-me:v1";

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

export function createEmptySessionState(gameSessionId: string): KnowMeSessionState {
  return {
    version: 1,
    gameSessionId,
    usedQuestionIds: [],
    standaloneRoundNumber: 1,
    round: null,
  };
}

export function loadKnowMeState(gameSessionId: string): KnowMeSessionState {
  if (typeof window === "undefined") return createEmptySessionState(gameSessionId);
  try {
    const raw = localPlayStorage.getItem(KNOW_ME_STORAGE_KEY);
    if (!raw) return createEmptySessionState(gameSessionId);
    const parsed = JSON.parse(raw) as Partial<KnowMeSessionState>;
    if (parsed.gameSessionId !== gameSessionId) return createEmptySessionState(gameSessionId);
    return {
      version: 1,
      gameSessionId,
      usedQuestionIds: Array.isArray(parsed.usedQuestionIds) ? parsed.usedQuestionIds : [],
      standaloneRoundNumber:
        typeof parsed.standaloneRoundNumber === "number" ? parsed.standaloneRoundNumber : 1,
      round: parsed.round ?? null,
    };
  } catch {
    return createEmptySessionState(gameSessionId);
  }
}

export function saveKnowMeState(state: KnowMeSessionState) {
  if (typeof window === "undefined") return;
  try {
    localPlayStorage.setItem(KNOW_ME_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable — round stays in memory */
  }
}

export function other(slot: PlayerSlot): PlayerSlot {
  return slot === "player1" ? "player2" : "player1";
}

/** Starts a fresh round: picks a question, excludes recently used ones. */
export function startRound(
  gameSessionId: string,
  source: KnowMeSource,
  answeringPlayerId: PlayerSlot,
  level: GameLevel,
  usedQuestionIds: string[],
  preferredType?: QuestionType,
): { round: KnowMeRoundState; question: Question } | null {
  const type = preferredType ?? pickWeightedType();
  const question =
    selectQuestion({ level, excludedIds: usedQuestionIds, type }) ??
    selectQuestion({ level, excludedIds: usedQuestionIds });
  if (!question) return null;

  const now = new Date().toISOString();
  const round: KnowMeRoundState = {
    id: uid(),
    gameSessionId,
    source,
    questionId: question.id,
    answeringPlayerId,
    guessingPlayerId: other(answeringPlayerId),
    answer: null,
    generatedOptions: null,
    selectedGuess: null,
    status: "intro",
    awardedPoints: {},
    rewardCommitted: false,
    guessStartedAt: null,
    guessSubmittedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  return { round, question };
}

/** Builds the option grid shown to the guesser, once the secret answer is locked. */
export function buildOptionsForRound(
  question: Question,
  answer: string,
  lang: "ar" | "en",
): string[] {
  if (question.type === "free_answer") return buildGuessOptions(question, answer, lang);
  // preference_choice / this_or_that: the fixed option set itself, shuffled.
  const options = questionOptions(question, lang);
  const copy = options.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as string, copy[i] as string];
  }
  return copy;
}

/* ------------------------------------------------------------------ scoring */

export const CORRECT_GUESS_POINTS = 40;
export const WRONG_GUESS_ANSWERER_POINTS = 20;
export const PERFECT_MATCH_BONUS = 10;
export const SPEED_BONUS_POINTS = 10;
export const SPEED_BONUS_MS = 5000;

export interface KnowMeResult {
  correct: boolean;
  correctAnswerDisplay: string;
  speedBonus: boolean;
  perfectMatch: boolean;
  guesserPoints: number;
  answererPoints: number;
}

function isCorrectGuess(question: Question, answer: string, guess: string): boolean {
  if (question.type === "free_answer") {
    return normalizeAnswer(guess) === normalizeAnswer(answer);
  }
  return guess === answer;
}

export function computeResult(round: KnowMeRoundState, question: Question): KnowMeResult {
  const answer = round.answer ?? "";
  const guess = round.selectedGuess ?? "";
  const correct = isCorrectGuess(question, answer, guess);

  let speedBonus = false;
  if (correct && round.guessStartedAt && round.guessSubmittedAt) {
    const elapsed =
      new Date(round.guessSubmittedAt).getTime() - new Date(round.guessStartedAt).getTime();
    speedBonus = Number.isFinite(elapsed) && elapsed >= 0 && elapsed <= SPEED_BONUS_MS;
  }

  // "Perfect match" only makes sense for a fixed-choice question: both
  // players' selections lining up on the same predefined option.
  const perfectMatch = correct && question.type !== "free_answer";

  let guesserPoints = 0;
  let answererPoints = 0;
  if (correct) {
    guesserPoints += CORRECT_GUESS_POINTS;
    if (speedBonus) guesserPoints += SPEED_BONUS_POINTS;
    if (perfectMatch) {
      guesserPoints += PERFECT_MATCH_BONUS;
      answererPoints += PERFECT_MATCH_BONUS;
    }
  } else {
    answererPoints += WRONG_GUESS_ANSWERER_POINTS;
  }

  return {
    correct,
    correctAnswerDisplay: answer,
    speedBonus,
    perfectMatch,
    guesserPoints,
    answererPoints,
  };
}
