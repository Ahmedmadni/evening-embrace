import type { GameLevel } from "@/lib/game/types";
import { getTruthQuestionById, selectTruthQuestion, type TruthQuestion } from "@/lib/game/truth";
import type { RemoteGameRuntimeV2 } from "@/lib/remote/gameRuntimeV2";
import { getSupabaseClient } from "@/lib/supabase/client";

export type TruthActionResult = { error: string | null };

function textArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function levelFromState(state: Record<string, unknown>): GameLevel {
  const level = state["effectiveLevel"];
  return level === "hot" || level === "after_hours" ? level : "romantic";
}

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة في لعبة الصراحة. جرّب تاني.";
  if (/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. حدّث وجرب تاني.";
  if (message.includes("not your turn") || message.includes("not the target player")) return "الدور على الطرف التاني دلوقتي.";
  if (message.includes("truth exceeds mutual level")) return "السؤال ده أعلى من المستوى المتفق عليه الليلة.";
  if (message.includes("truth already used")) return "السؤال ده اتستخدم قبل كده. اختار سؤال تاني.";
  if (message.includes("truth not selected")) return "لازم تعتمدوا لعبة الصراحة من الطرفين الأول.";
  return "حصلت مشكلة في مزامنة لعبة الصراحة. جرّب تاني.";
}

async function rpc(fn: string, args: Record<string, unknown>): Promise<TruthActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: "اللعب الأونلاين غير متاح حاليًا." };
  const { error } = await supabase.rpc(fn, args);
  return { error: error ? friendlyError(error.message) : null };
}

export async function startRemoteTruthV2(
  sessionId: string,
  expectedSessionRevision: number,
  targetCount = 5,
) {
  return rpc("start_locked_remote_truth_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
    p_target_count: targetCount,
  });
}

export function pickTruthQuestionV2(runtime: RemoteGameRuntimeV2): TruthQuestion | null {
  return selectTruthQuestion(
    levelFromState(runtime.state),
    textArray(runtime.state["usedTruthIds"]),
  );
}

export function getTruthQuestionV2(id: string | null): TruthQuestion | null {
  return id ? getTruthQuestionById(id) ?? null : null;
}

export async function drawTruthV2(runtime: RemoteGameRuntimeV2, questionId: string) {
  return rpc("remote_truth_draw_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_question_id: questionId,
  });
}

export async function finishTruthV2(runtime: RemoteGameRuntimeV2, skipped: boolean) {
  return rpc("remote_truth_finish_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_skipped: skipped,
  });
}
