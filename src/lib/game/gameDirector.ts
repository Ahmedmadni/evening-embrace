import { localPlayStorage } from "./localPlayStorage";
import { activePositionIds } from "./positionDeck";
import type { LocalSharedGameId } from "./localSharedGames";
import type { GameLevel, PlayerSlot, Wallet } from "./types";

/**
 * GAME NIGHT DIRECTOR — round-selection and orchestration state machine.
 * No React: the route owns effects/storage wiring and navigation, this
 * module stays pure (mirrors board.ts / luckyWheel.ts's style).
 *
 * Director-launched games own NOTHING about `game_sessions.current_round` —
 * that counter stays whatever standalone play last left it at. The
 * Director keeps its OWN round counter (`currentRound`/`totalRounds` below)
 * so there is exactly one authoritative round-completion strategy per mode
 * (#29): standalone Couple Board still calls the store's bumpRound/setWinner
 * itself; a Director-launched Couple Board round must NOT (see night.board.tsx,
 * `source === "director"` branch).
 */

export type DirectorGameType =
  | "couple_board"
  | "know_me"
  | "dare"
  | "lucky"
  | "position_cards"
  | "scratch"
  | LocalSharedGameId;

export type DirectorRoundStatus = "pending" | "active" | "completed";

export interface DirectorRoundRecord {
  roundNumber: number;
  gameType: DirectorGameType;
  status: DirectorRoundStatus;
  playerId?: PlayerSlot;
  startedAt?: string;
  completedAt?: string;
  metadata?: Record<string, unknown>;
}

export type DirectorStatus =
  "ready" | "between_rounds" | "playing" | "completed";

export interface GameDirectorState {
  version: 1;
  sessionId: string;
  currentRound: number;
  totalRounds: number;
  unlimited: boolean;
  history: DirectorRoundRecord[];
  status: DirectorStatus;
  lastPrimaryPlayerId: PlayerSlot | null;
  finalPrizeClaimed: boolean;
  finalPrizeChoice: "scratch" | "command" | "position" | "lucky" | null;
  createdAt: string;
  updatedAt: string;
}

export const DIRECTOR_STORAGE_KEY = "after-hours:game-director:v1";

/** Director-specific duration → round-count mapping (independent of DURATIONS.rounds — see #39/#40). */
export function directorRoundsForDuration(
  mode: "quick" | "classic" | "long_night" | "unlimited",
): number {
  switch (mode) {
    case "quick":
      return 3;
    case "classic":
      return 5;
    case "long_night":
      return 8;
    case "unlimited":
    default:
      return 5;
  }
}

export function createDirectorState(
  sessionId: string,
  mode: "quick" | "classic" | "long_night" | "unlimited" | null,
): GameDirectorState {
  const now = new Date().toISOString();
  return {
    version: 1,
    sessionId,
    currentRound: 0,
    totalRounds: directorRoundsForDuration(mode ?? "classic"),
    unlimited: mode === "unlimited",
    history: [],
    status: "ready",
    lastPrimaryPlayerId: null,
    finalPrizeClaimed: false,
    finalPrizeChoice: null,
    createdAt: now,
    updatedAt: now,
  };
}

/* --------------------------------------------------------------- eligibility */

export interface DirectorEligibilityContext {
  level: GameLevel;
  mutualPreferenceIds: string[];
  wallets: Record<PlayerSlot, Wallet>;
  usedDareIds: string[];
  usedQuestionIds: string[];
  dareEligibleFn?: () => boolean;
  knowMeEligibleFn?: () => boolean;
}

const BASE_WEIGHTS: Record<DirectorGameType, number> = {
  know_me: 22,
  dare: 22,
  couple_board: 18,
  lucky: 16,
  position_cards: 14,
  scratch: 8,
  secret_sequence: 11,
  midnight_draft: 11,
  intimacy_sync: 12,
  secret_auction: 10,
  the_deal: 11,
  chain_reaction: 10,
  midnight_memory: 9,
  double_or_nothing: 10,
  crossroads: 11,
  the_vault: 9,
  midnight_heist: 9,
};

export function isGameTypeEligible(
  type: DirectorGameType,
  ctx: DirectorEligibilityContext,
): boolean {
  const mutual = new Set(ctx.mutualPreferenceIds);
  const hasAny = (...ids: string[]) => ids.some((id) => mutual.has(id));
  switch (type) {
    case "scratch":
      return (
        (ctx.wallets.player1.scratch_tokens > 0 ||
          ctx.wallets.player2.scratch_tokens > 0) &&
        activePositionIds().length > 0
      );
    case "position_cards":
      return activePositionIds().length > 0;
    case "dare":
      return ctx.dareEligibleFn ? ctx.dareEligibleFn() : true;
    case "know_me":
      return ctx.knowMeEligibleFn ? ctx.knowMeEligibleFn() : true;
    case "intimacy_sync":
    case "the_vault":
      return hasAny("guess_partner", "deep_questions");
    case "midnight_memory":
      return mutual.has("private_rewards") && activePositionIds().length >= 4;
    case "secret_sequence":
    case "midnight_draft":
    case "midnight_heist":
      return hasAny("light_dares", "bold_dares", "surprise_round");
    case "secret_auction":
      return hasAny("light_dares", "bold_dares", "winner_command");
    case "the_deal":
      return hasAny("light_dares", "bold_dares", "partner_pick");
    case "chain_reaction":
      return hasAny(
        "light_dares",
        "bold_dares",
        "guess_partner",
        "deep_questions",
      );
    case "double_or_nothing":
      return hasAny("light_dares", "bold_dares", "mystery_card");
    case "crossroads":
      return hasAny("guess_partner", "partner_pick");
    default:
      return true;
  }
}

function randomFloat(): number {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] ?? 0) / 4294967296;
  }
  return Math.random();
}

function weightedPick(
  weights: { type: DirectorGameType; weight: number }[],
): DirectorGameType | null {
  const total = weights.reduce((sum, w) => sum + Math.max(0, w.weight), 0);
  if (total <= 0) return weights[0]?.type ?? null;
  let roll = randomFloat() * total;
  for (const w of weights) {
    roll -= Math.max(0, w.weight);
    if (roll <= 0) return w.type;
  }
  return weights[weights.length - 1]?.type ?? null;
}

/**
 * History-aware weighted selector (#23/#24): never repeats the immediately
 * previous round's game, heavily discounts games played in the last 3
 * rounds, and Lucky is discounted further since it can itself redirect into
 * another mini-game (avoiding a "lucky-heavy" night).
 */
export function selectNextGameType(
  state: GameDirectorState,
  ctx: DirectorEligibilityContext,
): DirectorGameType | null {
  const completed = state.history.filter((r) => r.status === "completed");
  const lastType = completed[completed.length - 1]?.gameType ?? null;
  const recent = completed.slice(-3).map((r) => r.gameType);

  const candidates = (Object.keys(BASE_WEIGHTS) as DirectorGameType[]).filter(
    (type) => isGameTypeEligible(type, ctx),
  );
  if (candidates.length === 0) return null;

  const weights = candidates.map((type) => {
    let weight = BASE_WEIGHTS[type];
    if (type === lastType) weight *= 0.05; // effectively never immediately repeats
    const recentCount = recent.filter((t) => t === type).length;
    weight *= Math.pow(0.55, recentCount);
    if (type === "lucky") weight *= 0.85;
    return { type, weight };
  });

  // If everything got zeroed out (tiny eligible pool), fall back to a flat
  // pick over whatever is eligible rather than returning null.
  if (weights.every((w) => w.weight <= 0)) {
    return candidates[Math.floor(randomFloat() * candidates.length)] ?? null;
  }
  return weightedPick(weights);
}

/* ------------------------------------------------------------------ player */

export function alternatePlayer(state: GameDirectorState): PlayerSlot {
  if (!state.lastPrimaryPlayerId) return "player1";
  return state.lastPrimaryPlayerId === "player1" ? "player2" : "player1";
}

/* -------------------------------------------------------------- transitions */

/** Persists the selected next game BEFORE navigation — deterministic resume (#26). */
export function commitNextRound(
  state: GameDirectorState,
  gameType: DirectorGameType,
  playerId: PlayerSlot,
): GameDirectorState {
  const roundNumber = state.currentRound + 1;
  const now = new Date().toISOString();
  const record: DirectorRoundRecord = {
    roundNumber,
    gameType,
    status: "pending",
    playerId,
    startedAt: now,
  };
  return {
    ...state,
    currentRound: roundNumber,
    history: [...state.history, record],
    status: "between_rounds",
    lastPrimaryPlayerId: playerId,
    updatedAt: now,
  };
}

/** Called right before navigating into the mini-game route. */
export function activateCurrentRound(
  state: GameDirectorState,
): GameDirectorState {
  const current = state.history[state.history.length - 1];
  if (!current || current.status !== "pending") return state;
  const next = state.history
    .slice(0, -1)
    .concat({ ...current, status: "active" });
  return {
    ...state,
    history: next,
    status: "playing",
    updatedAt: new Date().toISOString(),
  };
}

export interface DirectorGameResult {
  gameType: DirectorGameType;
  completed: boolean;
  playerIds?: PlayerSlot[];
  metadata?: Record<string, unknown>;
}

/** The single completion path for a Director-launched round (#20 exactly-once). */
export function completeCurrentRound(
  state: GameDirectorState,
  result: DirectorGameResult,
): GameDirectorState {
  const current = state.history[state.history.length - 1];
  if (!current || current.status === "completed") return state;
  const now = new Date().toISOString();
  const updated: DirectorRoundRecord = {
    ...current,
    status: "completed",
    completedAt: now,
    ...(result.metadata ? { metadata: result.metadata } : {}),
  };
  const history = state.history.slice(0, -1).concat(updated);
  // Unlimited mode never auto-completes at the round-count boundary — the
  // between-rounds screen offers "إنهاء الليلة" / "جولة إضافية" instead (#40).
  const reachedEnd =
    !state.unlimited && state.currentRound >= state.totalRounds;
  return {
    ...state,
    history,
    status: reachedEnd ? "completed" : "between_rounds",
    updatedAt: now,
  };
}

/** #52 — exiting a launched round without completing it leaves it resumable/cancellable. */
export function cancelActiveRound(state: GameDirectorState): GameDirectorState {
  const current = state.history[state.history.length - 1];
  if (!current || current.status === "completed") return state;
  const history = state.history.slice(0, -1);
  return {
    ...state,
    currentRound: Math.max(0, state.currentRound - 1),
    history,
    status: "ready",
    updatedAt: new Date().toISOString(),
  };
}

/** Explicit "إنهاء الليلة" at the unlimited-mode boundary (or any time all configured rounds are done). */
export function finishNight(state: GameDirectorState): GameDirectorState {
  if (state.status === "completed") return state;
  return { ...state, status: "completed", updatedAt: new Date().toISOString() };
}

/** Unlimited mode: append one extra round instead of looping automatically (#40). */
export function addExtraRound(state: GameDirectorState): GameDirectorState {
  if (!state.unlimited) return state;
  return {
    ...state,
    totalRounds: state.totalRounds + 1,
    status:
      state.currentRound >= state.totalRounds ? "between_rounds" : state.status,
    updatedAt: new Date().toISOString(),
  };
}

export function claimFinalPrize(
  state: GameDirectorState,
  choice: GameDirectorState["finalPrizeChoice"],
): GameDirectorState {
  if (state.finalPrizeClaimed) return state;
  return {
    ...state,
    finalPrizeClaimed: true,
    finalPrizeChoice: choice,
    updatedAt: new Date().toISOString(),
  };
}

/* ------------------------------------------------------------------ winner */

export type NightWinner = { slot: PlayerSlot } | { tie: true };

export function computeNightWinner(
  wallets: Record<PlayerSlot, Wallet>,
): NightWinner {
  const a = wallets.player1.love_points;
  const b = wallets.player2.love_points;
  if (a === b) return { tie: true };
  return { slot: a > b ? "player1" : "player2" };
}

/* ------------------------------------------------------------------ current */

export function currentRoundRecord(
  state: GameDirectorState,
): DirectorRoundRecord | null {
  return state.history[state.history.length - 1] ?? null;
}

/**
 * True only once a round has actually been launched into its mini-game
 * route (`status === "active"`) and the player is back at /night/play
 * without having reported completion — i.e. abandoned mid-play (#52).
 * A merely-selected `"pending"` round (not yet started) is NOT unfinished
 * — that's the normal state the reveal screen (`NextGameReveal`) shows.
 */
export function isUnfinishedRound(state: GameDirectorState): boolean {
  const current = currentRoundRecord(state);
  return !!current && current.status === "active";
}

/* ------------------------------------------------------------ persistence */

export function loadDirectorState(sessionId: string): GameDirectorState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localPlayStorage.getItem(DIRECTOR_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameDirectorState>;
    if (!parsed || parsed.sessionId !== sessionId) return null;
    return parsed as GameDirectorState;
  } catch {
    return null;
  }
}

export function saveDirectorState(state: GameDirectorState | null) {
  if (typeof window === "undefined") return;
  try {
    if (state) {
      localPlayStorage.setItem(DIRECTOR_STORAGE_KEY, JSON.stringify(state));
    } else {
      localPlayStorage.removeItem(DIRECTOR_STORAGE_KEY);
    }
  } catch {
    /* storage unavailable — director state stays in memory */
  }
}
