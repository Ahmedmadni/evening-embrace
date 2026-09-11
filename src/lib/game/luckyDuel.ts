import { localPlayStorage } from "./localPlayStorage";
import type { PlayerSlot } from "./types";
import type { LuckyCategoryId } from "./luckyWheel";

export type LuckyDuelStatus =
  | "intro"
  | "ready"
  | "spinning"
  | "stopping"
  | "result"
  | "choosing_cards"
  | "completed";

export interface LuckySpinResult {
  playerId: PlayerSlot;
  awardedTo: PlayerSlot;
  actionId: string;
  points: number;
  skipped: boolean;
}

export interface LuckyDuelState {
  version: 1;
  id: string;
  status: LuckyDuelStatus;
  startingPlayer: PlayerSlot | null;
  turn: PlayerSlot | null;
  spinIndex: number;
  totalSpins: number;
  actionId: string | null;
  categoryId: LuckyCategoryId | null;
  scores: Record<PlayerSlot, number>;
  history: LuckySpinResult[];
  source: "standalone" | "director" | "board";
  returnTo: "/night" | "/night/play" | "/night/board";
  createdAt: string;
  updatedAt: string;
}

export const LUCKY_DUEL_STORAGE_KEY = "after-hours:lucky-duel:v1";
/** Declining an intimate suggestion must never move either player's score. */
export const LUCKY_DECLINE_BONUS = 0;
const other = (slot: PlayerSlot): PlayerSlot => slot === "player1" ? "player2" : "player1";
const stamp = () => new Date().toISOString();
const uid = () => typeof crypto !== "undefined" && "randomUUID" in crypto
  ? crypto.randomUUID()
  : Math.random().toString(36).slice(2);

export function createLuckyDuel(
  source: LuckyDuelState["source"] = "standalone",
  returnTo: LuckyDuelState["returnTo"] = "/night",
): LuckyDuelState {
  const now = stamp();
  return {
    version: 1,
    id: uid(),
    status: "intro",
    startingPlayer: null,
    turn: null,
    spinIndex: 0,
    totalSpins: 6,
    actionId: null,
    categoryId: null,
    scores: { player1: 0, player2: 0 },
    history: [],
    source,
    returnTo,
    createdAt: now,
    updatedAt: now,
  };
}

export function chooseLuckyStarter(duel: LuckyDuelState, playerId: PlayerSlot): LuckyDuelState {
  if (duel.status !== "intro") return duel;
  return { ...duel, startingPlayer: playerId, turn: playerId, status: "ready", updatedAt: stamp() };
}

export function beginLuckySpin(duel: LuckyDuelState): LuckyDuelState {
  if (duel.status !== "ready" || !duel.turn) return duel;
  return { ...duel, actionId: null, categoryId: null, status: "spinning", updatedAt: stamp() };
}

export function stopLuckySpin(duel: LuckyDuelState, actionId: string, categoryId: LuckyCategoryId): LuckyDuelState {
  if (duel.status !== "spinning" || !duel.turn) return duel;
  return { ...duel, actionId, categoryId, status: "stopping", updatedAt: stamp() };
}

export function changeLuckyResult(duel: LuckyDuelState, actionId: string): LuckyDuelState {
  if (duel.status !== "result" || !duel.turn || !duel.categoryId) return duel;
  return { ...duel, actionId, updatedAt: stamp() };
}

export function settleLuckySpin(duel: LuckyDuelState): LuckyDuelState {
  if (duel.status !== "stopping" || !duel.actionId) return duel;
  return { ...duel, status: "result", updatedAt: stamp() };
}

export function finishLuckyTurn(
  duel: LuckyDuelState,
  points: number,
  skipped: boolean,
): LuckyDuelState {
  if (duel.status !== "result" || !duel.turn || !duel.actionId) return duel;
  const awardedTo = duel.turn;
  const awardedPoints = skipped ? 0 : points;
  const history = [...duel.history, {
    playerId: duel.turn,
    awardedTo,
    actionId: duel.actionId,
    points: awardedPoints,
    skipped,
  }];
  const scores = { ...duel.scores, [awardedTo]: duel.scores[awardedTo] + awardedPoints };
  const nextIndex = duel.spinIndex + 1;
  if (nextIndex >= duel.totalSpins) {
    return { ...duel, history, scores, spinIndex: nextIndex, status: "choosing_cards", actionId: null, categoryId: null, updatedAt: stamp() };
  }
  return {
    ...duel,
    history,
    scores,
    spinIndex: nextIndex,
    turn: other(duel.turn),
    status: "ready",
    actionId: null,
    categoryId: null,
    updatedAt: stamp(),
  };
}

export function luckyWinner(duel: LuckyDuelState): PlayerSlot | null {
  if (duel.scores.player1 === duel.scores.player2) return null;
  return duel.scores.player1 > duel.scores.player2 ? "player1" : "player2";
}

export function completeLuckyDuel(duel: LuckyDuelState): LuckyDuelState {
  return { ...duel, status: "completed", updatedAt: stamp() };
}

export function loadLuckyDuel(): LuckyDuelState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localPlayStorage.getItem(LUCKY_DUEL_STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<LuckyDuelState>;
    if (value.version !== 1 || typeof value.id !== "string" || !value.scores) return null;
    return { ...value, categoryId: value.categoryId ?? null } as LuckyDuelState;
  } catch { return null; }
}

export function saveLuckyDuel(duel: LuckyDuelState | null) {
  if (typeof window === "undefined") return;
  try {
    if (duel) localPlayStorage.setItem(LUCKY_DUEL_STORAGE_KEY, JSON.stringify(duel));
    else localPlayStorage.removeItem(LUCKY_DUEL_STORAGE_KEY);
  } catch { /* private storage may be unavailable */ }
}
