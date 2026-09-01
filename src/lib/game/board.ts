import type { PlayerSlot } from "./types";

/**
 * COUPLE BOARD — pure engine (v2: two pieces per player).
 * No React, no storage: deterministic helpers only.
 */

export type TileKind =
  | "start"
  | "normal"
  | "heart"
  | "question"
  | "dare"
  | "fire"
  | "scratch"
  | "crown"
  | "lucky"
  | "swap"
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
export const BOARD_COLS = 6;
/** Pieces waiting outside the track. */
export const HOME = -1;

const TILE_EMOJI: Record<TileKind, string> = {
  start: "🚩",
  normal: "•",
  heart: "❤️",
  question: "🧠",
  dare: "🎯",
  fire: "🔥",
  scratch: "🎴",
  crown: "👑",
  lucky: "🎰",
  swap: "🔄",
  forward: "⏩",
  back: "⏪",
  safe: "🛡️",
  finish: "🏁",
};

/** ~59% of the track stays event-free (normal/safe). */
const SPECIALS: Record<number, TileKind> = {
  2: "heart",
  4: "question",
  6: "safe",
  8: "dare",
  10: "lucky",
  13: "scratch",
  16: "safe",
  18: "swap",
  20: "crown",
  23: "fire",
  26: "lucky",
  28: "back",
  30: "safe",
  33: "forward",
  34: "heart",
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

export function tileToCell(index: number): { row: number; col: number } {
  const row = Math.floor(index / BOARD_COLS);
  const inRow = index % BOARD_COLS;
  const col = row % 2 === 0 ? inRow : BOARD_COLS - 1 - inRow;
  return { row, col };
}

/* --------------------------------------------------------------- randomness */

function randomInt(max: number) {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] ?? 0) % max;
  }
  return Math.floor(Math.random() * max);
}

export function rollDie(): number {
  return randomInt(6) + 1;
}

/* ------------------------------------------------------------------ state */

export type PieceId = "a" | "b";

export interface Piece {
  id: PieceId;
  position: number; // HOME (-1) .. BOARD_SIZE
}

export type WinnerRewardType = "scratch" | "command" | "mystery";

/** Modular mini-game contract — every board-triggered mini-game speaks this. */
export type MiniGameType = "know_me" | "dare" | "scratch" | "lucky_wheel";

export interface PendingMiniGame {
  type: MiniGameType;
  triggeredByPieceId: PieceId;
  triggeredByPlayerId: PlayerSlot;
  /** Turn-handover decision computed at landing time, applied on resume. */
  returnPhase: {
    extraRoll: boolean;
    won: boolean;
  };
}

export interface MiniGameResult {
  gameType: MiniGameType;
  completed: boolean;
  rewards: Partial<BoardReward>;
  metadata?: Record<string, unknown>;
}

export interface BoardState {
  version: 2;
  session_id: string;
  pieces: Record<PlayerSlot, Piece[]>;
  turn: PlayerSlot;
  last_die: number | null;
  rolls: number;
  consecutive_extra_rolls: number;
  /** Set after a roll, cleared once the player picks a piece. */
  awaiting_pick: boolean;
  /** True when the current player earned another roll. */
  extra_roll_pending: boolean;
  first_finish_bonus: Record<PlayerSlot, boolean>;
  winner: PlayerSlot | null;
  winner_reward_claimed: boolean;
  winner_reward_type: WinnerRewardType | null;
  round_committed: boolean;
  started_at: string;
  /** Set while a board tile is waiting on a mini-game (e.g. the Question tile). */
  pendingMiniGame: PendingMiniGame | null;
  /**
   * True when this board race was launched by the Game Night Director
   * (`source=director`). Persisted on the board itself — not just read from
   * the URL — so it survives the board→know-me/dare tile round-trip
   * (`continueToBoard`), which always re-navigates back to `/night/board`
   * without necessarily re-supplying `source=director` (#33).
   */
  directorMode: boolean;
}

export const MAX_EXTRA_ROLLS = 2;
export const BOARD_STORAGE_KEY = "after-hours:board:v1";

const newPieces = (): Piece[] => [
  { id: "a", position: HOME },
  { id: "b", position: HOME },
];

export function createBoardState(session_id: string, directorMode = false): BoardState {
  return {
    version: 2,
    session_id,
    pieces: { player1: newPieces(), player2: newPieces() },
    turn: "player1",
    last_die: null,
    rolls: 0,
    consecutive_extra_rolls: 0,
    awaiting_pick: false,
    extra_roll_pending: false,
    first_finish_bonus: { player1: false, player2: false },
    winner: null,
    winner_reward_claimed: false,
    winner_reward_type: null,
    round_committed: false,
    started_at: new Date().toISOString(),
    pendingMiniGame: null,
    directorMode,
  };
}

/** Accepts a v1 (single position) state and upgrades it; returns null when unusable. */
export function normalizeBoardState(raw: unknown, session_id: string): BoardState | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Partial<BoardState> & { positions?: Record<string, number> };
  if (s.session_id !== session_id) return null;

  if (s.version === 2 && s.pieces?.player1?.length === 2 && s.pieces?.player2?.length === 2) {
    return {
      ...createBoardState(session_id),
      ...(s as BoardState),
      directorMode: s.directorMode === true,
      pieces: {
        player1: s.pieces.player1.map((p) => ({ ...p })),
        player2: s.pieces.player2.map((p) => ({ ...p })),
      },
    };
  }

  // v1 migration: one position per player becomes piece "a", piece "b" starts at home.
  if (s.positions && typeof s.positions["player1"] === "number") {
    const fresh = createBoardState(session_id);
    return {
      ...fresh,
      pieces: {
        player1: [
          { id: "a", position: clampTrack(s.positions["player1"]) },
          { id: "b", position: HOME },
        ],
        player2: [
          { id: "a", position: clampTrack(s.positions["player2"] ?? HOME) },
          { id: "b", position: HOME },
        ],
      },
      turn: s.turn === "player2" ? "player2" : "player1",
      rolls: typeof s.rolls === "number" ? s.rolls : 0,
    };
  }

  return null;
}

function clampTrack(n: number) {
  if (!Number.isFinite(n)) return HOME;
  return Math.max(HOME, Math.min(BOARD_SIZE, Math.trunc(n)));
}

export function other(slot: PlayerSlot): PlayerSlot {
  return slot === "player1" ? "player2" : "player1";
}

export function isFinished(piece: Piece) {
  return piece.position >= BOARD_SIZE;
}

export function hasWon(state: BoardState, slot: PlayerSlot) {
  return state.pieces[slot].every(isFinished);
}

/** Pieces the player may move with this die (finished pieces excluded). */
export function movablePieces(state: BoardState, slot: PlayerSlot): PieceId[] {
  return state.pieces[slot].filter((p) => !isFinished(p)).map((p) => p.id);
}

/* ---------------------------------------------------------------- rewards */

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

export function addReward(a: BoardReward, b: Partial<BoardReward>): BoardReward {
  return {
    love_points: a.love_points + (b.love_points ?? 0),
    scratch_tokens: a.scratch_tokens + (b.scratch_tokens ?? 0),
    command_tokens: a.command_tokens + (b.command_tokens ?? 0),
    fire_tokens: a.fire_tokens + (b.fire_tokens ?? 0),
  };
}

export const FIRST_FINISH_BONUS = 50;
export const COLLISION_BONUS = 20;
export const SWAP_FALLBACK_BONUS = 20;

const LUCKY_OUTCOMES = [
  { key: "lucky_love", reward: { love_points: 30 }, move: 0, extraRoll: false },
  { key: "lucky_scratch", reward: { scratch_tokens: 1 }, move: 0, extraRoll: false },
  { key: "lucky_fire", reward: { fire_tokens: 1 }, move: 0, extraRoll: false },
  { key: "lucky_forward", reward: {}, move: 2, extraRoll: false },
  { key: "lucky_back", reward: {}, move: -2, extraRoll: false },
  { key: "lucky_extra", reward: {}, move: 0, extraRoll: true },
] as const;

export const MYSTERY_OUTCOMES = [
  { key: "mystery_love", reward: { love_points: 50 } },
  { key: "mystery_fire", reward: { fire_tokens: 2 } },
  { key: "mystery_mix", reward: { scratch_tokens: 1, fire_tokens: 1 } },
  { key: "mystery_command", reward: { command_tokens: 1 } },
] as const;

export function rollMysteryReward() {
  const pick = MYSTERY_OUTCOMES[randomInt(MYSTERY_OUTCOMES.length)]!;
  return { key: pick.key, reward: addReward(NO_REWARD, pick.reward) };
}

export const WINNER_REWARDS: {
  type: WinnerRewardType;
  emoji: string;
  reward: Partial<BoardReward> | null;
}[] = [
  { type: "scratch", emoji: "🎴", reward: { scratch_tokens: 1 } },
  { type: "command", emoji: "👑", reward: { command_tokens: 1 } },
  { type: "mystery", emoji: "🎁", reward: null },
];

/* ----------------------------------------------------------------- moving */

export interface MoveOutcome {
  state: BoardState;
  reward: BoardReward;
  /** i18n keys describing what happened, in order. */
  messageKeys: string[];
  collided: boolean;
  swapped: boolean;
  firstFinish: boolean;
  won: boolean;
  extraRoll: boolean;
  requiresMiniGame: MiniGameType | null;
}

function clone(state: BoardState): BoardState {
  return {
    ...state,
    pieces: {
      player1: state.pieces.player1.map((p) => ({ ...p })),
      player2: state.pieces.player2.map((p) => ({ ...p })),
    },
    first_finish_bonus: { ...state.first_finish_bonus },
  };
}

/**
 * Move one piece by the rolled die and resolve tile effect, lucky/swap,
 * collisions, first-finish bonus, win state and turn handover.
 */
export function movePiece(state: BoardState, pieceId: PieceId, die: number): MoveOutcome {
  const next = clone(state);
  const slot = next.turn;
  const opp = other(slot);
  const piece = next.pieces[slot].find((p) => p.id === pieceId);
  const messageKeys: string[] = [];
  let reward = { ...NO_REWARD };
  let collided = false;
  let swapped = false;
  let firstFinish = false;
  let extraRoll = die === 6;
  let requiresMiniGame: MiniGameType | null = null;

  if (!piece || isFinished(piece)) {
    return {
      state: next,
      reward,
      messageKeys,
      collided,
      swapped,
      firstFinish,
      won: false,
      extraRoll: false,
      requiresMiniGame: null,
    };
  }

  // 1. Enter from home on any roll, otherwise advance.
  if (piece.position === HOME) {
    piece.position = 0;
    messageKeys.push("tile_enter_msg");
  } else {
    piece.position = Math.min(BOARD_SIZE, piece.position + die);
  }

  // 2. Tile effect.
  const tile = tileAt(piece.position);
  switch (tile.kind) {
    case "heart":
      reward = addReward(reward, { love_points: 5 });
      break;
    case "question":
      // No direct reward — landing here pauses the board for the Know Me
      // mini-game; its own result is what pays out.
      requiresMiniGame = "know_me";
      break;
    case "dare":
      // No direct reward — landing here pauses the board for the Dare
      // Battle mini-game; its own result is what pays out.
      requiresMiniGame = "dare";
      break;
    case "fire":
      reward = addReward(reward, { fire_tokens: 1 });
      break;
    case "scratch":
      reward = addReward(reward, { scratch_tokens: 1 });
      break;
    case "crown":
      reward = addReward(reward, { love_points: 4, command_tokens: 1 });
      break;
    case "forward":
      piece.position = Math.min(BOARD_SIZE, piece.position + 2);
      break;
    case "back":
      piece.position = Math.max(0, piece.position - 3);
      break;
    case "lucky": {
      const outcome = LUCKY_OUTCOMES[randomInt(LUCKY_OUTCOMES.length)]!;
      reward = addReward(reward, outcome.reward);
      if (outcome.move !== 0) {
        piece.position = Math.max(0, Math.min(BOARD_SIZE, piece.position + outcome.move));
      }
      if (outcome.extraRoll) extraRoll = true;
      messageKeys.push(outcome.key);
      break;
    }
    case "swap": {
      const targets = next.pieces[opp].filter(
        (p) => p.position > HOME && !isFinished(p) && !SAFE_TILES.includes(p.position),
      );
      if (targets.length > 0) {
        const target = targets.reduce((best, p) =>
          Math.abs(p.position - piece.position) < Math.abs(best.position - piece.position)
            ? p
            : best,
        );
        const mine = piece.position;
        piece.position = target.position;
        target.position = mine;
        swapped = true;
        messageKeys.push("tile_swap_done");
      } else {
        reward = addReward(reward, { love_points: SWAP_FALLBACK_BONUS });
        messageKeys.push("tile_swap_none");
      }
      break;
    }
    default:
      break;
  }
  if (tile.kind !== "lucky" && tile.kind !== "swap") {
    messageKeys.push(`tile_${tile.kind}_msg`);
  }

  // 3. Collision — only against opponent pieces on the track, off safe tiles.
  if (!isFinished(piece) && piece.position > HOME && !SAFE_TILES.includes(piece.position)) {
    for (const p of next.pieces[opp]) {
      if (p.position === piece.position && p.position > HOME && !isFinished(p)) {
        p.position = Math.max(0, p.position - 3);
        collided = true;
      }
    }
    if (collided) {
      reward = addReward(reward, { love_points: COLLISION_BONUS });
      messageKeys.push("board_collision_msg");
    }
  }

  // 4. First piece home bonus (once per player) then win when both are done.
  const finishedCount = next.pieces[slot].filter(isFinished).length;
  if (finishedCount >= 1 && !next.first_finish_bonus[slot]) {
    next.first_finish_bonus[slot] = true;
    firstFinish = true;
    reward = addReward(reward, { love_points: FIRST_FINISH_BONUS });
    messageKeys.push("board_first_piece_home");
  }
  const won = hasWon(next, slot);
  if (won) next.winner = slot;

  // 5. Turn handover / extra roll cap — deferred while a mini-game is pending.
  if (requiresMiniGame) {
    next.pendingMiniGame = {
      type: requiresMiniGame,
      triggeredByPieceId: pieceId,
      triggeredByPlayerId: slot,
      returnPhase: { extraRoll, won },
    };
    extraRoll = false;
  } else if (won) {
    extraRoll = false;
  } else if (extraRoll && next.consecutive_extra_rolls < MAX_EXTRA_ROLLS) {
    next.consecutive_extra_rolls += 1;
    messageKeys.push("board_extra_turn");
  } else {
    if (extraRoll) messageKeys.push("board_extra_limit");
    extraRoll = false;
    next.consecutive_extra_rolls = 0;
    next.turn = opp;
  }

  next.last_die = die;
  next.rolls += 1;
  next.awaiting_pick = false;
  next.extra_roll_pending = extraRoll;

  return {
    state: next,
    reward,
    messageKeys,
    collided,
    swapped,
    firstFinish,
    won,
    extraRoll,
    requiresMiniGame,
  };
}

/**
 * Resolves a pending mini-game: clears the pause and applies the
 * turn-handover decision that was stashed when the tile was landed on.
 * Idempotent — a state with no pendingMiniGame is returned unchanged.
 */
export function resumeBoardAfterMiniGame(state: BoardState): BoardState {
  const pending = state.pendingMiniGame;
  if (!pending) return state;

  const next = clone(state);
  next.pendingMiniGame = null;
  const { extraRoll, won } = pending.returnPhase;

  if (won) {
    next.extra_roll_pending = false;
  } else if (extraRoll && next.consecutive_extra_rolls < MAX_EXTRA_ROLLS) {
    next.consecutive_extra_rolls += 1;
    next.extra_roll_pending = true;
  } else {
    next.consecutive_extra_rolls = 0;
    next.turn = other(pending.triggeredByPlayerId);
    next.extra_roll_pending = false;
  }

  return next;
}
