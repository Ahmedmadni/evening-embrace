import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth/auth";
import type { RemoteLobbyGameId } from "@/lib/remote/gameLobby";
import { getSupabaseClient } from "@/lib/supabase/client";

export type RemoteRuntimeStatus = "active" | "completed";
export type RemoteRuntimeSlot = "player1" | "player2";

export type RemoteGameRuntimeV2 = {
  sessionId: string;
  sessionRevision: number;
  gameId: RemoteLobbyGameId;
  status: RemoteRuntimeStatus;
  currentTurn: RemoteRuntimeSlot | null;
  mySlot: RemoteRuntimeSlot;
  runtimeRevision: number;
  state: Record<string, unknown>;
  startedAt: string;
  completedAt: string | null;
};

type RpcResult = { runtime: RemoteGameRuntimeV2 | null; error: string | null };

function isGameId(value: unknown): value is RemoteLobbyGameId {
  return value === "board" || value === "know_me" || value === "truth" || value === "dare" || value === "positions" || value === "commands" || value === "mixed";
}

function normalizeRuntime(value: unknown): RemoteGameRuntimeV2 | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const sessionId = raw["sessionId"];
  const gameId = raw["gameId"];
  const mySlot = raw["mySlot"];
  const status = raw["status"];
  if (
    typeof sessionId !== "string" ||
    !isGameId(gameId) ||
    (mySlot !== "player1" && mySlot !== "player2") ||
    (status !== "active" && status !== "completed")
  ) return null;

  const currentTurn = raw["currentTurn"];
  const state = raw["state"];
  return {
    sessionId,
    sessionRevision: typeof raw["sessionRevision"] === "number" ? raw["sessionRevision"] : 0,
    gameId,
    status,
    currentTurn: currentTurn === "player1" || currentTurn === "player2" ? currentTurn : null,
    mySlot,
    runtimeRevision: typeof raw["runtimeRevision"] === "number" ? raw["runtimeRevision"] : 0,
    state: state && typeof state === "object" && !Array.isArray(state) ? state as Record<string, unknown> : {},
    startedAt: typeof raw["startedAt"] === "string" ? raw["startedAt"] : new Date().toISOString(),
    completedAt: typeof raw["completedAt"] === "string" ? raw["completedAt"] : null,
  };
}

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة في اللعبة. جرّب تاني.";
  if (/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. جاري التحديث.";
  if (message.includes("not your turn")) return "الدور على الطرف التاني دلوقتي.";
  if (message.includes("game is not jointly confirmed")) return "لازم الطرفين يأكدوا نفس اللعبة الأول.";
  if (message.includes("no night commands available")) return "مفيش أحكام مختارة للسهرة دي.";
  if (message.includes("not enough active position cards") || message.includes("no active position cards")) return "مفيش صور وضعيات كفاية متاحة حاليًا.";
  if (message.includes("R8B")) return "اللعبة دي هتتنقل إلى النظام الجديد في الخطوة التالية.";
  if (message.includes("R9")) return "لعبة الصراحة هتتفعل في المرحلة التالية.";
  return "حصلت مشكلة في مزامنة اللعبة. جرّب تاني.";
}

async function rpcRuntime(fn: string, args: Record<string, unknown>): Promise<RpcResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { runtime: null, error: "اللعب الأونلاين غير متاح." };
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { runtime: null, error: friendlyError(error.message) };
  return { runtime: normalizeRuntime(data), error: null };
}

export function useRemoteGameRuntimeV2(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [runtime, setRuntime] = useState<RemoteGameRuntimeV2 | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = useMemo(() => remoteAvailable ? getSupabaseClient() : null, [remoteAvailable]);

  const refresh = useCallback(async () => {
    if (!supabase || !user || !sessionId) {
      setRuntime(null);
      return;
    }
    setLoading(true);
    const { data, error: rpcError } = await supabase.rpc("get_remote_game_runtime_v2", { p_session_id: sessionId });
    if (rpcError) {
      setError(friendlyError(rpcError.message));
    } else {
      setRuntime(normalizeRuntime(data));
      setError(null);
    }
    setLoading(false);
  }, [sessionId, supabase, user]);

  useEffect(() => { void refresh(); }, [refresh, sessionRevision]);

  useEffect(() => {
    if (!supabase || !user || !sessionId) return;
    const channel = supabase
      .channel(`remote-runtime-v2:${sessionId}:${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "remote_night_game_runtime_v2", filter: `session_id=eq.${sessionId}` },
        () => void refresh(),
      )
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [refresh, sessionId, supabase, user]);

  const run = useCallback(async (fn: string, args: Record<string, unknown>) => {
    const result = await rpcRuntime(fn, args);
    if (result.runtime) setRuntime(result.runtime);
    if (result.error) {
      setError(result.error);
      if (result.error.includes("اتغيّرت")) await refresh();
    } else setError(null);
    return result;
  }, [refresh]);

  const start = useCallback(async (
    expectedSessionRevision: number,
    config: Record<string, unknown> = {},
  ) => {
    const result = await run("start_locked_remote_game_v2", {
      p_session_id: sessionId,
      p_expected_session_revision: expectedSessionRevision,
      p_config: config,
    });
    if (!result.runtime || !supabase || !sessionId) return result;

    const { error: shellError } = await supabase.rpc("enter_remote_runtime_shell_v2", {
      p_session_id: sessionId,
      p_expected_session_revision: result.runtime.sessionRevision,
    });
    if (shellError) {
      const message = friendlyError(shellError.message);
      setError(message);
      return { runtime: result.runtime, error: message };
    }
    return result;
  }, [run, sessionId, supabase]);

  const boardRoll = useCallback(() => runtime ? run("remote_board_roll_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  }) : Promise.resolve({ runtime: null, error: "مفيش لعبة شغالة." }), [run, runtime]);

  const boardMove = useCallback((pieceId: "a" | "b") => runtime ? run("remote_board_move_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_piece_id: pieceId,
  }) : Promise.resolve({ runtime: null, error: "مفيش لعبة شغالة." }), [run, runtime]);

  const positionsDeal = useCallback(() => runtime ? run("remote_positions_deal_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  }) : Promise.resolve({ runtime: null, error: "مفيش لعبة شغالة." }), [run, runtime]);

  const positionsSelect = useCallback((positionId: number) => runtime ? run("remote_positions_select_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_position_id: positionId,
  }) : Promise.resolve({ runtime: null, error: "مفيش لعبة شغالة." }), [run, runtime]);

  const positionsStartExecution = useCallback(() => runtime ? run("remote_positions_start_execution_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  }) : Promise.resolve({ runtime: null, error: "مفيش لعبة شغالة." }), [run, runtime]);

  const positionsFinish = useCallback((rating: "love" | "good" | "okay" | "skip", favorite = false, repeat = false) => runtime ? run("remote_positions_finish_card_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_rating: rating,
    p_favorite: favorite,
    p_repeat: repeat,
  }) : Promise.resolve({ runtime: null, error: "مفيش لعبة شغالة." }), [run, runtime]);

  const commandsDraw = useCallback(() => runtime ? run("remote_commands_draw_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  }) : Promise.resolve({ runtime: null, error: "مفيش لعبة شغالة." }), [run, runtime]);

  const commandsFinish = useCallback((completed: boolean) => runtime ? run("remote_commands_finish_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_completed: completed,
  }) : Promise.resolve({ runtime: null, error: "مفيش لعبة شغالة." }), [run, runtime]);

  const mixedDraw = useCallback(() => runtime ? run("remote_mixed_draw_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  }) : Promise.resolve({ runtime: null, error: "مفيش لعبة شغالة." }), [run, runtime]);

  const mixedFinish = useCallback((completed: boolean, rating?: "love" | "good" | "okay" | "skip") => runtime ? run("remote_mixed_finish_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_completed: completed,
    p_rating: rating ?? null,
  }) : Promise.resolve({ runtime: null, error: "مفيش لعبة شغالة." }), [run, runtime]);

  const endGame = useCallback(async (expectedSessionRevision: number) => {
    if (!supabase || !sessionId) return { error: "مفيش لعبة شغالة." };
    const { error: rpcError } = await supabase.rpc("end_remote_game_v2", {
      p_session_id: sessionId,
      p_expected_session_revision: expectedSessionRevision,
    });
    if (rpcError) {
      const message = friendlyError(rpcError.message);
      setError(message);
      return { error: message };
    }
    setRuntime(null);
    setError(null);
    return { error: null };
  }, [sessionId, supabase]);

  return {
    runtime, loading, error, refresh, start,
    boardRoll, boardMove,
    positionsDeal, positionsSelect, positionsStartExecution, positionsFinish,
    commandsDraw, commandsFinish,
    mixedDraw, mixedFinish,
    endGame,
  };
}
