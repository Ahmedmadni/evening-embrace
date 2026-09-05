import { localPlayStorage } from "./localPlayStorage";
import type { PositionRating } from "./positionNight";
import type { PlayerSlot } from "./types";

export type MixedCardKind = "position" | "command";
export type MixedCardNightStatus = "choosing" | "ready" | "executing" | "completed";

export interface MixedCardSelection {
  key: string;
  kind: MixedCardKind;
  positionId?: number;
  commandId?: string;
  pickedBy: PlayerSlot;
}

export interface MixedPositionExecution {
  kind: "position";
  key: string;
  positionId: number;
  durationMs: number;
  rating: PositionRating;
  favorite: boolean;
  repeat: boolean;
  completedAt: string;
}

export interface MixedCommandExecution {
  kind: "command";
  key: string;
  commandId: string;
  outcome: "done" | "skip";
  favorite: boolean;
  repeat: boolean;
  completedAt: string;
}

export type MixedCardExecution = MixedPositionExecution | MixedCommandExecution;

export interface MixedCardTimer {
  runningSince: string | null;
  accumulatedMs: number;
}

export interface MixedCardNightState {
  version: 1;
  id: string;
  sessionId: string;
  status: MixedCardNightStatus;
  targetCount: number;
  turn: PlayerSlot;
  candidateKind: MixedCardKind;
  currentPositionCandidateIds: number[];
  currentCommandCandidateIds: string[];
  positionOfferedIds: number[];
  selections: MixedCardSelection[];
  executionIndex: number;
  timer: MixedCardTimer;
  executions: MixedCardExecution[];
  createdAt: string;
  updatedAt: string;
}

export const MIXED_CARD_NIGHT_STORAGE_KEY = "after-hours:mixed-card-night:v1";

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

const other = (slot: PlayerSlot): PlayerSlot => (slot === "player1" ? "player2" : "player1");

function nextKind(selectionCount: number): MixedCardKind {
  return selectionCount % 2 === 0 ? "position" : "command";
}

export function createMixedCardNight(
  sessionId: string,
  targetCount: number,
  startingPlayer: PlayerSlot = "player1",
): MixedCardNightState {
  const now = new Date().toISOString();
  return {
    version: 1,
    id: uid(),
    sessionId,
    status: "choosing",
    targetCount: Math.max(1, Math.floor(targetCount)),
    turn: startingPlayer,
    candidateKind: "position",
    currentPositionCandidateIds: [],
    currentCommandCandidateIds: [],
    positionOfferedIds: [],
    selections: [],
    executionIndex: 0,
    timer: { runningSince: null, accumulatedMs: 0 },
    executions: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function setMixedPositionCandidates(
  state: MixedCardNightState,
  ids: number[],
): MixedCardNightState {
  if (state.status !== "choosing" || state.candidateKind !== "position") return state;
  return {
    ...state,
    currentPositionCandidateIds: ids,
    currentCommandCandidateIds: [],
    positionOfferedIds: Array.from(new Set([...state.positionOfferedIds, ...ids])),
    updatedAt: new Date().toISOString(),
  };
}

export function setMixedCommandCandidates(
  state: MixedCardNightState,
  ids: string[],
): MixedCardNightState {
  if (state.status !== "choosing" || state.candidateKind !== "command") return state;
  return {
    ...state,
    currentCommandCandidateIds: ids,
    currentPositionCandidateIds: [],
    updatedAt: new Date().toISOString(),
  };
}

export function selectMixedPosition(
  state: MixedCardNightState,
  positionId: number,
): MixedCardNightState {
  if (
    state.status !== "choosing" ||
    state.candidateKind !== "position" ||
    !state.currentPositionCandidateIds.includes(positionId)
  ) {
    return state;
  }
  return appendSelection(state, {
    key: `position:${positionId}`,
    kind: "position",
    positionId,
    pickedBy: state.turn,
  });
}

export function selectMixedCommand(
  state: MixedCardNightState,
  commandId: string,
): MixedCardNightState {
  if (
    state.status !== "choosing" ||
    state.candidateKind !== "command" ||
    !state.currentCommandCandidateIds.includes(commandId)
  ) {
    return state;
  }
  return appendSelection(state, {
    key: `command:${commandId}`,
    kind: "command",
    commandId,
    pickedBy: state.turn,
  });
}

function appendSelection(
  state: MixedCardNightState,
  selection: MixedCardSelection,
): MixedCardNightState {
  const selections = [...state.selections, selection];
  const ready = selections.length >= state.targetCount;
  return {
    ...state,
    selections,
    status: ready ? "ready" : "choosing",
    turn: other(state.turn),
    candidateKind: nextKind(selections.length),
    currentPositionCandidateIds: [],
    currentCommandCandidateIds: [],
    updatedAt: new Date().toISOString(),
  };
}

export function forceMixedCardNightReady(state: MixedCardNightState): MixedCardNightState {
  if (state.status !== "choosing" || state.selections.length === 0) return state;
  return {
    ...state,
    status: "ready",
    currentPositionCandidateIds: [],
    currentCommandCandidateIds: [],
    updatedAt: new Date().toISOString(),
  };
}

export function startMixedCardNightExecution(state: MixedCardNightState): MixedCardNightState {
  if (state.status !== "ready" || state.selections.length === 0) return state;
  return {
    ...state,
    status: "executing",
    executionIndex: 0,
    timer: { runningSince: null, accumulatedMs: 0 },
    updatedAt: new Date().toISOString(),
  };
}

export function currentMixedSelection(state: MixedCardNightState): MixedCardSelection | null {
  return state.selections[state.executionIndex] ?? null;
}

export function startMixedTimer(
  state: MixedCardNightState,
  now = new Date(),
): MixedCardNightState {
  const current = currentMixedSelection(state);
  if (state.status !== "executing" || current?.kind !== "position" || state.timer.runningSince) {
    return state;
  }
  return {
    ...state,
    timer: { ...state.timer, runningSince: now.toISOString() },
    updatedAt: now.toISOString(),
  };
}

export function pauseMixedTimer(
  state: MixedCardNightState,
  now = new Date(),
): MixedCardNightState {
  if (!state.timer.runningSince) return state;
  const elapsed = Math.max(0, now.getTime() - new Date(state.timer.runningSince).getTime());
  return {
    ...state,
    timer: { runningSince: null, accumulatedMs: state.timer.accumulatedMs + elapsed },
    updatedAt: now.toISOString(),
  };
}

export function elapsedMixedTimerMs(state: MixedCardNightState, now = new Date()): number {
  if (!state.timer.runningSince) return state.timer.accumulatedMs;
  return (
    state.timer.accumulatedMs +
    Math.max(0, now.getTime() - new Date(state.timer.runningSince).getTime())
  );
}

export function finishMixedPosition(
  state: MixedCardNightState,
  input: { rating: PositionRating; favorite?: boolean; repeat?: boolean },
  now = new Date(),
): MixedCardNightState {
  const current = currentMixedSelection(state);
  if (state.status !== "executing" || current?.kind !== "position" || current.positionId === undefined) {
    return state;
  }
  const execution: MixedPositionExecution = {
    kind: "position",
    key: current.key,
    positionId: current.positionId,
    durationMs: elapsedMixedTimerMs(state, now),
    rating: input.rating,
    favorite: input.favorite === true,
    repeat: input.repeat === true,
    completedAt: now.toISOString(),
  };
  return advanceExecution(state, execution, now);
}

export function finishMixedCommand(
  state: MixedCardNightState,
  input: { outcome: "done" | "skip"; favorite?: boolean; repeat?: boolean },
  now = new Date(),
): MixedCardNightState {
  const current = currentMixedSelection(state);
  if (state.status !== "executing" || current?.kind !== "command" || !current.commandId) {
    return state;
  }
  const execution: MixedCommandExecution = {
    kind: "command",
    key: current.key,
    commandId: current.commandId,
    outcome: input.outcome,
    favorite: input.favorite === true,
    repeat: input.repeat === true,
    completedAt: now.toISOString(),
  };
  return advanceExecution(state, execution, now);
}

function advanceExecution(
  state: MixedCardNightState,
  execution: MixedCardExecution,
  now: Date,
): MixedCardNightState {
  if (state.executions.some((item) => item.key === execution.key)) return state;
  const executions = [...state.executions, execution];
  const nextIndex = state.executionIndex + 1;
  const completed = nextIndex >= state.selections.length;
  return {
    ...state,
    executions,
    executionIndex: nextIndex,
    status: completed ? "completed" : "executing",
    timer: { runningSince: null, accumulatedMs: 0 },
    updatedAt: now.toISOString(),
  };
}

export function loadMixedCardNight(sessionId: string): MixedCardNightState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localPlayStorage.getItem(MIXED_CARD_NIGHT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MixedCardNightState>;
    if (
      parsed.version !== 1 ||
      parsed.sessionId !== sessionId ||
      typeof parsed.id !== "string" ||
      !Array.isArray(parsed.selections) ||
      !Array.isArray(parsed.executions) ||
      !Array.isArray(parsed.positionOfferedIds) ||
      !Array.isArray(parsed.currentPositionCandidateIds) ||
      !Array.isArray(parsed.currentCommandCandidateIds)
    ) {
      return null;
    }

    const restored = parsed as MixedCardNightState;
    if (
      restored.status === "choosing" &&
      restored.candidateKind === "command" &&
      restored.currentCommandCandidateIds.length > 0
    ) {
      // Command candidate cards are held in component memory, unlike Position
      // ids. Clearing only the visible command hand makes the component deal a
      // fresh hand after refresh; CommandNight.offeredIds still prevents every
      // card shown before refresh from appearing again in the same night.
      return {
        ...restored,
        currentCommandCandidateIds: [],
        updatedAt: new Date().toISOString(),
      };
    }

    return restored;
  } catch {
    return null;
  }
}

export function saveMixedCardNight(state: MixedCardNightState | null) {
  if (typeof window === "undefined") return;
  try {
    if (state) localPlayStorage.setItem(MIXED_CARD_NIGHT_STORAGE_KEY, JSON.stringify(state));
    else localPlayStorage.removeItem(MIXED_CARD_NIGHT_STORAGE_KEY);
  } catch {
    /* active mixed night remains available in memory */
  }
}

export function clearMixedCardNight() {
  saveMixedCardNight(null);
}
