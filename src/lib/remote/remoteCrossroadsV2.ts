import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

export type CrossroadsPlayerSlot = "player1" | "player2";
export type CrossroadsChoice = "path_a" | "path_b" | "soft_pass";

export type CrossroadsRuntime = {
  sessionId: string;
  sessionRevision: number;
  runtimeRevision: number;
  status: "active" | "completed";
  mySlot: CrossroadsPlayerSlot;
  currentTurn: CrossroadsPlayerSlot | null;
  state: Record<string, unknown>;
};

export type CrossroadsChoiceStatus = {
  choiceKey: string;
  chapter: number;
  myLocked: boolean;
  partnerLocked: boolean;
  bothLocked: boolean;
  resolved: boolean;
};

type ActionResult = { runtime: CrossroadsRuntime | null; error: string | null };

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function normalizeRuntime(value: unknown): CrossroadsRuntime | null {
  const raw = asObject(value);
  if (!raw || raw["gameId"] !== "crossroads") return null;
  const mySlot = raw["mySlot"];
  const currentTurn = raw["currentTurn"];
  const status = raw["status"];
  if (
    typeof raw["sessionId"] !== "string"
    || (mySlot !== "player1" && mySlot !== "player2")
    || (currentTurn !== null && currentTurn !== "player1" && currentTurn !== "player2")
    || (status !== "active" && status !== "completed")
  ) return null;
  return {
    sessionId: raw["sessionId"],
    sessionRevision: typeof raw["sessionRevision"] === "number" ? raw["sessionRevision"] : 0,
    runtimeRevision: typeof raw["runtimeRevision"] === "number" ? raw["runtimeRevision"] : 0,
    status,
    mySlot,
    currentTurn,
    state: asObject(raw["state"]) ?? {},
  };
}

function normalizeChoiceStatus(value: unknown): CrossroadsChoiceStatus | null {
  const raw = asObject(value);
  if (!raw || typeof raw["choiceKey"] !== "string") return null;
  return {
    choiceKey: raw["choiceKey"],
    chapter: typeof raw["chapter"] === "number" ? raw["chapter"] : 1,
    myLocked: raw["myLocked"] === true,
    partnerLocked: raw["partnerLocked"] === true,
    bothLocked: raw["bothLocked"] === true,
    resolved: raw["resolved"] === true,
  };
}

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة في Crossroads. جرّب تاني.";
  if (/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. جاري التحديث.";
  if (message.includes("not your crossroads turn")) return "دور شريكك لفتح المفترق التالي.";
  if (message.includes("choice already locked")) return "اختيارك السري اتقفل بالفعل.";
  if (message.includes("not jointly confirmed")) return "لازم الطرفان يؤكدوا اللعبة أولًا.";
  if (message.includes("not active")) return "اللعبة غير نشطة حاليًا.";
  return "حصلت مشكلة في مزامنة Crossroads. جرّب تاني.";
}

async function runtimeRpc(fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { runtime: null, error: "اللعب الأونلاين غير متاح حاليًا." };
  const { data, error } = await supabase.rpc(fn, args);
  return { runtime: error ? null : normalizeRuntime(data), error: error ? friendlyError(error.message) : null };
}

export function startRemoteCrossroadsV2(sessionId: string, expectedSessionRevision: number) {
  return runtimeRpc("start_locked_remote_crossroads_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
  });
}

export async function submitRemoteCrossroadsChoiceV2(runtime: CrossroadsRuntime, choice: CrossroadsChoice) {
  const supabase = getSupabaseClient();
  if (!supabase) return { status: null, error: "اللعب الأونلاين غير متاح حاليًا." };
  const { data, error } = await supabase.rpc("remote_crossroads_submit_choice_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_choice: choice,
  });
  return { status: error ? null : normalizeChoiceStatus(data), error: error ? friendlyError(error.message) : null };
}

export function changeRemoteCrossroadsSceneV2(runtime: CrossroadsRuntime) {
  return runtimeRpc("remote_crossroads_change_scene_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  });
}

export function nextRemoteCrossroadsChapterV2(runtime: CrossroadsRuntime) {
  return runtimeRpc("remote_crossroads_next_chapter_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  });
}

export async function endRemoteCrossroadsV2(sessionId: string, expectedSessionRevision: number) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: "اللعب الأونلاين غير متاح حاليًا." };
  const { error } = await supabase.rpc("end_remote_game_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
  });
  return { error: error ? friendlyError(error.message) : null };
}

export function useRemoteCrossroadsV2(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [runtime, setRuntime] = useState<CrossroadsRuntime | null>(null);
  const [choiceStatus, setChoiceStatus] = useState<CrossroadsChoiceStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supabase = useMemo(() => remoteAvailable ? getSupabaseClient() : null, [remoteAvailable]);

  const refresh = useCallback(async () => {
    if (!supabase || !user || !sessionId) {
      setRuntime(null);
      setChoiceStatus(null);
      return;
    }
    setLoading(true);
    const [runtimeResult, statusResult] = await Promise.all([
      supabase.rpc("get_remote_game_runtime_v2", { p_session_id: sessionId }),
      supabase.rpc("get_remote_crossroads_choice_status_v2", { p_session_id: sessionId }),
    ]);
    if (runtimeResult.error || statusResult.error) {
      setError(friendlyError(runtimeResult.error?.message ?? statusResult.error?.message));
    } else {
      setRuntime(normalizeRuntime(runtimeResult.data));
      setChoiceStatus(normalizeChoiceStatus(statusResult.data));
      setError(null);
    }
    setLoading(false);
  }, [sessionId, supabase, user]);

  useEffect(() => { void refresh(); }, [refresh, sessionRevision]);
  useEffect(() => {
    if (!supabase || !user || !sessionId) return;
    const channel = supabase.channel(`crossroads-v2:${sessionId}:${user.id}`)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "remote_night_game_runtime_v2",
        filter: `session_id=eq.${sessionId}`,
      }, () => void refresh())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [refresh, sessionId, supabase, user]);

  return { runtime, choiceStatus, loading, error, refresh };
}
