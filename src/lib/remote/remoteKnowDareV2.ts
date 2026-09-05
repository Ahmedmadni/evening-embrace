import { buildOptionsForRound } from "@/lib/game/knowMe";
import {
  getQuestionById,
  pickWeightedType,
  questionOptions,
  selectQuestion,
  type Question,
} from "@/lib/game/questions";
import { getDareById, selectDare, type DareCard } from "@/lib/game/dares";
import type { GameLevel } from "@/lib/game/types";
import type { RemoteGameRuntimeV2 } from "@/lib/remote/gameRuntimeV2";
import { getSupabaseClient } from "@/lib/supabase/client";

export type R8BActionResult = { error: string | null };

function textArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function levelFromState(state: Record<string, unknown>): GameLevel {
  const value = state["effectiveLevel"];
  return value === "hot" || value === "after_hours" ? value : "romantic";
}

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة في الجولة. جرّب تاني.";
  if (/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. حدّث الجولة وجرب تاني.";
  if (message.includes("not your turn") || message.includes("not the target player")) return "الدور على الطرف التاني دلوقتي.";
  if (message.includes("question exceeds mutual level") || message.includes("dare exceeds mutual level")) return "الكارت ده أعلى من المستوى المتفق عليه الليلة.";
  if (message.includes("dare not allowed by mutual preferences")) return "التحديات مش متاحة حسب اختياراتكم المشتركة.";
  if (message.includes("already used")) return "الكارت ده اتستخدم قبل كده. اختار واحد تاني.";
  if (message.includes("redraw already used")) return "استخدمت تغيير الكارت المتاح للجولة دي.";
  return "حصلت مشكلة في مزامنة الجولة. جرّب تاني.";
}

async function rpc(fn: string, args: Record<string, unknown>): Promise<R8BActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: "اللعب الأونلاين غير متاح حاليًا." };
  const { error } = await supabase.rpc(fn, args);
  return { error: error ? friendlyError(error.message) : null };
}

export async function startRemoteKnowDareV2(
  sessionId: string,
  expectedSessionRevision: number,
  targetCount = 5,
) {
  return rpc("start_locked_remote_know_dare_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
    p_target_count: targetCount,
  });
}

export function pickKnowMeQuestionV2(runtime: RemoteGameRuntimeV2): Question | null {
  const used = textArray(runtime.state["usedQuestionIds"]);
  const level = levelFromState(runtime.state);
  const type = pickWeightedType();
  return selectQuestion({ level, excludedIds: used, type })
    ?? selectQuestion({ level, excludedIds: used });
}

export function getKnowMeQuestionV2(id: string | null): Question | null {
  return id ? getQuestionById(id) ?? null : null;
}

export function getKnowMeAnswerChoicesV2(question: Question, lang: "ar" | "en") {
  return questionOptions(question, lang);
}

export function buildKnowMeGuessOptionsV2(question: Question, answer: string, lang: "ar" | "en") {
  return buildOptionsForRound(question, answer, lang);
}

export async function startKnowMeRoundV2(runtime: RemoteGameRuntimeV2, questionId: string) {
  return rpc("remote_know_me_start_round_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_question_id: questionId,
  });
}

export async function submitKnowMeAnswerV2(
  runtime: RemoteGameRuntimeV2,
  roundId: string,
  answer: string,
  generatedOptions: string[],
) {
  return rpc("remote_know_me_submit_answer_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_round_id: roundId,
    p_answer: answer,
    p_generated_options: generatedOptions,
  });
}

export async function submitKnowMeGuessV2(runtime: RemoteGameRuntimeV2, roundId: string, guess: string) {
  return rpc("remote_know_me_submit_guess_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_round_id: roundId,
    p_guess: guess,
  });
}

export async function advanceKnowMeV2(runtime: RemoteGameRuntimeV2, roundId: string, skip = false) {
  return rpc("remote_know_me_advance_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_round_id: roundId,
    p_skip: skip,
  });
}

export function pickDareV2(runtime: RemoteGameRuntimeV2, extraExcluded: string[] = []): DareCard | null {
  const used = [...textArray(runtime.state["usedDareIds"]), ...extraExcluded];
  const mutual = textArray(runtime.state["mutualIds"]);
  return selectDare({
    level: levelFromState(runtime.state),
    mutualPreferenceIds: mutual,
    excludedIds: Array.from(new Set(used)),
  });
}

export function getDareV2(id: string | null): DareCard | null {
  return id ? getDareById(id) ?? null : null;
}

export async function drawDareV2(runtime: RemoteGameRuntimeV2, dareId: string) {
  return rpc("remote_dare_draw_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_dare_id: dareId,
  });
}

export async function redrawDareV2(runtime: RemoteGameRuntimeV2, dareId: string) {
  return rpc("remote_dare_redraw_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_dare_id: dareId,
  });
}

export async function finishDareV2(runtime: RemoteGameRuntimeV2, completed: boolean) {
  return rpc("remote_dare_finish_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_completed: completed,
  });
}
