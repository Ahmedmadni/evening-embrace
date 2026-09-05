import { localPlayStorage } from "./localPlayStorage";
import type { MysteryRewardKey } from "./luckyWheel";
import type { PlayerSlot } from "./types";

/**
 * LUCKY WHEEL — round state machine and local persistence.
 * No React: the route owns effects/storage wiring and animation, this
 * module stays pure (mirrors scratchRound.ts / positionRound.ts).
 *
 * Deterministic architecture (#10): the outcome is chosen by luckyWheel.ts
 * BEFORE any spin animation starts — `beginSpin` stores `outcomeId`
 * immediately. The route then computes a final rotation that lands on that
 * already-known sector; the animation never determines the result.
 */

export type LuckyRoundStatus =
  "intro" | "ready" | "spinning" | "result" | "launching" | "completed";

/** Known, typed return targets only — never an arbitrary/user-supplied URL. */
export type LuckyReturnTarget = "/night" | "/night/play" | "/night/board";

export type LuckySource = "standalone" | "director" | "board";

export interface LuckyRoundState {
  id: string;
  playerId: PlayerSlot | null;
  outcomeId: string | null;
  outcomeCommitted: boolean;
  extraSpinUsed: boolean;
  /** True while spinning the free extra spin granted by "Spin Again". */
  isExtraSpin: boolean;
  mysteryKey: MysteryRewardKey | null;
  status: LuckyRoundStatus;
  source: LuckySource;
  returnTo: LuckyReturnTarget;
  /** Set once the chosen mini-game outcome has actually been launched, so a refresh never relaunches it. */
  launchedGame: boolean;
  createdAt: string;
  updatedAt: string;
}

export const LUCKY_ROUND_STORAGE_KEY = "after-hours:lucky-round:v1";

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

export function createIntroRound(
  source: LuckySource = "standalone",
  returnTo: LuckyReturnTarget = "/night",
): LuckyRoundState {
  const now = new Date().toISOString();
  return {
    id: uid(),
    playerId: null,
    outcomeId: null,
    outcomeCommitted: false,
    extraSpinUsed: false,
    isExtraSpin: false,
    mysteryKey: null,
    status: "intro",
    source,
    returnTo,
    launchedGame: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function choosePlayer(round: LuckyRoundState, playerId: PlayerSlot): LuckyRoundState {
  if (round.status !== "intro") return round;
  return { ...round, playerId, status: "ready", updatedAt: new Date().toISOString() };
}

/**
 * The single outcome-selection transition. `outcomeId` must already be
 * resolved by luckyWheel.ts's selectLuckyOutcome() — this function only
 * commits it into round state and flips the status so the route can start
 * the visual spin. Double-spin protection is the route's synchronous lock;
 * this guard additionally refuses a second selection on the same round.
 */
export function beginSpin(round: LuckyRoundState, outcomeId: string): LuckyRoundState {
  if (round.status !== "ready" || !round.playerId) return round;
  return {
    ...round,
    outcomeId,
    status: "spinning",
    updatedAt: new Date().toISOString(),
  };
}

/** Called once the (already-determined) spin animation visually finishes. */
export function finishSpin(round: LuckyRoundState): LuckyRoundState {
  if (round.status !== "spinning") return round;
  return { ...round, status: "result", updatedAt: new Date().toISOString() };
}

/** Marks a direct-reward outcome as paid — guards against re-award on refresh (#13). */
export function commitReward(round: LuckyRoundState): LuckyRoundState {
  if (round.outcomeCommitted) return round;
  return { ...round, outcomeCommitted: true, updatedAt: new Date().toISOString() };
}

/** Resolves Mystery exactly once and persists the chosen reward (#14). */
export function setMysteryKey(round: LuckyRoundState, key: MysteryRewardKey): LuckyRoundState {
  if (round.mysteryKey) return round;
  return { ...round, mysteryKey: key, updatedAt: new Date().toISOString() };
}

/**
 * One free extra spin for "Spin Again", never chained (#15). Resets the
 * round back to "ready" for a second beginSpin() call; the route must pass
 * excludeSpinAgain:true to the eligibility context for this second spin.
 */
export function applySpinAgain(round: LuckyRoundState): LuckyRoundState {
  if (round.extraSpinUsed || round.status !== "result") return round;
  return {
    ...round,
    status: "ready",
    outcomeId: null,
    outcomeCommitted: false,
    extraSpinUsed: true,
    isExtraSpin: true,
    updatedAt: new Date().toISOString(),
  };
}

export function markLaunching(round: LuckyRoundState): LuckyRoundState {
  if (round.status !== "result" || round.launchedGame) return round;
  return { ...round, status: "launching", launchedGame: true, updatedAt: new Date().toISOString() };
}

export function markCompleted(round: LuckyRoundState): LuckyRoundState {
  if (round.status === "completed") return round;
  return { ...round, status: "completed", updatedAt: new Date().toISOString() };
}

/* ------------------------------------------------------------ persistence */

export function loadLuckyRoundState(): LuckyRoundState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localPlayStorage.getItem(LUCKY_ROUND_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LuckyRoundState>;
    if (!parsed || typeof parsed.id !== "string" || typeof parsed.status !== "string") return null;
    return parsed as LuckyRoundState;
  } catch {
    return null;
  }
}

export function saveLuckyRoundState(round: LuckyRoundState | null) {
  if (typeof window === "undefined") return;
  try {
    if (round) {
      localPlayStorage.setItem(LUCKY_ROUND_STORAGE_KEY, JSON.stringify(round));
    } else {
      localPlayStorage.removeItem(LUCKY_ROUND_STORAGE_KEY);
    }
  } catch {
    /* storage unavailable — round stays in memory */
  }
}
