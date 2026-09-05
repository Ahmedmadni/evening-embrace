import { useCallback, useEffect, useMemo, useState } from "react";
import { POSITION_IMAGE_IDS } from "@/generated/position-manifest";
import { useAuth } from "@/lib/auth/auth";
import { getSecretChoiceStatusV2, type SecretChoiceStatusV2 } from "@/lib/remote/gameFoundationV2";
import { getSupabaseClient } from "@/lib/supabase/client";

export type LastCardRuntimeV2 = {
  sessionId: string;
  sessionRevision: number;
  gameId: "last_card_standing";
  status: "active" | "completed";
  runtimeRevision: number;
  mySlot: "player1" | "player2";
  state: Record<string, unknown>;
};

type ActionResult = { runtime: LastCardRuntimeV2 | null; error: string | null };

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function parseRuntime(value: unknown): LastCardRuntimeV2 | null {
  const raw = asRecord(value);
  if (!raw || raw["gameId"] !== "last_card_standing") return null;
  const mySlot = raw["mySlot"];
  const status = raw["status"];
  if (
    typeof raw["sessionId"] !== "string"
    || (mySlot !== "player1" && mySlot !== "player2")
    || (status !== "active" && status !== "completed")
  ) return null;

  return {
    sessionId: raw["sessionId"],
    sessionRevision: typeof raw["sessionRevision"] === "number" ? raw["sessionRevision"] : 0,
    gameId: "last_card_standing",
    status,
    runtimeRevision: typeof raw["runtimeRevision"] === "number" ? raw["runtimeRevision"] : 0,
    mySlot,
    state: asRecord(raw["state"]) ?? {},
  };
}

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة في بطولة الكروت. جرّب تاني.";
  if (/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. جاري التحديث.";
  if (message.includes("both players must lock")) return "مستنيين اختيار الطرف التاني الأول.";
  if (message.includes("secret choice already locked")) return "اختيارك اتثبت بالفعل للجولة دي.";
  if (message.includes("not enough")) return "مفيش كروت وضعيات كفاية لبدء البطولة.";
  if (message.includes("not jointly confirmed")) return "لازم الطرفين يأكدوا اللعبة الأول.";
  if (message.includes("not allowed by mutual preferences")) return "اللعبة مش متاحة حسب اختياراتكم المشتركة الليلة.";
  if (message.includes("invalid tournament vote")) return "الاختيار ده مش من كروت المواجهة الحالية.";
  return "حصلت مشكلة في مزامنة بطولة الكروت. جرّب تاني.";
}

async function runtimeRpc(fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { runtime: null, error: "اللعب الأونلاين غير متاح." };
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { runtime: null, error: friendlyError(error.message) };
  return { runtime: parseRuntime(data), error: null };
}

export async function startRemoteLastCardV2(
  sessionId: string,
  expectedSessionRevision: number,
): Promise<ActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { runtime: null, error: "اللعب الأونلاين غير متاح." };

  const result = await runtimeRpc("start_locked_remote_last_card_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
    p_active_position_ids: POSITION_IMAGE_IDS,
  });

  if (!result.runtime) return result;

  const { error: shellError } = await supabase.rpc("enter_remote_runtime_shell_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: result.runtime.sessionRevision,
  });

  if (shellError) return { runtime: result.runtime, error: friendlyError(shellError.message) };
  return result;
}

export async function voteRemoteLastCardV2(
  runtime: LastCardRuntimeV2,
  positionId: number,
): Promise<{ status: SecretChoiceStatusV2 | null; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { status: null, error: "اللعب الأونلاين غير متاح." };
  const { data, error } = await supabase.rpc("remote_last_card_vote_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_position_id: positionId,
  });
  if (error) return { status: null, error: friendlyError(error.message) };
  const raw = asRecord(data);
  if (!raw || typeof raw["choiceKey"] !== "string") return { status: null, error: "تعذر قراءة حالة التصويت." };
  return {
    status: {
      choiceKey: raw["choiceKey"],
      gameId: typeof raw["gameId"] === "string" ? raw["gameId"] : "last_card_standing",
      myLocked: raw["myLocked"] === true,
      partnerLocked: raw["partnerLocked"] === true,
      bothLocked: raw["bothLocked"] === true,
      revealed: raw["revealed"] === true,
    },
    error: null,
  };
}

export async function resolveRemoteLastCardV2(runtime: LastCardRuntimeV2): Promise<ActionResult> {
  return runtimeRpc("remote_last_card_resolve_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  });
}

export async function getRemoteLastCardVoteStatusV2(
  sessionId: string,
  choiceKey: string,
): Promise<{ status: SecretChoiceStatusV2 | null; error: string | null }> {
  try {
    return { status: await getSecretChoiceStatusV2(sessionId, choiceKey), error: null };
  } catch (error) {
    return { status: null, error: friendlyError(error instanceof Error ? error.message : undefined) };
  }
}

export function useRemoteLastCardRuntimeV2(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [runtime, setRuntime] = useState<LastCardRuntimeV2 | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supabase = useMemo(() => remoteAvailable ? getSupabaseClient() : null, [remoteAvailable]);

  const refresh = useCallback(async () => {
    if (!supabase || !user || !sessionId) {
      setRuntime(null);
      return;
    }
    setLoading(true);
    const { data, error: rpcError } = await supabase.rpc("get_remote_game_runtime_v2", {
      p_session_id: sessionId,
    });
    if (rpcError) setError(friendlyError(rpcError.message));
    else {
      setRuntime(parseRuntime(data));
      setError(null);
    }
    setLoading(false);
  }, [sessionId, supabase, user]);

  useEffect(() => { void refresh(); }, [refresh, sessionRevision]);

  useEffect(() => {
    if (!supabase || !user || !sessionId) return;
    const channel = supabase
      .channel(`last-card-v2:${sessionId}:${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "remote_night_game_runtime_v2", filter: `session_id=eq.${sessionId}` },
        () => void refresh(),
      )
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [refresh, sessionId, supabase, user]);

  const endGame = useCallback(async (expectedSessionRevision: number) => {
    if (!supabase || !sessionId) return { error: "مفيش لعبة شغالة." };
    const { error: rpcError } = await supabase.rpc("end_remote_game_v2", {
      p_session_id: sessionId,
      p_expected_session_revision: expectedSessionRevision,
    });
    if (rpcError) return { error: friendlyError(rpcError.message) };
    setRuntime(null);
    return { error: null };
  }, [sessionId, supabase]);

  return { runtime, loading, error, refresh, endGame };
}
