import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

export type RemoteLobbyGameId =
  | "board"
  | "know_me"
  | "truth"
  | "dare"
  | "positions"
  | "commands"
  | "mixed";

export const LAST_CARD_STANDING_GAME_ID = "last_card_standing" as const;
export const DICE_DUEL_GAME_ID = "dice_duel" as const;
// Transitional bridge: specialized wrappers own this runtime before the legacy
// core runtime, while the shared lobby still exposes it at runtime.
export const SECRET_SEQUENCE_GAME_ID = "secret_sequence" as RemoteLobbyGameId;
export const MIDNIGHT_DRAFT_GAME_ID = "midnight_draft" as RemoteLobbyGameId;
export const INTIMACY_SYNC_GAME_ID = "intimacy_sync" as RemoteLobbyGameId;
export const SECRET_AUCTION_GAME_ID = "secret_auction" as RemoteLobbyGameId;
export const THE_DEAL_GAME_ID = "the_deal" as RemoteLobbyGameId;
export const CHAIN_REACTION_GAME_ID = "chain_reaction" as RemoteLobbyGameId;
export const MIDNIGHT_MEMORY_GAME_ID = "midnight_memory" as RemoteLobbyGameId;
export const DOUBLE_OR_NOTHING_GAME_ID = "double_or_nothing" as RemoteLobbyGameId;
export const CROSSROADS_GAME_ID = "crossroads" as RemoteLobbyGameId;
export const THE_VAULT_GAME_ID = "the_vault" as RemoteLobbyGameId;
export const MIDNIGHT_HEIST_GAME_ID = "midnight_heist" as RemoteLobbyGameId;

export type RemoteGameLobbyStatus = {
  sessionId: string;
  phase: string;
  mySlot: "player1" | "player2";
  allowedGameIds: RemoteLobbyGameId[];
  proposedGame: RemoteLobbyGameId | null;
  proposedBySlot: "player1" | "player2" | null;
  proposedByMe: boolean;
  proposalVersion: number;
  myConfirmed: boolean;
  partnerConfirmed: boolean;
  bothConfirmed: boolean;
  lockedGame: RemoteLobbyGameId | null;
};

function isGameId(value: unknown): value is RemoteLobbyGameId {
  return value === "board"
    || value === "know_me"
    || value === "truth"
    || value === "dare"
    || value === "positions"
    || value === "commands"
    || value === "mixed"
    || value === LAST_CARD_STANDING_GAME_ID
    || value === DICE_DUEL_GAME_ID
    || value === "secret_sequence"
    || value === "midnight_draft"
    || value === "intimacy_sync"
    || value === "secret_auction"
    || value === "the_deal"
    || value === "chain_reaction"
    || value === "midnight_memory"
    || value === "double_or_nothing"
    || value === "crossroads"
    || value === "the_vault"
    || value === "midnight_heist";
}

function normalizeLobby(value: unknown): RemoteGameLobbyStatus | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const sessionId = raw["sessionId"];
  const mySlot = raw["mySlot"];
  if (typeof sessionId !== "string" || (mySlot !== "player1" && mySlot !== "player2")) return null;

  const allowedRaw = raw["allowedGameIds"];
  const proposedBySlotRaw = raw["proposedBySlot"];

  return {
    sessionId,
    phase: typeof raw["phase"] === "string" ? raw["phase"] : "game_lobby",
    mySlot,
    allowedGameIds: Array.isArray(allowedRaw) ? allowedRaw.filter(isGameId) : [],
    proposedGame: isGameId(raw["proposedGame"]) ? raw["proposedGame"] : null,
    proposedBySlot: proposedBySlotRaw === "player1" || proposedBySlotRaw === "player2" ? proposedBySlotRaw : null,
    proposedByMe: raw["proposedByMe"] === true,
    proposalVersion: typeof raw["proposalVersion"] === "number" ? raw["proposalVersion"] : 0,
    myConfirmed: raw["myConfirmed"] === true,
    partnerConfirmed: raw["partnerConfirmed"] === true,
    bothConfirmed: raw["bothConfirmed"] === true,
    lockedGame: isGameId(raw["lockedGame"]) ? raw["lockedGame"] : null,
  };
}

function friendlyError(message?: string): string {
  if (!message) return "حصلت مشكلة في اختيار اللعبة. جرّب تاني.";
  if (message.includes("game not allowed by mutual preferences")) return "اللعبة دي مش متاحة حسب اختياراتكم المشتركة الليلة.";
  if (message.includes("game proposal changed")) return "الاقتراح اتغيّر. راجع اللعبة الحالية وأكد من جديد.";
  if (message.includes("no game proposal")) return "اختاروا لعبة الأول.";
  if (message.includes("game lobby is not ready")) return "كمّلوا تجهيز السهرة وReady Check الأول.";
  if (message.includes("night preparation is incomplete")) return "تجهيز السهرة لسه مش مكتمل من الطرفين.";
  if (message.includes("game already started")) return "اللعبة بدأت بالفعل.";
  if (message.includes("remote night not available")) return "الليلة الأونلاين مش متاحة حاليًا.";
  return "حصلت مشكلة في اختيار اللعبة. جرّب تاني.";
}

export function useRemoteGameLobby(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [status, setStatus] = useState<RemoteGameLobbyStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = useMemo(
    () => (remoteAvailable ? getSupabaseClient() : null),
    [remoteAvailable],
  );

  const refresh = useCallback(async () => {
    if (!supabase || !user || !sessionId) {
      setStatus(null);
      return;
    }

    setLoading(true);
    const { data, error: rpcError } = await supabase.rpc("get_remote_game_lobby_v2", {
      p_session_id: sessionId,
    });

    if (rpcError) {
      setError(friendlyError(rpcError.message));
    } else {
      setStatus(normalizeLobby(data));
      setError(null);
    }
    setLoading(false);
  }, [sessionId, supabase, user]);

  useEffect(() => {
    void refresh();
  }, [refresh, sessionRevision]);

  useEffect(() => {
    if (!supabase || !user || !sessionId) return;
    const channel = supabase
      .channel(`game-lobby-v2:${sessionId}:${user.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "remote_night_sessions_v2", filter: `id=eq.${sessionId}` },
        () => void refresh(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [refresh, sessionId, supabase, user]);

  const proposeGame = useCallback(async (gameId: RemoteLobbyGameId) => {
    if (!supabase || !sessionId) return { error: "مفيش ليلة أونلاين شغالة." };
    const { data, error: rpcError } = await supabase.rpc("propose_remote_game_v2", {
      p_session_id: sessionId,
      p_game_id: gameId,
    });
    if (rpcError) {
      const message = friendlyError(rpcError.message);
      setError(message);
      return { error: message };
    }
    setStatus(normalizeLobby(data));
    setError(null);
    return { error: null };
  }, [sessionId, supabase]);

  const confirmGame = useCallback(async (confirm: boolean) => {
    if (!supabase || !sessionId || !status) return { error: "اختاروا لعبة الأول." };
    const { data, error: rpcError } = await supabase.rpc("confirm_remote_game_v2", {
      p_session_id: sessionId,
      p_proposal_version: status.proposalVersion,
      p_confirm: confirm,
    });
    if (rpcError) {
      const message = friendlyError(rpcError.message);
      setError(message);
      await refresh();
      return { error: message };
    }
    setStatus(normalizeLobby(data));
    setError(null);
    return { error: null };
  }, [refresh, sessionId, status, supabase]);

  return {
    status,
    loading,
    error,
    refresh,
    proposeGame,
    confirmGame,
  };
}
