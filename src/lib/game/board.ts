import type { PlayerSlot } from "./types";

/**
 * COUPLE BOARD — pure engine.
 * No React, no storage: deterministic helpers only so the UI stays thin
 * and the same logic can move to the server later.
 */

export type TileKind =
  | "start"
  | "normal"
  | "heart"
  | "question"
  | "dare"
  | "scratch"
  | "crown"
  | "forward"
  | "back"
  | "safe"
  | "finish";

export interface Tile {
  index: number;
  kind: TileKind;
  emoji: string;
}

export const BOARD_SIZE = 35; // 36 tiles: 0 (start) .. 35 (finish)
/** Board is rendered as a 6x6 boustrophedon path (row 0 = start). */
export const BOARD_COLS = 6;

const TILE_EMOJI: Record<TileKind, string> = {
  start: "🚩",
  normal: "•",
  heart: "❤️",
  question: "🧠",
  dare: "🔥",
  scratch: "🎴",
  crown: "👑",
  forward: "⏩",
  back: "⏪",
  safe: "🛡️",
  finish: "🏁",
};

const SPECIALS: Record<number, TileKind> = {
  2: "heart",
  4: "question",
  6: "safe",
  7: "dare",
  9: "forward",
  11: "scratch",
  13: "heart",
  15: "back",
  17: "question",
  18: "safe",
  20: "crown",
  22: "dare",
  24: "heart",
  25: "forward",
  27: "scratch",
  29: "question",
  30: "safe",
  32: "dare",
  33: "back",
  34: "crown",
};

export const BOARD: Tile[] = Array.from({ length: BOARD_SIZE + 1 }, (_, index) => {
  const kind: TileKind =
    index === 0 ? "start" : index === BOARD_SIZE ? "finish" : (SPECIALS[index] ?? "normal");
  return { index, kind, emoji: TILE_EMOJI[kind] };
});

export function tileAt(index: number): Tile {
  return BOARD[Math.max(0, Math.min(BOARD_SIZE, index))]!;
}

export const SAFE_TILES = BOARD.filter(
  (t) => t.kind === "safe" || t.kind === "start" || t.kind === "finish",
).map((t) => t.index);

/** Grid coordinates for the snake path, so row direction alternates. */
export function tileToCell(index: number): { row: number; col: number } {
  const row = Math.floor(index / BOARD_COLS);
  const inRow = index % BOARD_COLS;
  const col = row % 2 === 0 ? inRow : BOARD_COLS - 1 - inRow;
  return { row, col };
}

export function rollDie(): number {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return ((buf[0] ?? 0) % 6) + 1;
  }
  return Math.floor(Math.random() * 6) + 1;
}

export interface BoardReward {
  love_points: number;
  scratch_tokens: number;
  command_tokens: number;
  fire_tokens: number;
}

export const NO_REWARD: BoardReward = {
  love_points: 0,
  scratch_tokens: 0,
  command_tokens: 0,
  fire_tokens: 0,
};

export interface TileEffect {
  /** Position after the tile effect is applied. */
  position: number;
  reward: BoardReward;
  /** i18n key describing what happened. */
  messageKey: string;
  kind: TileKind;
}

export function applyTileEffect(position: number): TileEffect {
  const tile = tileAt(position);
  const reward = { ...NO_REWARD };
  let next = position;

  switch (tile.kind) {
    case "heart":
      reward.love_points = 5;
      break;
    case "question":
      reward.love_points = 3;
      break;
    case "dare":
      reward.fire_tokens = 1;
      reward.love_points = 2;
      break;
    case "scratch":
      reward.scratch_tokens = 1;
      break;
    case "crown":
      reward.command_tokens = 1;
      reward.love_points = 4;
      break;
    case "forward":
      next = Math.min(BOARD_SIZE, position + 2);
      break;
    case "back":
      next = Math.max(0, position - 3);
      break;
    default:
      break;
  }

  return { position: next, reward, messageKey: `tile_${tile.kind}_msg`, kind: tile.kind };
}

export interface MoveResult {
  position: number;
  /** Opponent position after collision handling. */
  opponentPosition: number;
  collided: boolean;
  effect: TileEffect;
  won: boolean;
  reward: BoardReward;
}

/**
 * Resolve a full move: advance, apply the tile effect, then collisions.
 * Landing exactly on/over the last tile wins (no exact-roll requirement).
 */
export function resolveMove(
  position: number,
  opponentPosition: number,
  steps: number,
): MoveResult {
  const advanced = Math.min(BOARD_SIZE, position + steps);
  const effect = applyTileEffect(advanced);
  let finalPos = effect.position;
  let oppPos = opponentPosition;
  let collided = false;

  if (finalPos === oppPos && !SAFE_TILES.includes(finalPos) && finalPos !== 0) {
    collided = true;
    oppPos = Math.max(0, oppPos - 3);
  }

  return {
    position: finalPos,
    opponentPosition: oppPos,
    collided,
    effect,
    won: finalPos >= BOARD_SIZE,
    reward: effect.reward,
  };
}

export const WINNER_REWARD: BoardReward = {
  love_points: 25,
  scratch_tokens: 1,
  command_tokens: 1,
  fire_tokens: 0,
};

/** Rolling a 6 grants another turn. */
export function grantsExtraTurn(die: number) {
  return die === 6;
}

export interface BoardState {
  session_id: string;
  positions: Record<PlayerSlot, number>;
  turn: PlayerSlot;
  last_die: number | null;
  rolls: number;
  winner: PlayerSlot | null;
  started_at: string;
}

export function createBoardState(session_id: string): BoardState {
  return {
    session_id,
    positions: { player1: 0, player2: 0 },
    turn: "player1",
    last_die: null,
    rolls: 0,
    winner: null,
    started_at: new Date().toISOString(),
  };
}

export const BOARD_STORAGE_KEY = "after-hours:board:v1";

export function other(slot: PlayerSlot): PlayerSlot {
  return slot === "player1" ? "player2" : "player1";
}
