import { localPlayStorage } from "./localPlayStorage";
import { selectDare, type DareCard, type SelectDareOptions } from "./dares";
import type { PlayerSlot } from "./types";

/**
 * DARE BATTLE / COMMAND SYSTEM — round state machine.
 * Mirrors knowMe.ts's shape: pure functions the route wires into React
 * state + localStorage. Content selection stays entirely in dares.ts.
 */

export type DareRoundStatus = "intro" | "revealed" | "accepted" | "passed" | "completed";
export type DareMode = "dare" | "command";
export type DareSource = "standalone" | "board";

export interface DareRoundState {
  id: string;
  source: DareSource;
  mode: DareMode;
  targetPlayerId: PlayerSlot;
  /** Only set in Command Mode — the player who spent the token. */
  issuerPlayerId: PlayerSlot | null;
  dareId: string | null;
  /** A one-off, round-local custom command (Command Mode only) — never
   *  added to the built-in library. */
  customText: string | null;
  status: DareRoundStatus;
  redrawUsed: boolean;
  rewardCommitted: boolean;
  passPenaltyCommitted: boolean;
  /** Command Mode only — guards the 1 Command Token spend. */
  tokenCommitted: boolean;
  createdAt: string;
  updatedAt: string;
}

export const DARE_ROUND_STORAGE_KEY = "after-hours:dare-round:v1";
export const DARE_SESSION_STORAGE_KEY = "after-hours:dare-session:v1";

export interface DareSessionState {
  version: 1;
  gameSessionId: string;
  usedDareIds: string[];
  standaloneRoundNumber: number;
}

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

export function createEmptyDareSession(gameSessionId: string): DareSessionState {
  return { version: 1, gameSessionId, usedDareIds: [], standaloneRoundNumber: 1 };
}

export function loadDareSessionState(gameSessionId: string): DareSessionState {
  if (typeof window === "undefined") return createEmptyDareSession(gameSessionId);
  try {
    const raw = localPlayStorage.getItem(DARE_SESSION_STORAGE_KEY);
    if (!raw) return createEmptyDareSession(gameSessionId);
    const parsed = JSON.parse(raw) as Partial<DareSessionState>;
    if (parsed.gameSessionId !== gameSessionId) return createEmptyDareSession(gameSessionId);
    return {
      version: 1,
      gameSessionId,
      usedDareIds: Array.isArray(parsed.usedDareIds) ? parsed.usedDareIds : [],
      standaloneRoundNumber:
        typeof parsed.standaloneRoundNumber === "number" ? parsed.standaloneRoundNumber : 1,
    };
  } catch {
    return createEmptyDareSession(gameSessionId);
  }
}

export function saveDareSessionState(state: DareSessionState) {
  if (typeof window === "undefined") return;
  try {
    localPlayStorage.setItem(DARE_SESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable */
  }
}

export function loadDareRoundState(): DareRoundState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localPlayStorage.getItem(DARE_ROUND_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DareRoundState>;
    if (!parsed || typeof parsed.id !== "string" || typeof parsed.status !== "string") return null;
    return parsed as DareRoundState;
  } catch {
    return null;
  }
}

export function saveDareRoundState(round: DareRoundState | null) {
  if (typeof window === "undefined") return;
  try {
    if (round) localPlayStorage.setItem(DARE_ROUND_STORAGE_KEY, JSON.stringify(round));
    else localPlayStorage.removeItem(DARE_ROUND_STORAGE_KEY);
  } catch {
    /* storage unavailable */
  }
}

/* ------------------------------------------------------------ transitions */

function baseRound(source: DareSource, mode: DareMode, targetPlayerId: PlayerSlot): DareRoundState {
  const now = new Date().toISOString();
  return {
    id: uid(),
    source,
    mode,
    targetPlayerId,
    issuerPlayerId: null,
    dareId: null,
    customText: null,
    status: "intro",
    redrawUsed: false,
    rewardCommitted: false,
    passPenaltyCommitted: false,
    tokenCommitted: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function createDareIntroRound(
  source: DareSource,
  targetPlayerId: PlayerSlot,
): DareRoundState {
  return baseRound(source, "dare", targetPlayerId);
}

export function createCommandIntroRound(
  issuerPlayerId: PlayerSlot,
  targetPlayerId: PlayerSlot,
): DareRoundState {
  return { ...baseRound("standalone", "command", targetPlayerId), issuerPlayerId };
}

/** Standalone Dare Battle: draws immediately and reveals (no token gate). */
export function drawDareRound(
  round: DareRoundState,
  selectOpts: SelectDareOptions,
): { round: DareRoundState; card: DareCard | null } {
  if (round.status !== "intro" || round.mode !== "dare") return { round, card: null };
  const card = selectDare(selectOpts);
  const now = new Date().toISOString();
  if (!card) return { round: { ...round, updatedAt: now }, card: null };
  return {
    round: { ...round, dareId: card.id, status: "revealed", updatedAt: now },
    card,
  };
}

/** Command Mode: draws a command-category challenge after the token is spent. */
export function drawCommandRound(
  round: DareRoundState,
  selectOpts: SelectDareOptions,
): { round: DareRoundState; card: DareCard | null } {
  if (round.status !== "intro" || round.mode !== "command" || !round.tokenCommitted) {
    return { round, card: null };
  }
  const card = selectDare({ ...selectOpts, category: "command" });
  const now = new Date().toISOString();
  if (!card) return { round: { ...round, updatedAt: now }, card: null };
  return {
    round: { ...round, dareId: card.id, status: "revealed", updatedAt: now },
    card,
  };
}

/** Command Mode: a one-off custom challenge, round-local only. */
export function submitCustomCommand(round: DareRoundState, text: string): DareRoundState {
  if (round.status !== "intro" || round.mode !== "command" || !round.tokenCommitted) return round;
  const trimmed = text.trim();
  if (!trimmed) return round;
  return {
    ...round,
    customText: trimmed,
    status: "revealed",
    updatedAt: new Date().toISOString(),
  };
}

/** One redraw before acceptance — only for a library-drawn (non-custom) challenge. */
export function redrawDare(
  round: DareRoundState,
  selectOpts: SelectDareOptions,
  usedIds: string[],
): { round: DareRoundState; card: DareCard | null } {
  if (round.status !== "revealed" || round.redrawUsed || round.customText !== null) {
    return { round, card: null };
  }
  const excludedIds = round.dareId ? [...usedIds, round.dareId] : usedIds;
  const card = selectDare({
    ...selectOpts,
    ...(round.mode === "command" ? { category: "command" as const } : {}),
    excludedIds,
  });
  const now = new Date().toISOString();
  if (!card) return { round: { ...round, redrawUsed: true, updatedAt: now }, card: null };
  return {
    round: { ...round, dareId: card.id, redrawUsed: true, updatedAt: now },
    card,
  };
}

export function acceptDare(round: DareRoundState): DareRoundState {
  if (round.status !== "revealed") return round;
  return { ...round, status: "accepted", updatedAt: new Date().toISOString() };
}

/** Backs out of "accepted" without any penalty — never locks a player in. */
export function cancelAcceptance(round: DareRoundState): DareRoundState {
  if (round.status !== "accepted") return round;
  return { ...round, status: "revealed", updatedAt: new Date().toISOString() };
}

export function completeDare(round: DareRoundState): DareRoundState {
  if (round.status !== "accepted") return round;
  return { ...round, status: "completed", updatedAt: new Date().toISOString() };
}

/**
 * Pass is always available and never shaming — standalone Dare rounds
 * apply the pass penalty (see dares.ts's DARE_PASS_PENALTY); Command Mode
 * never penalizes a decline (consent isn't overridden by having spent the
 * token — see docs/dare-engine.md).
 */
export function passDare(round: DareRoundState): DareRoundState {
  if (round.status !== "revealed" && round.status !== "accepted") return round;
  return { ...round, status: "passed", updatedAt: new Date().toISOString() };
}
