import { localPlayStorage } from "./localPlayStorage";
import { STORAGE_KEY } from "./constants";
import {
  consumeCandidate,
  peekCandidateHand,
  toPositionCard,
  type PositionCard,
  type PositionDeckState,
} from "./positionDeck";
import type { PlayerSlot } from "./types";

export type PositionNightStatus = "setup" | "choosing" | "ready" | "executing" | "completed";

export type PositionRating = "love" | "good" | "okay" | "skip";
export type PositionHandLayout = "fan" | "grid" | "row" | "stack";

export interface PositionNightExecution {
  positionId: number;
  durationMs: number;
  rating: PositionRating | null;
  favorite: boolean;
  repeat: boolean;
  completedAt: string;
}

export interface PositionNightTimer {
  runningSince: string | null;
  accumulatedMs: number;
}

export interface PositionNightState {
  version: 2;
  id: string;
  sessionId: string | null;
  status: PositionNightStatus;
  targetCount: number;
  turn: PlayerSlot;
  layout: PositionHandLayout;
  offeredIds: number[];
  currentCandidateIds: number[];
  selectedIds: number[];
  executionIndex: number;
  timer: PositionNightTimer;
  executions: PositionNightExecution[];
  createdAt: string;
  updatedAt: string;
}

export const POSITION_NIGHT_STORAGE_KEY = "after-hours:position-night:v2";
export const POSITION_NIGHT_HAND_SIZE = 6;

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

const other = (slot: PlayerSlot): PlayerSlot => (slot === "player1" ? "player2" : "player1");

const uniq = (ids: number[]) => Array.from(new Set(ids));

const sharedOfferKey = (sessionId: string) => `after-hours:position-reward-offers:v1:${sessionId}`;

function isHandLayout(value: unknown): value is PositionHandLayout {
  return value === "fan" || value === "grid" || value === "row" || value === "stack";
}

function currentLocalSessionId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localPlayStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { session?: { id?: unknown } | null };
    return typeof parsed.session?.id === "string" ? parsed.session.id : null;
  } catch {
    return null;
  }
}

function loadSharedOfferedIds(sessionId: string): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localPlayStorage.getItem(sharedOfferKey(sessionId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { offeredIds?: unknown };
    return Array.isArray(parsed.offeredIds)
      ? parsed.offeredIds.filter((id): id is number => typeof id === "number")
      : [];
  } catch {
    return [];
  }
}

function saveSharedOfferedIds(sessionId: string, offeredIds: number[]) {
  if (typeof window === "undefined") return;
  try {
    localPlayStorage.setItem(
      sharedOfferKey(sessionId),
      JSON.stringify({ version: 1, sessionId, offeredIds: uniq(offeredIds) }),
    );
  } catch {
    /* the round-local offeredIds still enforce no-repeat inside this screen */
  }
}

export function createPositionNight(
  targetCount: number,
  startingPlayer: PlayerSlot = "player1",
  layout: PositionHandLayout = "fan",
): PositionNightState {
  const now = new Date().toISOString();
  return {
    version: 2,
    id: uid(),
    sessionId: currentLocalSessionId(),
    status: "choosing",
    targetCount: Math.max(1, Math.floor(targetCount)),
    turn: startingPlayer,
    layout,
    offeredIds: [],
    currentCandidateIds: [],
    selectedIds: [],
    executionIndex: 0,
    timer: { runningSince: null, accumulatedMs: 0 },
    executions: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function setPositionNightLayout(
  night: PositionNightState,
  layout: PositionHandLayout,
): PositionNightState {
  return {
    ...night,
    layout,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Builds the next face-down offer without consuming cards from the global deck.
 * Every id shown in any offer is excluded for the rest of the active game night.
 * The shared offer registry is also used by board winner rewards, so a position
 * already shown in another card context cannot immediately reappear here.
 */
export function dealPositionNightCandidates(
  deck: PositionDeckState,
  night: PositionNightState,
  handSize: number = POSITION_NIGHT_HAND_SIZE,
): { deck: PositionDeckState; night: PositionNightState } {
  if (night.status !== "choosing") return { deck, night };

  const { state: advanced } = peekCandidateHand(deck, handSize);
  const sessionId = night.sessionId ?? currentLocalSessionId();
  const sharedOffered = sessionId ? loadSharedOfferedIds(sessionId) : [];
  const offered = new Set([...night.offeredIds, ...sharedOffered]);
  const selected = new Set(night.selectedIds);
  const candidateIds = advanced.remainingIds
    .filter((id) => !offered.has(id) && !selected.has(id))
    .slice(0, Math.max(1, handSize));

  if (candidateIds.length === 0) {
    return {
      deck: advanced,
      night: {
        ...night,
        currentCandidateIds: [],
        status: night.selectedIds.length > 0 ? "ready" : "choosing",
        updatedAt: new Date().toISOString(),
      },
    };
  }

  const nextOffered = uniq([...night.offeredIds, ...sharedOffered, ...candidateIds]);
  if (sessionId) saveSharedOfferedIds(sessionId, nextOffered);

  return {
    deck: advanced,
    night: {
      ...night,
      sessionId,
      currentCandidateIds: candidateIds,
      offeredIds: nextOffered,
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Selects exactly one card from the current offer. Only the selected card is
 * consumed from the long-lived shuffle bag. That keeps executed/selected
 * positions out of future suggestions until the global position cycle has
 * exhausted every active position. Unselected cards are excluded only for the
 * current active game night and become eligible again on a later session.
 */
export function selectPositionNightCard(
  deck: PositionDeckState,
  night: PositionNightState,
  id: number,
): { deck: PositionDeckState; night: PositionNightState; card: PositionCard | null } {
  if (
    night.status !== "choosing" ||
    !night.currentCandidateIds.includes(id) ||
    night.selectedIds.includes(id)
  ) {
    return { deck, night, card: null };
  }

  const consumed = consumeCandidate(deck, id);
  const selectedIds = [...night.selectedIds, id];
  const reachedTarget = selectedIds.length >= night.targetCount;

  return {
    deck: consumed.state,
    card: consumed.card,
    night: {
      ...night,
      selectedIds,
      currentCandidateIds: [],
      turn: other(night.turn),
      status: reachedTarget ? "ready" : "choosing",
      updatedAt: new Date().toISOString(),
    },
  };
}

export function startPositionNightExecution(night: PositionNightState): PositionNightState {
  if (night.status !== "ready" || night.selectedIds.length === 0) return night;
  return {
    ...night,
    status: "executing",
    executionIndex: 0,
    timer: { runningSince: null, accumulatedMs: 0 },
    updatedAt: new Date().toISOString(),
  };
}

export function currentPositionNightCard(night: PositionNightState): PositionCard | null {
  const id = night.selectedIds[night.executionIndex];
  return id === undefined ? null : toPositionCard(id);
}

export function startPositionNightTimer(
  night: PositionNightState,
  now = new Date(),
): PositionNightState {
  if (night.status !== "executing" || night.timer.runningSince) return night;
  return {
    ...night,
    timer: { ...night.timer, runningSince: now.toISOString() },
    updatedAt: now.toISOString(),
  };
}

export function pausePositionNightTimer(
  night: PositionNightState,
  now = new Date(),
): PositionNightState {
  if (!night.timer.runningSince) return night;
  const elapsed = Math.max(0, now.getTime() - new Date(night.timer.runningSince).getTime());
  return {
    ...night,
    timer: { runningSince: null, accumulatedMs: night.timer.accumulatedMs + elapsed },
    updatedAt: now.toISOString(),
  };
}

export function elapsedPositionNightMs(night: PositionNightState, now = new Date()): number {
  if (!night.timer.runningSince) return night.timer.accumulatedMs;
  return (
    night.timer.accumulatedMs +
    Math.max(0, now.getTime() - new Date(night.timer.runningSince).getTime())
  );
}

export function finishCurrentPosition(
  night: PositionNightState,
  rating: PositionRating,
  options: { favorite?: boolean; repeat?: boolean } = {},
  now = new Date(),
): PositionNightState {
  if (night.status !== "executing") return night;
  const positionId = night.selectedIds[night.executionIndex];
  if (positionId === undefined) return night;

  const durationMs = elapsedPositionNightMs(night, now);
  const executions = [
    ...night.executions,
    {
      positionId,
      durationMs,
      rating,
      favorite: options.favorite === true,
      repeat: options.repeat === true,
      completedAt: now.toISOString(),
    },
  ];
  const nextIndex = night.executionIndex + 1;
  const done = nextIndex >= night.selectedIds.length;

  return {
    ...night,
    status: done ? "completed" : "executing",
    executionIndex: nextIndex,
    timer: { runningSince: null, accumulatedMs: 0 },
    executions,
    updatedAt: now.toISOString(),
  };
}

export function loadPositionNightState(): PositionNightState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localPlayStorage.getItem(POSITION_NIGHT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PositionNightState>;
    const activeSessionId = currentLocalSessionId();
    if (
      parsed.version !== 2 ||
      typeof parsed.id !== "string" ||
      !Array.isArray(parsed.selectedIds) ||
      parsed.sessionId !== activeSessionId
    ) {
      return null;
    }

    const executions = Array.isArray(parsed.executions)
      ? parsed.executions.map((entry) => ({
          ...entry,
          favorite: entry.favorite === true,
          repeat: entry.repeat === true,
        }))
      : [];

    return {
      ...(parsed as PositionNightState),
      layout: isHandLayout(parsed.layout) ? parsed.layout : "fan",
      executions,
    };
  } catch {
    return null;
  }
}

export function savePositionNightState(night: PositionNightState | null) {
  if (typeof window === "undefined") return;
  try {
    if (night) {
      localPlayStorage.setItem(POSITION_NIGHT_STORAGE_KEY, JSON.stringify(night));
    } else {
      localPlayStorage.removeItem(POSITION_NIGHT_STORAGE_KEY);
    }
  } catch {
    /* storage unavailable — the active night remains in memory */
  }
}

export function clearPositionNightState() {
  if (typeof window === "undefined") return;
  try {
    localPlayStorage.removeItem(POSITION_NIGHT_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
