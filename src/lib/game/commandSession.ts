import { localPlayStorage } from "./localPlayStorage";
import {
  dealCommandCandidates,
  selectCommandCard,
  type CommandCard,
  type CommandDeckState,
  type CommandNightState,
  type CommandSourceFilter,
} from "./commandDeck";
import type { PlayerSlot } from "./types";

export type CommandSessionStatus = "choosing" | "ready" | "executing" | "completed";
export type CommandOutcome = "done" | "skip";

export interface CommandSessionExecution {
  commandId: string;
  outcome: CommandOutcome;
  favorite: boolean;
  repeat: boolean;
  completedAt: string;
}

export interface CommandSessionState {
  version: 1;
  id: string;
  sessionId: string;
  status: CommandSessionStatus;
  targetCount: number;
  turn: PlayerSlot;
  source: CommandSourceFilter;
  currentCandidateIds: string[];
  selectedIds: string[];
  executionIndex: number;
  executions: CommandSessionExecution[];
  createdAt: string;
  updatedAt: string;
}

export const COMMAND_SESSION_STORAGE_KEY = "after-hours:command-session:v1";
export const COMMAND_SESSION_HAND_SIZE = 6;

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

const other = (slot: PlayerSlot): PlayerSlot => (slot === "player1" ? "player2" : "player1");

export function createCommandSession(
  sessionId: string,
  targetCount: number,
  startingPlayer: PlayerSlot = "player1",
): CommandSessionState {
  const now = new Date().toISOString();
  return {
    version: 1,
    id: uid(),
    sessionId,
    status: "choosing",
    targetCount: Math.max(1, Math.floor(targetCount)),
    turn: startingPlayer,
    source: "all",
    currentCandidateIds: [],
    selectedIds: [],
    executionIndex: 0,
    executions: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function dealCommandSessionCandidates(
  deck: CommandDeckState,
  sharedNight: CommandNightState,
  session: CommandSessionState,
  source: CommandSourceFilter = session.source,
  handSize: number = COMMAND_SESSION_HAND_SIZE,
): {
  deck: CommandDeckState;
  sharedNight: CommandNightState;
  session: CommandSessionState;
  cards: CommandCard[];
} {
  if (session.status !== "choosing") {
    return { deck, sharedNight, session, cards: [] };
  }

  const result = dealCommandCandidates(deck, sharedNight, session.turn, source, handSize);
  const now = new Date().toISOString();
  return {
    deck: result.deck,
    sharedNight: result.night,
    cards: result.cards,
    session: {
      ...session,
      source,
      currentCandidateIds: result.cards.map((card) => card.id),
      updatedAt: now,
    },
  };
}

export function selectCommandSessionCard(
  deck: CommandDeckState,
  sharedNight: CommandNightState,
  session: CommandSessionState,
  id: string,
): {
  deck: CommandDeckState;
  sharedNight: CommandNightState;
  session: CommandSessionState;
  card: CommandCard | null;
} {
  if (
    session.status !== "choosing" ||
    !session.currentCandidateIds.includes(id) ||
    session.selectedIds.includes(id)
  ) {
    return { deck, sharedNight, session, card: null };
  }

  const result = selectCommandCard(deck, sharedNight, id);
  if (!result.card) return { deck, sharedNight, session, card: null };

  const selectedIds = [...session.selectedIds, id];
  const reachedTarget = selectedIds.length >= session.targetCount;
  return {
    deck: result.deck,
    sharedNight: result.night,
    card: result.card,
    session: {
      ...session,
      selectedIds,
      currentCandidateIds: [],
      turn: other(session.turn),
      status: reachedTarget ? "ready" : "choosing",
      updatedAt: new Date().toISOString(),
    },
  };
}

export function forceCommandSessionReady(session: CommandSessionState): CommandSessionState {
  if (session.status !== "choosing" || session.selectedIds.length === 0) return session;
  return {
    ...session,
    status: "ready",
    currentCandidateIds: [],
    updatedAt: new Date().toISOString(),
  };
}

export function startCommandSessionExecution(session: CommandSessionState): CommandSessionState {
  if (session.status !== "ready" || session.selectedIds.length === 0) return session;
  return {
    ...session,
    status: "executing",
    executionIndex: 0,
    updatedAt: new Date().toISOString(),
  };
}

export function currentCommandSessionId(session: CommandSessionState): string | null {
  return session.selectedIds[session.executionIndex] ?? null;
}

export function finishCurrentCommand(
  session: CommandSessionState,
  input: { outcome: CommandOutcome; favorite?: boolean; repeat?: boolean },
  now = new Date(),
): CommandSessionState {
  if (session.status !== "executing") return session;
  const commandId = currentCommandSessionId(session);
  if (!commandId) return session;

  const executions: CommandSessionExecution[] = [
    ...session.executions,
    {
      commandId,
      outcome: input.outcome,
      favorite: input.favorite === true,
      repeat: input.repeat === true,
      completedAt: now.toISOString(),
    },
  ];
  const nextIndex = session.executionIndex + 1;
  const done = nextIndex >= session.selectedIds.length;

  return {
    ...session,
    status: done ? "completed" : "executing",
    executionIndex: nextIndex,
    executions,
    updatedAt: now.toISOString(),
  };
}

export function loadCommandSessionState(sessionId: string): CommandSessionState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localPlayStorage.getItem(COMMAND_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CommandSessionState>;
    if (
      parsed.version !== 1 ||
      typeof parsed.id !== "string" ||
      parsed.sessionId !== sessionId ||
      !Array.isArray(parsed.currentCandidateIds) ||
      !Array.isArray(parsed.selectedIds) ||
      !Array.isArray(parsed.executions)
    ) {
      return null;
    }
    return parsed as CommandSessionState;
  } catch {
    return null;
  }
}

/** Persist a concrete active session. Null is intentionally a no-op so the
 * first render cannot erase a resumable session before hydration finishes. */
export function saveCommandSessionState(session: CommandSessionState | null) {
  if (typeof window === "undefined" || !session) return;
  try {
    localPlayStorage.setItem(COMMAND_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    /* the active command night remains usable in memory */
  }
}

export function clearCommandSessionState() {
  if (typeof window === "undefined") return;
  try {
    localPlayStorage.removeItem(COMMAND_SESSION_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
