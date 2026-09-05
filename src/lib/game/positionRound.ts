import { localPlayStorage } from "./localPlayStorage";
import {
  consumeCandidate,
  drawNextPositionCard,
  peekCandidateHand,
  toPositionCard,
  type PositionCard,
  type PositionDeckState,
} from "./positionDeck";

/**
 * POSITION CARDS — round state machine.
 * Kept separate from the deck engine (shuffle/no-repeat bookkeeping) and
 * from the face-down UI, so a future Scratch Engine can call
 * `drawNextPositionCard()` directly and use `card.imageUrl` under a
 * scratch layer without depending on this round/flip flow at all.
 */

export type PositionRoundStatus = "choosing" | "revealed" | "accepted";

export interface PositionRoundState {
  id: string;
  candidateIds: number[];
  selectedId: number | null;
  acceptedId: number | null;
  redrawUsed: boolean;
  status: PositionRoundStatus;
  createdAt: string;
  updatedAt: string;
}

export const POSITION_ROUND_STORAGE_KEY = "after-hours:position-round:v1";

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

/** Starts a new round: peeks a fresh face-down hand without consuming it. */
export function startPositionRound(deck: PositionDeckState): {
  deck: PositionDeckState;
  round: PositionRoundState | null;
} {
  const { state, candidateIds } = peekCandidateHand(deck);
  if (candidateIds.length === 0) return { deck: state, round: null };
  const now = new Date().toISOString();
  const round: PositionRoundState = {
    id: uid(),
    candidateIds,
    selectedId: null,
    acceptedId: null,
    redrawUsed: false,
    status: "choosing",
    createdAt: now,
    updatedAt: now,
  };
  return { deck: state, round };
}

/**
 * Selects one of the face-down candidates by id — the reveal action. This
 * is the point the card is actually consumed from the shuffle bag.
 * No-ops (returns the inputs unchanged) if the round isn't awaiting a
 * choice, guarding against double-click / rapid-tap / re-render / Strict
 * Mode re-invocation consuming two cards for one round.
 */
export function selectCandidate(
  deck: PositionDeckState,
  round: PositionRoundState,
  id: number,
): { deck: PositionDeckState; round: PositionRoundState; card: PositionCard | null } {
  if (round.status !== "choosing" || !round.candidateIds.includes(id)) {
    return { deck, round, card: null };
  }
  const { state, card } = consumeCandidate(deck, id);
  const now = new Date().toISOString();
  return {
    deck: state,
    round: { ...round, selectedId: id, status: "revealed", updatedAt: now },
    card,
  };
}

/**
 * One redraw per round: the currently revealed card was already consumed
 * on selection, so this only draws its replacement — it never returns an
 * already-shown card to the deck. No-ops if a redraw was already used or
 * the round isn't in the revealed state.
 */
export function redrawCurrent(
  deck: PositionDeckState,
  round: PositionRoundState,
): { deck: PositionDeckState; round: PositionRoundState; card: PositionCard | null } {
  if (round.status !== "revealed" || round.redrawUsed || round.selectedId === null) {
    return { deck, round, card: null };
  }
  const { state, card } = drawNextPositionCard(deck);
  const now = new Date().toISOString();
  if (!card) {
    // Deck genuinely has nothing left to redraw into (e.g. a 1-card
    // library) — leave the current reveal in place, just lock the button.
    return { deck: state, round: { ...round, redrawUsed: true, updatedAt: now }, card: null };
  }
  return {
    deck: state,
    round: { ...round, selectedId: card.id, redrawUsed: true, updatedAt: now },
    card,
  };
}

/** Locks in the currently revealed card as the round's result. */
export function acceptCurrent(round: PositionRoundState): PositionRoundState {
  if (round.status !== "revealed" || round.selectedId === null) return round;
  return {
    ...round,
    acceptedId: round.selectedId,
    status: "accepted",
    updatedAt: new Date().toISOString(),
  };
}

export function selectedCard(round: PositionRoundState): PositionCard | null {
  return round.selectedId !== null ? toPositionCard(round.selectedId) : null;
}

/* ------------------------------------------------------------ persistence */

export function loadPositionRoundState(): PositionRoundState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localPlayStorage.getItem(POSITION_ROUND_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PositionRoundState>;
    if (
      !parsed ||
      typeof parsed.id !== "string" ||
      !Array.isArray(parsed.candidateIds) ||
      typeof parsed.status !== "string"
    ) {
      return null;
    }
    return parsed as PositionRoundState;
  } catch {
    return null;
  }
}

export function savePositionRoundState(round: PositionRoundState | null) {
  if (typeof window === "undefined") return;
  try {
    if (round) {
      localPlayStorage.setItem(POSITION_ROUND_STORAGE_KEY, JSON.stringify(round));
    } else {
      localPlayStorage.removeItem(POSITION_ROUND_STORAGE_KEY);
    }
  } catch {
    /* storage unavailable — round stays in memory */
  }
}
