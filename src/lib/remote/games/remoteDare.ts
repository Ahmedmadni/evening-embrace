import { getSupabaseClient } from "@/lib/supabase/client";
import { getDareById, selectDare, type DareCard } from "@/lib/game/dares";
import type { PlayerSlot } from "@/lib/game/types";
import type { RemoteGameSession } from "@/lib/remote/remoteSession";
import {
  getRemotePreferencesStatus,
  type RemotePreferencesStatus,
} from "@/lib/remote/remotePreferences";

export type RemoteDareStatus = "revealed" | "accepted" | "completed" | "passed";

export type RemoteDareState = {
  version: 1;
  game: "dare";
  roundId: string;
  status: RemoteDareStatus;
  targetSlot: PlayerSlot;
  dareId: string;
  usedDareIds: string[];
  redrawUsed: boolean;
};

type RpcResult = {
  session: RemoteGameSession | null;
  conflict: boolean;
  error: string | null;
};

function isSlot(value: unknown): value is PlayerSlot {
  return value === "player1" || value === "player2";
}

function isStatus(value: unknown): value is RemoteDareStatus {
  return value === "revealed" || value === "accepted" || value === "completed" || value === "passed";
}

export function parseRemoteDareState(session: RemoteGameSession | null): RemoteDareState | null {
  if (!session || session.current_game !== "dare") return null;
  const raw = session.state as Partial<RemoteDareState>;
  if (
    raw.version !== 1 ||
    raw.game !== "dare" ||
    typeof raw.roundId !== "string" ||
    !isStatus(raw.status) ||
    !isSlot(raw.targetSlot) ||
    typeof raw.dareId !== "string"
  ) {
    return null;
  }

  return {
    version: 1,
    game: "dare",
    roundId: raw.roundId,
    status: raw.status,
    targetSlot: raw.targetSlot,
    dareId: raw.dareId,
    usedDareIds: Array.isArray(raw.usedDareIds)
      ? raw.usedDareIds.filter((id): id is string => typeof id === "string")
      : [],
    redrawUsed: raw.redrawUsed === true,
  };
}

async function rpcSession(
  fn: string,
  args: Record<string, unknown>,
): Promise<RpcResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { session: null, conflict: false, error: "remote_error" };

  const { data, error } = await supabase.rpc(fn, args).maybeSingle<RemoteGameSession>();
  if (error) {
    const conflict = /stale revision/i.test(error.message);
    return { session: null, conflict, error: conflict ? null : error.message };
  }

  return { session: data ?? null, conflict: false, error: null };
}

export function getRemoteDareCard(state: RemoteDareState | null): DareCard | null {
  if (!state) return null;
  return getDareById(state.dareId) ?? null;
}

export function chooseRemoteDare(
  preferences: RemotePreferencesStatus,
  excludedIds: string[],
): DareCard | null {
  if (!preferences.bothSubmitted || !preferences.effectiveLevel) return null;
  return selectDare({
    level: preferences.effectiveLevel,
    mutualPreferenceIds: preferences.mutualIds,
    excludedIds,
  });
}

export async function startRemoteDare(
  session: RemoteGameSession,
): Promise<RpcResult & { card: DareCard | null }> {
  const prefsResult = await getRemotePreferencesStatus();
  const prefs = prefsResult.status;
  if (prefsResult.error || !prefs) {
    return {
      session: null,
      conflict: false,
      error: prefsResult.error ?? "remote_preferences_not_ready",
      card: null,
    };
  }

  const previous = parseRemoteDareState(session);
  const excluded = previous
    ? Array.from(new Set([...previous.usedDareIds, previous.dareId]))
    : [];
  const card = chooseRemoteDare(prefs, excluded);
  if (!card) {
    return { session: null, conflict: false, error: "remote_no_dare", card: null };
  }

  const result = await rpcSession("start_remote_dare_round", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_dare_id: card.id,
  });
  return { ...result, card };
}

export async function redrawRemoteDare(
  session: RemoteGameSession,
  state: RemoteDareState,
): Promise<RpcResult & { card: DareCard | null }> {
  const prefsResult = await getRemotePreferencesStatus();
  const prefs = prefsResult.status;
  if (prefsResult.error || !prefs) {
    return {
      session: null,
      conflict: false,
      error: prefsResult.error ?? "remote_preferences_not_ready",
      card: null,
    };
  }

  const excluded = Array.from(new Set([...state.usedDareIds, state.dareId]));
  const card = chooseRemoteDare(prefs, excluded);
  if (!card) {
    return { session: null, conflict: false, error: "remote_no_dare", card: null };
  }

  const result = await rpcSession("redraw_remote_dare", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_round_id: state.roundId,
    p_dare_id: card.id,
  });
  return { ...result, card };
}

export async function acceptRemoteDare(
  session: RemoteGameSession,
  state: RemoteDareState,
): Promise<RpcResult> {
  return rpcSession("accept_remote_dare", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_round_id: state.roundId,
  });
}

export async function cancelRemoteDareAcceptance(
  session: RemoteGameSession,
  state: RemoteDareState,
): Promise<RpcResult> {
  return rpcSession("cancel_remote_dare_acceptance", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_round_id: state.roundId,
  });
}

export async function finishRemoteDare(
  session: RemoteGameSession,
  state: RemoteDareState,
  completed: boolean,
): Promise<RpcResult> {
  return rpcSession("finish_remote_dare", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_round_id: state.roundId,
    p_completed: completed,
  });
}
