import { getSupabaseClient } from "@/lib/supabase/client";
import type { RemoteGameSession } from "@/lib/remote/remoteSession";
import { buildOptionsForRound, computeResult, type KnowMeResult } from "@/lib/game/knowMe";
import {
  getQuestionById,
  pickWeightedType,
  selectQuestion,
  type Question,
} from "@/lib/game/questions";
import type { GameLevel, PlayerSlot } from "@/lib/game/types";

/**
 * Adapter over the existing pure Know Me engine (src/lib/game/knowMe.ts,
 * src/lib/game/questions.ts) for remote play. No rules/scoring are
 * reimplemented here — this module only translates remote_game_sessions
 * state <-> the same shapes local same-phone Know Me already uses.
 */

export type RemoteKnowMeStatus = "answering" | "waiting_guess" | "reveal" | "completed";

export interface RemoteKnowMeState {
  version: 1;
  game: "know_me";
  roundId: string;
  status: RemoteKnowMeStatus;
  answeringSlot: PlayerSlot;
  guessingSlot: PlayerSlot;
  questionId: string;
  usedQuestionIds?: string[];
  generatedOptions?: string[];
  guess?: string;
}

export function parseRemoteKnowMeState(
  session: RemoteGameSession | null,
): RemoteKnowMeState | null {
  if (!session || session.current_game !== "know_me") return null;
  const s = session.state as Partial<RemoteKnowMeState>;
  if (!s.roundId || !s.status || !s.answeringSlot || !s.guessingSlot || !s.questionId) return null;
  return s as RemoteKnowMeState;
}

export function myRemoteRole(
  state: RemoteKnowMeState | null,
  mySlot: PlayerSlot | null,
): "answering" | "guessing" | "waiting" | "none" {
  if (!state || !mySlot) return "none";
  if (state.status === "answering") return mySlot === state.answeringSlot ? "answering" : "waiting";
  if (state.status === "waiting_guess")
    return mySlot === state.guessingSlot ? "guessing" : "waiting";
  return "waiting";
}

async function callRpc<T>(
  fn: string,
  args: Record<string, unknown>,
): Promise<{ data: T | null; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { data: null, error: "remote_error" };
  const { data, error } = await supabase.rpc(fn, args).maybeSingle<T>();
  if (error) return { data: null, error: error.message };
  return { data: data ?? null, error: null };
}

export function pickNextQuestion(level: GameLevel, usedQuestionIds: string[]): Question | null {
  const type = pickWeightedType();
  return (
    selectQuestion({ level, excludedIds: usedQuestionIds, type }) ??
    selectQuestion({ level, excludedIds: usedQuestionIds })
  );
}

export async function startRemoteKnowMeRound(
  sessionId: string,
  expectedRevision: number,
  questionId: string,
) {
  return callRpc<RemoteGameSession>("start_remote_know_me_round", {
    p_session_id: sessionId,
    p_expected_revision: expectedRevision,
    p_question_id: questionId,
  });
}

/** Builds the guess options exactly like local play, then submits the private answer + public options. */
export async function submitRemoteKnowMeAnswer(
  sessionId: string,
  expectedRevision: number,
  roundId: string,
  question: Question,
  answer: string,
  lang: "ar" | "en",
) {
  const options = buildOptionsForRound(question, answer, lang);
  return callRpc<RemoteGameSession>("submit_remote_know_me_answer", {
    p_session_id: sessionId,
    p_expected_revision: expectedRevision,
    p_round_id: roundId,
    p_answer: answer,
    p_generated_options: options,
  });
}

export async function submitRemoteKnowMeGuess(
  sessionId: string,
  expectedRevision: number,
  roundId: string,
  guess: string,
) {
  return callRpc<RemoteGameSession>("submit_remote_know_me_guess", {
    p_session_id: sessionId,
    p_expected_revision: expectedRevision,
    p_round_id: roundId,
    p_guess: guess,
  });
}

/** Readable only once revealed=true (or by its own owner) — enforced by RLS, not by this call. */
export async function fetchRevealedAnswer(
  sessionId: string,
  roundId: string,
  answeringSlot: PlayerSlot,
): Promise<{ answer: string | null; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { answer: null, error: "remote_error" };
  const { data, error } = await supabase
    .from("remote_private_game_data")
    .select("payload")
    .eq("session_id", sessionId)
    .eq("round_id", roundId)
    .eq("owner_slot", answeringSlot)
    .maybeSingle<{ payload: { answer: string } }>();
  if (error) return { answer: null, error: error.message };
  return { answer: data?.payload?.answer ?? null, error: null };
}

/**
 * Reuses the existing computeResult() against the real answer fetched from
 * the private table. Remote Know Me does not yet persist durable guess timing,
 * so timing fields are intentionally null and the speed bonus stays disabled.
 */
export function computeRemoteResult(
  question: Question,
  answer: string,
  guess: string,
): KnowMeResult {
  const now = new Date().toISOString();
  return computeResult(
    {
      id: "",
      gameSessionId: "",
      source: "standalone",
      questionId: question.id,
      answeringPlayerId: "player1",
      guessingPlayerId: "player2",
      answer,
      generatedOptions: null,
      selectedGuess: guess,
      status: "result",
      awardedPoints: {},
      rewardCommitted: false,
      guessStartedAt: null,
      guessSubmittedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    question,
  );
}

export async function finalizeRemoteKnowMeRound(
  sessionId: string,
  expectedRevision: number,
  roundId: string,
) {
  return callRpc<RemoteGameSession>("finalize_remote_know_me_round", {
    p_session_id: sessionId,
    p_expected_revision: expectedRevision,
    p_round_id: roundId,
  });
}

export { getQuestionById };
