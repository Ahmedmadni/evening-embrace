import { activePositionIds, toPositionCard, type PositionCard } from "@/lib/game/positionDeck";
import type {
  PositionHandLayout,
  PositionRating,
} from "@/lib/game/positionNight";
import type { PlayerSlot } from "@/lib/game/types";
import type { RemoteGameSession } from "@/lib/remote/remoteSession";
import { getSupabaseClient } from "@/lib/supabase/client";

export type RemotePositionStatus = "choosing" | "ready" | "executing" | "completed";

export type RemotePositionExecution = {
  positionId: number;
  durationMs: number;
  rating: PositionRating;
  favorite: boolean;
  repeat: boolean;
  completedAt: string;
};

export type RemotePositionTimer = {
  runningSince: string | null;
  accumulatedMs: number;
};

export type RemotePositionState = {
  version: 1;
  game: "positions";
  nightId: string;
  status: RemotePositionStatus;
  targetCount: number;
  turn: PlayerSlot;
  layout: PositionHandLayout;
  offeredIds: number[];
  candidateIds: number[];
  selectedIds: number[];
  executionIndex: number;
  timer: RemotePositionTimer;
  executions: RemotePositionExecution[];
};

type RpcResult = {
  session: RemoteGameSession | null;
  conflict: boolean;
  error: string | null;
};

const layouts: PositionHandLayout[] = ["fan", "grid", "row", "stack"];
const ratings: PositionRating[] = ["love", "good", "okay", "skip"];

function numberList(value: unknown): number[] {
  return Array.isArray(value)
    ? value.filter((item): item is number => Number.isInteger(item) && Number(item) > 0)
    : [];
}

function isSlot(value: unknown): value is PlayerSlot {
  return value === "player1" || value === "player2";
}

function isLayout(value: unknown): value is PositionHandLayout {
  return layouts.includes(value as PositionHandLayout);
}

function isStatus(value: unknown): value is RemotePositionStatus {
  return value === "choosing" || value === "ready" || value === "executing" || value === "completed";
}

function parseExecutions(value: unknown): RemotePositionExecution[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const raw = item as Partial<RemotePositionExecution>;
    if (
      !Number.isInteger(raw.positionId) ||
      typeof raw.durationMs !== "number" ||
      !ratings.includes(raw.rating as PositionRating) ||
      typeof raw.completedAt !== "string"
    ) {
      return [];
    }
    return [
      {
        positionId: raw.positionId as number,
        durationMs: Math.max(0, raw.durationMs),
        rating: raw.rating as PositionRating,
        favorite: raw.favorite === true,
        repeat: raw.repeat === true,
        completedAt: raw.completedAt,
      },
    ];
  });
}

export function parseRemotePositionState(
  session: RemoteGameSession | null,
): RemotePositionState | null {
  if (!session || session.current_game !== "positions") return null;
  const raw = session.state as Partial<RemotePositionState>;
  if (
    raw.version !== 1 ||
    raw.game !== "positions" ||
    typeof raw.nightId !== "string" ||
    !isStatus(raw.status) ||
    !isSlot(raw.turn) ||
    !isLayout(raw.layout) ||
    !Number.isInteger(raw.targetCount)
  ) {
    return null;
  }

  const timerRaw = raw.timer as Partial<RemotePositionTimer> | undefined;
  return {
    version: 1,
    game: "positions",
    nightId: raw.nightId,
    status: raw.status,
    targetCount: raw.targetCount as number,
    turn: raw.turn,
    layout: raw.layout,
    offeredIds: numberList(raw.offeredIds),
    candidateIds: numberList(raw.candidateIds),
    selectedIds: numberList(raw.selectedIds),
    executionIndex:
      typeof raw.executionIndex === "number" && raw.executionIndex >= 0
        ? Math.floor(raw.executionIndex)
        : 0,
    timer: {
      runningSince: typeof timerRaw?.runningSince === "string" ? timerRaw.runningSince : null,
      accumulatedMs:
        typeof timerRaw?.accumulatedMs === "number" && timerRaw.accumulatedMs >= 0
          ? timerRaw.accumulatedMs
          : 0,
    },
    executions: parseExecutions(raw.executions),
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

export function currentRemotePositionCard(state: RemotePositionState): PositionCard | null {
  const id = state.selectedIds[state.executionIndex];
  return id === undefined ? null : toPositionCard(id);
}

export function elapsedRemotePositionMs(
  state: RemotePositionState,
  now = new Date(),
): number {
  if (!state.timer.runningSince) return state.timer.accumulatedMs;
  const start = new Date(state.timer.runningSince).getTime();
  if (!Number.isFinite(start)) return state.timer.accumulatedMs;
  return state.timer.accumulatedMs + Math.max(0, now.getTime() - start);
}

export async function startRemotePositionNight(
  session: RemoteGameSession,
  targetCount: 3 | 5 | 7 | 10,
  layout: PositionHandLayout,
): Promise<RpcResult> {
  return rpcSession("start_remote_position_night", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_target_count: targetCount,
    p_layout: layout,
    p_active_ids: activePositionIds(),
  });
}

export async function dealRemotePositionCandidates(
  session: RemoteGameSession,
  state: RemotePositionState,
): Promise<RpcResult> {
  return rpcSession("deal_remote_position_candidates", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_night_id: state.nightId,
    p_active_ids: activePositionIds(),
  });
}

export async function selectRemotePositionCard(
  session: RemoteGameSession,
  state: RemotePositionState,
  positionId: number,
): Promise<RpcResult> {
  return rpcSession("select_remote_position_card", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_night_id: state.nightId,
    p_position_id: positionId,
  });
}

export async function startRemotePositionExecution(
  session: RemoteGameSession,
  state: RemotePositionState,
): Promise<RpcResult> {
  return rpcSession("start_remote_position_execution", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_night_id: state.nightId,
  });
}

export async function startRemotePositionTimer(
  session: RemoteGameSession,
  state: RemotePositionState,
): Promise<RpcResult> {
  return rpcSession("start_remote_position_timer", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_night_id: state.nightId,
  });
}

export async function pauseRemotePositionTimer(
  session: RemoteGameSession,
  state: RemotePositionState,
): Promise<RpcResult> {
  return rpcSession("pause_remote_position_timer", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_night_id: state.nightId,
  });
}

export async function finishRemotePosition(
  session: RemoteGameSession,
  state: RemotePositionState,
  rating: PositionRating,
  feedback: { favorite: boolean; repeat: boolean },
): Promise<RpcResult> {
  return rpcSession("finish_remote_position", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_night_id: state.nightId,
    p_rating: rating,
    p_favorite: feedback.favorite,
    p_repeat: feedback.repeat,
  });
}
