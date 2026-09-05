import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

export type DiceDuelRuntimeV2 = {
  sessionId: string;
  sessionRevision: number;
  gameId: "dice_duel";
  status: "active" | "completed";
  runtimeRevision: number;
  mySlot: "player1" | "player2";
  currentTurn: "player1" | "player2" | null;
  state: Record<string, unknown>;
};

type ActionResult = { runtime: DiceDuelRuntimeV2 | null; error: string | null };

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function parseRuntime(value: unknown): DiceDuelRuntimeV2 | null {
  const raw = asRecord(value);
  if (!raw || raw["gameId"] !== "dice_duel") return null;
  const mySlot = raw["mySlot"];
  const status = raw["status"];
  const currentTurn = raw["currentTurn"];
  if (
    typeof raw["sessionId"] !== "string"
    || (mySlot !== "player1" && mySlot !== "player2")
    || (status !== "active" && status !== "completed")
    || (currentTurn !== null && currentTurn !== "player1" && currentTurn !== "player2")
  ) return null;

  return {
    sessionId: raw["sessionId"],
    sessionRevision: typeof raw["sessionRevision"] === "number" ? raw["sessionRevision"] : 0,
    gameId: "dice_duel",
    status,
    runtimeRevision: typeof raw["runtimeRevision"] === "number" ? raw["runtimeRevision"] : 0,
    mySlot,
    currentTurn,
    state: asRecord(raw["state"]) ?? {},
  };
}

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة في مبارزة النرد. جرّب تاني.";
  if (/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. جاري التحديث.";
  if (message.includes("not your turn")) return "الدور دلوقتي للطرف التاني.";
  if (message.includes("nothing to bank")) return "ارمِ النرد الأول قبل ما تثبّت نقاطك.";
  if (message.includes("not jointly confirmed")) return "لازم الطرفين يأكدوا اللعبة الأول.";
  if (message.includes("invalid target score")) return "هدف النقاط المختار غير متاح.";
  if (message.includes("dice duel not active")) return "مبارزة النرد مش شغالة حاليًا.";
  return "حصلت مشكلة في مزامنة مبارزة النرد. جرّب تاني.";
}

async function runtimeRpc(fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { runtime: null, error: "اللعب الأونلاين غير متاح." };
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { runtime: null, error: friendlyError(error.message) };
  return { runtime: parseRuntime(data), error: null };
}

export async function startRemoteDiceDuelV2(
  sessionId: string,
  expectedSessionRevision: number,
  targetScore: 20 | 30 | 40 = 30,
): Promise<ActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { runtime: null, error: "اللعب الأونلاين غير متاح." };

  const result = await runtimeRpc("start_locked_remote_dice_duel_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
    p_target_score: targetScore,
  });

  if (!result.runtime) return result;

  const { error: shellError } = await supabase.rpc("enter_remote_runtime_shell_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: result.runtime.sessionRevision,
  });

  if (shellError) return { runtime: result.runtime, error: friendlyError(shellError.message) };
  return result;
}

export async function rollRemoteDiceDuelV2(runtime: DiceDuelRuntimeV2): Promise<ActionResult> {
  return runtimeRpc("remote_dice_duel_roll_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  });
}

export async function bankRemoteDiceDuelV2(runtime: DiceDuelRuntimeV2): Promise<ActionResult> {
  return runtimeRpc("remote_dice_duel_bank_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  });
}

export function useRemoteDiceDuelRuntimeV2(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [runtime, setRuntime] = useState<DiceDuelRuntimeV2 | null>(null);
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
      .channel(`dice-duel-v2:${sessionId}:${user.id}`)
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
