import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useAuth } from "@/lib/auth/auth";
import { useCouple } from "@/lib/auth/couple";

export type RemoteGameSession = {
  id: string;
  couple_id: string;
  created_by: string;
  status: "active" | "completed" | "cancelled";
  current_player_slot: "player1" | "player2" | null;
  current_game: string | null;
  phase: string | null;
  state: Record<string, unknown>;
  revision: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

type MutationResult = {
  session: RemoteGameSession | null;
  conflict: boolean;
  error: string | null;
};

/**
 * Generic remote-session sync layer (Phase 8B.3). Deliberately game-agnostic —
 * no Board/Dare/KnowMe/etc integration here, and no interaction with the
 * local same-phone StoreProvider. That mapping is Phase 8B.4.
 */
export function useRemoteSession() {
  const { user } = useAuth();
  const { couple } = useCouple();
  const supabase = getSupabaseClient();
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<RemoteGameSession | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const refresh = useCallback(async () => {
    if (!supabase || !user) {
      setSession(null);
      setLoading(false);
      return null;
    }
    setLoading(true);
    const { data, error: rpcError } = await supabase
      .rpc("get_active_remote_session")
      .maybeSingle<RemoteGameSession>();
    setLoading(false);
    if (rpcError) {
      setError(rpcError.message);
      return null;
    }
    setSession(data ?? null);
    return data ?? null;
  }, [supabase, user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Subscribe only to this couple's session row once we know its id —
  // never to the whole table.
  useEffect(() => {
    if (!supabase || !session?.id) {
      setConnected(false);
      return;
    }

    const channel = supabase
      .channel(`remote_game_sessions:${session.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "remote_game_sessions",
          filter: `id=eq.${session.id}`,
        },
        (payload) => {
          if (payload.eventType === "DELETE") {
            setSession(null);
            return;
          }
          setSession(payload.new as RemoteGameSession);
        },
      )
      .subscribe((status) => setConnected(status === "SUBSCRIBED"));

    channelRef.current = channel;
    return () => {
      void supabase.removeChannel(channel);
      channelRef.current = null;
      setConnected(false);
    };
  }, [supabase, session?.id]);

  const createOrResumeSession = useCallback(async () => {
    if (!supabase) return { error: "remote_error" as const };
    setError(null);
    const { error: rpcError } = await supabase.rpc("create_or_resume_remote_session");
    if (rpcError) {
      setError(rpcError.message);
      return { error: "remote_error" as const };
    }
    await refresh();
    return { error: null };
  }, [supabase, refresh]);

  const updateSession = useCallback(
    async (patch: {
      currentPlayerSlot?: "player1" | "player2";
      currentGame?: string;
      phase?: string;
      state?: Record<string, unknown>;
    }): Promise<MutationResult> => {
      if (!supabase || !session) return { session: null, conflict: false, error: "remote_error" };
      const { data, error: rpcError } = await supabase
        .rpc("update_remote_session", {
          session_id: session.id,
          expected_revision: session.revision,
          next_current_player_slot: patch.currentPlayerSlot ?? null,
          next_current_game: patch.currentGame ?? null,
          next_phase: patch.phase ?? null,
          next_state: patch.state ?? null,
        })
        .maybeSingle<RemoteGameSession>();

      if (rpcError) {
        // A stale-revision rejection is a conflict, not a generic failure:
        // never overwrite blindly — refresh to the latest server state.
        const conflict = /stale revision/i.test(rpcError.message);
        if (conflict) await refresh();
        return { session: null, conflict, error: conflict ? null : rpcError.message };
      }
      if (data) setSession(data);
      return { session: data ?? null, conflict: false, error: null };
    },
    [supabase, session, refresh],
  );

  const completeSession = useCallback(async () => {
    if (!supabase || !session) return { error: "remote_error" as const };
    const { error: rpcError } = await supabase.rpc("complete_remote_session", {
      session_id: session.id,
      expected_revision: session.revision,
    });
    if (rpcError) return { error: "remote_error" as const };
    await refresh();
    return { error: null };
  }, [supabase, session, refresh]);

  const cancelSession = useCallback(async () => {
    if (!supabase || !session) return { error: "remote_error" as const };
    const { error: rpcError } = await supabase.rpc("cancel_remote_session", {
      session_id: session.id,
    });
    if (rpcError) return { error: "remote_error" as const };
    await refresh();
    return { error: null };
  }, [supabase, session, refresh]);

  const mySlot = couple?.playerSlot ?? null;
  const partnerSlot: "player1" | "player2" | null =
    mySlot === "player1" ? "player2" : mySlot === "player2" ? "player1" : null;
  const isMyTurn = Boolean(session && mySlot && session.current_player_slot === mySlot);

  return {
    loading,
    session,
    mySlot,
    partnerSlot,
    isMyTurn,
    connected,
    error,
    createOrResumeSession,
    refresh,
    updateSession,
    completeSession,
    cancelSession,
  };
}
