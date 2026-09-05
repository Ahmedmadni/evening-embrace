import { localPlayStorage } from "./localPlayStorage";
import {
  consumeCandidate,
  drawNextPositionCard,
  peekCandidateHand,
  toPositionCard,
  type PositionCard,
  type PositionDeckState,
} from "./positionDeck";
import type { PlayerSlot } from "./types";

/**
 * SCRATCH NIGHT — round state machine.
 * Chooses nothing itself: every image comes from the shared Position Deck
 * (positionDeck.ts) via the same peek/consume contract Position Cards uses,
 * so both games draw from one no-repeat pool. This module only tracks the
 * round's lifecycle (player, token, scratch progress) — the scratch *gesture*
 * lives entirely in the ScratchCard component, and is never referenced here.
 *
 * Token consumption point (see docs/scratch-engine.md): exactly one Scratch
 * Token is spent the moment the player confirms "ابدأ بطاقة الخدش" —
 * i.e. the `startPaidRound` transition below, guarded by `tokenConsumed`.
 * Opening the route, refreshing, or merely viewing the intro never spends
 * a token; a redraw within the same round never spends a second one.
 */

export type ScratchRoundStatus = "intro" | "choosing" | "scratching" | "revealed" | "accepted";

export const SCRATCH_REVEAL_THRESHOLD = 0.6;
export const SCRATCH_TOKEN_COST = 1;

export interface ScratchRoundState {
  id: string;
  playerId: PlayerSlot | null;
  candidateIds: number[];
  selectedPositionId: number | null;
  tokenConsumed: boolean;
  scratchProgress: number;
  redrawUsed: boolean;
  status: ScratchRoundStatus;
  acceptedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const SCRATCH_ROUND_STORAGE_KEY = "after-hours:scratch-round:v1";

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

export function createIntroRound(): ScratchRoundState {
  const now = new Date().toISOString();
  return {
    id: uid(),
    playerId: null,
    candidateIds: [],
    selectedPositionId: null,
    tokenConsumed: false,
    scratchProgress: 0,
    redrawUsed: false,
    status: "intro",
    acceptedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function choosePlayer(round: ScratchRoundState, playerId: PlayerSlot): ScratchRoundState {
  if (round.status !== "intro") return round;
  return { ...round, playerId, updatedAt: new Date().toISOString() };
}

/**
 * The single token-spend transition. The route is responsible for calling
 * the wallet's spendCurrency() exactly once alongside this — guarded by
 * `round.tokenConsumed` — before peeking the face-down hand.
 */
export function startPaidRound(
  deck: PositionDeckState,
  round: ScratchRoundState,
): { deck: PositionDeckState; round: ScratchRoundState } {
  if (round.status !== "intro" || !round.playerId || round.tokenConsumed) {
    return { deck, round };
  }
  const { state, candidateIds } = peekCandidateHand(deck);
  const now = new Date().toISOString();
  return {
    deck: state,
    round: {
      ...round,
      candidateIds,
      tokenConsumed: true,
      status: candidateIds.length > 0 ? "choosing" : "intro",
      updatedAt: now,
    },
  };
}

/** Selects a face-down candidate — consumes it from the shared deck and starts scratching. */
export function selectScratchCandidate(
  deck: PositionDeckState,
  round: ScratchRoundState,
  id: number,
): { deck: PositionDeckState; round: ScratchRoundState; card: PositionCard | null } {
  if (round.status !== "choosing" || !round.candidateIds.includes(id)) {
    return { deck, round, card: null };
  }
  const { state, card } = consumeCandidate(deck, id);
  const now = new Date().toISOString();
  return {
    deck: state,
    round: {
      ...round,
      selectedPositionId: id,
      scratchProgress: 0,
      status: "scratching",
      updatedAt: now,
    },
    card,
  };
}

/** Monotonic progress update (0..1) — never regresses, e.g. from a stale event. */
export function updateScratchProgress(
  round: ScratchRoundState,
  progress: number,
): ScratchRoundState {
  if (round.status !== "scratching") return round;
  const clamped = Math.max(0, Math.min(1, progress));
  if (clamped <= round.scratchProgress) return round;
  const next: ScratchRoundState = {
    ...round,
    scratchProgress: clamped,
    updatedAt: new Date().toISOString(),
  };
  if (clamped >= SCRATCH_REVEAL_THRESHOLD) {
    next.scratchProgress = 1;
    next.status = "revealed";
  }
  return next;
}

/** Manual/accessibility reveal fallback (canvas unsupported, or explicit skip). */
export function forceReveal(round: ScratchRoundState): ScratchRoundState {
  if (round.status !== "scratching") return round;
  return { ...round, scratchProgress: 1, status: "revealed", updatedAt: new Date().toISOString() };
}

/**
 * One redraw per round: the current card was already consumed from the
 * deck on selection, so this only draws its replacement — no second token,
 * no card returned to the pool. Allowed from "revealed" (the normal
 * player-initiated redraw) as well as "scratching" (an image load failure
 * caught before the player finished scratching still counts against the
 * same single redraw allowance — see docs/scratch-engine.md).
 */
export function redrawScratch(
  deck: PositionDeckState,
  round: ScratchRoundState,
): { deck: PositionDeckState; round: ScratchRoundState; card: PositionCard | null } {
  const redrawableStatus = round.status === "revealed" || round.status === "scratching";
  if (!redrawableStatus || round.redrawUsed || round.selectedPositionId === null) {
    return { deck, round, card: null };
  }
  const { state, card } = drawNextPositionCard(deck);
  const now = new Date().toISOString();
  if (!card) {
    return { deck: state, round: { ...round, redrawUsed: true, updatedAt: now }, card: null };
  }
  return {
    deck: state,
    round: {
      ...round,
      selectedPositionId: card.id,
      scratchProgress: 0,
      redrawUsed: true,
      status: "scratching",
      updatedAt: now,
    },
    card,
  };
}

/**
 * Recovery path for a broken image after the one allowed redraw is spent:
 * re-peeks a fresh face-down hand (no new token, no new redraw) so the
 * player can pick a replacement instead of getting stuck. The already
 * broken/consumed card is not returned to the deck.
 */
export function returnToChoosing(
  deck: PositionDeckState,
  round: ScratchRoundState,
): { deck: PositionDeckState; round: ScratchRoundState } {
  if (!round.tokenConsumed) return { deck, round };
  const { state, candidateIds } = peekCandidateHand(deck);
  const now = new Date().toISOString();
  return {
    deck: state,
    round: {
      ...round,
      candidateIds,
      selectedPositionId: null,
      scratchProgress: 0,
      status: candidateIds.length > 0 ? "choosing" : "intro",
      updatedAt: now,
    },
  };
}

export function acceptScratchResult(round: ScratchRoundState): ScratchRoundState {
  if (round.status !== "revealed" || round.selectedPositionId === null) return round;
  const now = new Date().toISOString();
  return { ...round, status: "accepted", acceptedAt: now, updatedAt: now };
}

export function selectedScratchCard(round: ScratchRoundState): PositionCard | null {
  return round.selectedPositionId !== null ? toPositionCard(round.selectedPositionId) : null;
}

/* ------------------------------------------------------------ persistence */

export function loadScratchRoundState(): ScratchRoundState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localPlayStorage.getItem(SCRATCH_ROUND_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ScratchRoundState>;
    if (!parsed || typeof parsed.id !== "string" || typeof parsed.status !== "string") return null;
    const round = parsed as ScratchRoundState;
    // A refreshed mid-scratch canvas can't be restored (no raw pixels are
    // ever persisted) — resume the same status/image but with a freshly
    // covered surface. See docs/scratch-engine.md.
    if (round.status === "scratching" && round.scratchProgress > 0) {
      return { ...round, scratchProgress: 0 };
    }
    return round;
  } catch {
    return null;
  }
}

export function saveScratchRoundState(round: ScratchRoundState | null) {
  if (typeof window === "undefined") return;
  try {
    if (round) {
      localPlayStorage.setItem(SCRATCH_ROUND_STORAGE_KEY, JSON.stringify(round));
    } else {
      localPlayStorage.removeItem(SCRATCH_ROUND_STORAGE_KEY);
    }
  } catch {
    /* storage unavailable — round stays in memory */
  }
}
