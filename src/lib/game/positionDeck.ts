import { localPlayStorage } from "./localPlayStorage";
import { POSITION_IMAGE_IDS } from "@/generated/position-manifest";
import { isPositionIdEnabled } from "./positionMetadata";
import { SEXPOSITIONS_BY_ID, SEXPOSITIONS_CLUB_POSITIONS } from "./sexPositionsClub";
import { POSE_CATALOG_BY_ID, POSE_CATALOG_POSITIONS, SEEDFEEDER_BY_ID, SEEDFEEDER_POSITIONS } from "./poseCatalog";

/**
 * POSITION CARDS — shuffle-bag deck engine.
 * Pure, storage-agnostic (mirrors board.ts's style): the route owns
 * persistence, this module only computes the next state.
 *
 * Consumption model (see docs/position-images.md for the full writeup):
 * a card is removed from the shuffle bag the moment it is *revealed*
 * (selected from the face-down hand, or drawn as a redraw replacement) —
 * not merely peeked at, and not only when "accepted". That keeps the
 * invariant simple: every id a player has actually seen face-up is
 * consumed exactly once, whether they keep it or redraw past it.
 */

export interface PositionCard {
  id: number;
  imageUrl: string;
}

export interface PositionDeckState {
  version: 1;
  cycle: number;
  remainingIds: number[];
  drawnIds: number[];
  lastDrawnId: number | null;
}

export const POSITION_DECK_STORAGE_KEY = "after-hours:position-deck:v1";
export const DEFAULT_HAND_SIZE = 6;

/* --------------------------------------------------------------- helpers */

/** Single canonical path builder — never construct this URL elsewhere.
 * Ids 311+ are the licensed SexPositions.Club library (see
 * sexPositionsClub.ts) served from the source CDN; ids 1–310 are local. */
export function getPositionImageUrl(id: number): string {
  return SEXPOSITIONS_BY_ID.get(id)?.imageUrl ?? POSE_CATALOG_BY_ID.get(id)?.imageUrl ?? SEEDFEEDER_BY_ID.get(id)?.imageUrl ?? `/assets/positions/${id}.webp`;
}

export function toPositionCard(id: number): PositionCard {
  return { id, imageUrl: getPositionImageUrl(id) };
}

/** Active manifest ids (generated file, minus any temporarily disabled). */
export function activePositionIds(): number[] {
  return [
    ...POSITION_IMAGE_IDS,
    ...SEXPOSITIONS_CLUB_POSITIONS.map((entry) => entry.id),
    ...POSE_CATALOG_POSITIONS.map((entry) => entry.id),
    ...SEEDFEEDER_POSITIONS.map((entry) => entry.id),
  ].filter(isPositionIdEnabled);
}

function randomInt(max: number): number {
  if (max <= 0) return 0;
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] ?? 0) % max;
  }
  return Math.floor(Math.random() * max);
}

function shuffle<T>(arr: T[]): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

/* ------------------------------------------------------------------ core */

export function createPositionDeckState(): PositionDeckState {
  return {
    version: 1,
    cycle: 1,
    remainingIds: shuffle(activePositionIds()),
    drawnIds: [],
    lastDrawnId: null,
  };
}

export function resetPositionDeckState(): PositionDeckState {
  return createPositionDeckState();
}

/**
 * Reconciles a persisted deck against the *current* manifest: drops ids
 * that no longer exist (deleted/disabled), and folds in any id the
 * manifest has gained since the state was saved — so a session started
 * with 1–100 quietly recognises 101–150 the moment they're deployed,
 * without needing a full reset. New ids are shuffled into the remaining
 * pool rather than appended, so they don't all cluster at the deck's end.
 */
export function normalizePositionDeckState(raw: unknown): PositionDeckState {
  const active = activePositionIds();
  const activeSet = new Set(active);

  const s = raw && typeof raw === "object" ? (raw as Partial<PositionDeckState>) : null;
  const priorRemaining = Array.isArray(s?.remainingIds) ? s.remainingIds : [];
  const priorDrawn = Array.isArray(s?.drawnIds) ? s.drawnIds : [];

  const knownIds = new Set<number>();
  const remaining: number[] = [];
  for (const id of priorRemaining) {
    if (typeof id === "number" && activeSet.has(id) && !knownIds.has(id)) {
      knownIds.add(id);
      remaining.push(id);
    }
  }
  const drawn: number[] = [];
  for (const id of priorDrawn) {
    if (typeof id === "number" && activeSet.has(id) && !knownIds.has(id)) {
      knownIds.add(id);
      drawn.push(id);
    }
  }

  const newIds = active.filter((id) => !knownIds.has(id));
  const remainingWithNew = shuffle([...remaining, ...newIds]);

  const lastDrawnId =
    typeof s?.lastDrawnId === "number" && activeSet.has(s.lastDrawnId) ? s.lastDrawnId : null;
  const cycle = typeof s?.cycle === "number" && s.cycle >= 1 ? s.cycle : 1;

  const next: PositionDeckState = {
    version: 1,
    cycle,
    remainingIds: remainingWithNew,
    drawnIds: drawn,
    lastDrawnId,
  };

  // Every active id vanished from both pools (e.g. corrupted/legacy state,
  // or the whole library was replaced) — start clean rather than sit empty.
  if (active.length > 0 && remainingWithNew.length === 0 && drawn.length === 0) {
    return createPositionDeckState();
  }
  return next;
}

/**
 * Starts a new shuffle cycle once the bag is empty. Avoids an immediate
 * cross-cycle repeat: if the freshly shuffled cycle's first card is the
 * same as the previous cycle's last drawn card (and more than one card
 * exists), it's swapped with another position in the new shuffle.
 */
function advanceCycleIfNeeded(state: PositionDeckState): PositionDeckState {
  if (state.remainingIds.length > 0) return state;
  const active = activePositionIds();
  if (active.length === 0) return state;

  const ids = shuffle(active);
  if (ids.length > 1 && state.lastDrawnId !== null && ids[0] === state.lastDrawnId) {
    [ids[0], ids[1]] = [ids[1] as number, ids[0] as number];
  }
  return {
    ...state,
    cycle: state.cycle + 1,
    remainingIds: ids,
    drawnIds: [],
  };
}

/** Draws (and consumes) exactly one card — the redraw path, and the plain public API. */
export function drawNextPositionCard(state: PositionDeckState): {
  state: PositionDeckState;
  card: PositionCard | null;
} {
  const advanced = advanceCycleIfNeeded(state);
  const [id, ...rest] = advanced.remainingIds;
  if (id === undefined) return { state: advanced, card: null };
  const next: PositionDeckState = {
    ...advanced,
    remainingIds: rest,
    drawnIds: [...advanced.drawnIds, id],
    lastDrawnId: id,
  };
  return { state: next, card: toPositionCard(id) };
}

/**
 * Peeks at up to `handSize` upcoming ids for the face-down hand WITHOUT
 * consuming them from the deck — only the id the player actually reveals
 * gets consumed (via consumeCandidate). The hand shrinks to whatever is
 * both in the active library and left in the current shuffle cycle, so it
 * never invents duplicates to pad out to six and never peeks past the
 * current cycle's boundary.
 */
export function peekCandidateHand(
  state: PositionDeckState,
  handSize: number = DEFAULT_HAND_SIZE,
): { state: PositionDeckState; candidateIds: number[] } {
  const advanced = advanceCycleIfNeeded(state);
  const size = Math.min(handSize, advanced.remainingIds.length, activePositionIds().length);
  return { state: advanced, candidateIds: advanced.remainingIds.slice(0, Math.max(0, size)) };
}

/** Consumes one specific (previously peeked) id — the "reveal" action. */
export function consumeCandidate(
  state: PositionDeckState,
  id: number,
): { state: PositionDeckState; card: PositionCard } {
  const idx = state.remainingIds.indexOf(id);
  if (idx === -1) {
    // Defensive fallback: stale candidate reference (deck changed under
    // us) — draw normally rather than silently duplicate/skip.
    const drawn = drawNextPositionCard(state);
    return { state: drawn.state, card: drawn.card ?? toPositionCard(id) };
  }
  const remainingIds = state.remainingIds.slice();
  remainingIds.splice(idx, 1);
  const next: PositionDeckState = {
    ...state,
    remainingIds,
    drawnIds: [...state.drawnIds, id],
    lastDrawnId: id,
  };
  return { state: next, card: toPositionCard(id) };
}

export interface PositionDeckStatus {
  cycle: number;
  remainingCount: number;
  drawnCount: number;
  totalActive: number;
}

/** Read-only status for UI (counts, progress) — never consumes a card. */
export function getPositionDeckStatus(state: PositionDeckState): PositionDeckStatus {
  return {
    cycle: state.cycle,
    remainingCount: state.remainingIds.length,
    drawnCount: state.drawnIds.length,
    totalActive: activePositionIds().length,
  };
}

/* ------------------------------------------------------------ persistence */

export function loadPositionDeckState(): PositionDeckState {
  if (typeof window === "undefined") return createPositionDeckState();
  try {
    const raw = localPlayStorage.getItem(POSITION_DECK_STORAGE_KEY);
    if (!raw) return createPositionDeckState();
    return normalizePositionDeckState(JSON.parse(raw));
  } catch {
    return createPositionDeckState();
  }
}

export function savePositionDeckState(state: PositionDeckState) {
  if (typeof window === "undefined") return;
  try {
    localPlayStorage.setItem(POSITION_DECK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable — deck stays in memory for this session */
  }
}
