import type { PlayerSlot } from "./types";

/**
 * LUDO — pure engine (v3: four pieces, 52-square shared track).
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

export const BOARD_SIZE = 56;
export const PIECE_IDS = ["a", "b", "c", "d"] as const;
export const TRACK_LENGTH = 52;
export const BOARD_COLS = 15;
export const HOME = -1;

const TILE_EMOJI: Record<TileKind, string> = {
  start: "Flag",
  normal: "Circle",
  heart: "Heart",
  question: "Brain",
  dare: "Target",
  fire: "Flame",
  scratch: "Layers3",
  crown: "Crown",
  lucky: "CircleDashed",
  swap: "RefreshCw",
  forward: "FastForward",
  back: "Rewind",
  safe: "Shield",
  finish: "FlagTriangleRight",
};

// Board rewards are separate from the physical Ludo movement rules.
const SPECIALS: Record<number, TileKind> = {};

export const BOARD: Tile[] = Array.from({ length: BOARD_SIZE + 1 }, (_, index) => {
  const kind: TileKind =
    index === 0 ? "start" : index === BOARD_SIZE ? "finish" : (SPECIALS[index] ?? "normal");
  return { index, kind, emoji: TILE_EMOJI[kind] };
});

export function tileAt(index: number): Tile {
  return BOARD[Math.max(0, Math.min(BOARD_SIZE, index))]!;
}

// Classic 15x15 Ludo track. Blue starts at the right arm and burgundy
// starts at the opposite square. Progress is stored relative to each player.
export const LUDO_TRACK: { row: number; col: number }[] = [
  ...Array.from({ length: 5 }, (_, i) => ({ row: 6, col: 13 - i })),
  ...Array.from({ length: 6 }, (_, i) => ({ row: 5 - i, col: 8 })),
  { row: 0, col: 7 },
  ...Array.from({ length: 6 }, (_, i) => ({ row: i, col: 6 })),
  ...Array.from({ length: 6 }, (_, i) => ({ row: 6, col: 5 - i })),
  { row: 7, col: 0 },
  ...Array.from({ length: 6 }, (_, i) => ({ row: 8, col: i })),
  ...Array.from({ length: 6 }, (_, i) => ({ row: i + 9, col: 6 })),
  { row: 14, col: 7 },
  ...Array.from({ length: 6 }, (_, i) => ({ row: 14 - i, col: 8 })),
  ...Array.from({ length: 6 }, (_, i) => ({ row: 8, col: i + 9 })),
  { row: 7, col: 14 },
  { row: 6, col: 14 },
];
export const SAFE_TILES = [0, 8, 13, 21, 26, 34, 39, 47];
export function trackIndex(slot: PlayerSlot, position: number): number | null {
  return position >= 0 && position <= 50
    ? (position + (slot === "player1" ? 0 : 26)) % TRACK_LENGTH : null;
}
export function tileToCell(position: number, slot: PlayerSlot = "player1") {
  const index = trackIndex(slot, position);
  if (index !== null) return LUDO_TRACK[index]!;
  if (position >= BOARD_SIZE) return { row: 7, col: slot === "player1" ? 8 : 6 };
  return { row: 7, col: slot === "player1" ? 64 - position : position - 50 };
}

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

export type PieceId = (typeof PIECE_IDS)[number];

export interface Piece {
  id: PieceId;
  position: number;
}

/** Legacy storage values kept while Board reward UX uses RewardExperienceType. */
export type WinnerRewardType = "scratch" | "command" | "mystery";

export type MiniGameType = "know_me" | "dare" | "scratch" | "lucky_wheel";

export interface PendingMiniGame {
  type: MiniGameType;
  triggeredByPieceId: PieceId;
  triggeredByPlayerId: PlayerSlot;
  returnPhase: { extraRoll: boolean; won: boolean };
}

export interface MiniGameResult {
  gameType: MiniGameType;
  completed: boolean;
  rewards: Partial<BoardReward>;
  metadata?: Record<string, unknown>;
}

export interface BoardState {
  version: 3;
  session_id: string;
  pieces: Record<PlayerSlot, Piece[]>;
  turn: PlayerSlot;
  last_die: number | null;
  rolls: number;
  consecutive_extra_rolls: number;
  awaiting_pick: boolean;
  extra_roll_pending: boolean;
  first_finish_bonus: Record<PlayerSlot, boolean>;
  winner: PlayerSlot | null;
  winner_reward_claimed: boolean;
  winner_reward_type: WinnerRewardType | null;
  round_committed: boolean;
  started_at: string;
  pendingMiniGame: PendingMiniGame | null;
  directorMode: boolean;
}

export const MAX_EXTRA_ROLLS = 2;
export const BOARD_STORAGE_KEY = "after-hours:board:v3";

const newPieces = (): Piece[] => PIECE_IDS.map((id) => ({ id, position: HOME }));

export function createBoardState(session_id: string, directorMode = false): BoardState {
  return {
    version: 3,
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

export function normalizeBoardState(raw: unknown, session_id: string): BoardState | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Partial<BoardState>;
  if (s.session_id !== session_id) return null;
  // Old 36-cell progress cannot be interpreted as Ludo coordinates.
  if (Number(s.version) !== 3) return createBoardState(session_id, s.directorMode === true);
  const valid = (pieces: Piece[] | undefined) => Array.isArray(pieces) &&
    pieces.length === 4 && PIECE_IDS.every((id) => pieces.filter((p) => p.id === id).length === 1) &&
    pieces.every((p) => Number.isInteger(p.position) && p.position >= HOME && p.position <= BOARD_SIZE);
  if (!valid(s.pieces?.player1) || !valid(s.pieces?.player2)) return null;
  if (s.turn !== "player1" && s.turn !== "player2") return null;
  const state: BoardState = {
    ...createBoardState(session_id), ...s,
    pieces: { player1: s.pieces!.player1.map((p) => ({ ...p })), player2: s.pieces!.player2.map((p) => ({ ...p })) },
    directorMode: s.directorMode === true,
    pendingMiniGame: null,
  };
  state.winner = hasWon(state, "player1") ? "player1" : hasWon(state, "player2") ? "player2" : null;
  state.awaiting_pick = !state.winner && s.awaiting_pick === true &&
    Number.isInteger(s.last_die) && Number(s.last_die) >= 1 && Number(s.last_die) <= 6;
  return state;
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

export function movablePieces(state: BoardState, slot: PlayerSlot, die: number | null): PieceId[] {
  if (state.winner || state.pendingMiniGame || die === null || !Number.isInteger(die) || die < 1 || die > 6) return [];
  if (die === 6 && state.consecutive_extra_rolls >= MAX_EXTRA_ROLLS) return [];
  return state.pieces[slot].filter((p) => p.position === HOME ? die === 6 :
    !isFinished(p) && p.position + die <= BOARD_SIZE).map((p) => p.id);
}

/** Resolve a roll without a legal move (including the third consecutive six). */
export function passRoll(state: BoardState, die: number): BoardState {
  const extra = die === 6 && state.consecutive_extra_rolls < MAX_EXTRA_ROLLS;
  return { ...state, last_die: die, rolls: state.rolls + 1, awaiting_pick: false,
    turn: extra ? state.turn : other(state.turn), extra_roll_pending: extra,
    consecutive_extra_rolls: extra ? state.consecutive_extra_rolls + 1 : 0 };
}

export interface BoardReward {
  love_points: number;
  scratch_tokens: number;
  /** Legacy field: retained in serialized reward shapes but no new board outcome grants it. */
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
] as const;

export function rollMysteryReward() {
  const pick = MYSTERY_OUTCOMES[randomInt(MYSTERY_OUTCOMES.length)]!;
  return { key: pick.key, reward: addReward(NO_REWARD, pick.reward) };
}

/** Legacy metadata only; winner reward execution is handled by RewardExperienceChoice. */
export const WINNER_REWARDS: {
  type: WinnerRewardType;
  emoji: string;
  reward: Partial<BoardReward> | null;
}[] = [
  { type: "scratch", emoji: "Layers3", reward: null },
  { type: "command", emoji: "Crown", reward: null },
  { type: "mystery", emoji: "Gift", reward: null },
];

export interface MoveOutcome {
  state: BoardState;
  reward: BoardReward;
  messageKeys: string[];
  collided: boolean;
  swapped: boolean;
  firstFinish: boolean;
  won: boolean;
  extraRoll: boolean;
  requiresMiniGame: MiniGameType | null;
  quickReward: string | null;
}

export const QUICK_REWARD_STEPS = [5, 12, 18, 25, 32, 39, 46, 53] as const;

const QUICK_REWARD_ACTIONS = [
  "بوسة لطيفة", "حضن دافي", "تدليك للكتفين", "تدليك لليدين", "بوسة على الجبهة",
  "كلمة حلوة في الودن", "مجاملة صادقة", "رقصة صغيرة", "اختيار أغنية سوا", "كوباية مشروب مفضل",
  "حكاية ذكرى حلوة", "مسكة إيد", "وعد بخروجة", "صورة سيلفي سوا", "ضحكة من القلب",
  "شكر على حاجة صغيرة", "اختيار فيلم", "اختيار الحلو", "دلع بالاسم المفضل", "مفاجأة بسيطة",
] as const;

const QUICK_REWARD_VARIANTS = [
  "لمدة 5 ثواني", "لمدة 10 ثواني", "لمدة 20 ثانية", "قبل اللفة الجاية", "بعد اللفة الجاية",
  "وإنتوا باصين لبعض", "من غير كلام", "مرة لكل واحد", "باختيار الفائز", "باختيار الطرف التاني",
  "مع أغنية هادية", "بشكل مفاجئ", "وبعدها ارموا النرد", "دلوقتي", "في آخر اللعبة",
] as const;

/** Exactly 300 quick Ludo rewards, combined at runtime without repeating one fixed reward per cell. */
export const QUICK_REWARD_LIBRARY = QUICK_REWARD_ACTIONS.flatMap((action) =>
  QUICK_REWARD_VARIANTS.map((variant) => `${action} ${variant}`),
);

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

export function movePiece(state: BoardState, pieceId: PieceId, die: number): MoveOutcome {
  const unchanged: MoveOutcome = { state, reward: { ...NO_REWARD }, messageKeys: [],
    collided: false, swapped: false, firstFinish: false, won: false, extraRoll: false,
    requiresMiniGame: null, quickReward: null };
  if (!movablePieces(state, state.turn, die).includes(pieceId)) return unchanged;
  const next = clone(state);
  const slot = state.turn;
  const opp = other(slot);
  const piece = next.pieces[slot].find((p) => p.id === pieceId)!;
  const leftYard = piece.position === HOME;
  piece.position = piece.position === HOME ? 0 : piece.position + die;
  if (leftYard) unchanged.messageKeys.push("tile_enter_msg");
  const landing = trackIndex(slot, piece.position);
  let collided = false;
  if (landing !== null && !SAFE_TILES.includes(landing)) {
    for (const target of next.pieces[opp]) {
      if (trackIndex(opp, target.position) === landing) {
        target.position = HOME;
        collided = true;
      }
    }
  }
  if (collided) {
    unchanged.reward = addReward(unchanged.reward, { love_points: COLLISION_BONUS });
    unchanged.messageKeys.push("board_collision_msg");
  }
  const firstFinish = isFinished(piece) && !next.first_finish_bonus[slot];
  if (firstFinish) {
    next.first_finish_bonus[slot] = true;
    unchanged.reward = addReward(unchanged.reward, { love_points: FIRST_FINISH_BONUS });
    unchanged.messageKeys.push("board_first_piece_home");
  }
  const won = hasWon(next, slot);
  const extraRoll = !won && (die === 6 || collided || isFinished(piece));
  next.winner = won ? slot : null;
  next.last_die = die;
  next.rolls += 1;
  next.awaiting_pick = false;
  next.extra_roll_pending = extraRoll;
  next.consecutive_extra_rolls = die === 6 ? state.consecutive_extra_rolls + 1 : 0;
  next.turn = extraRoll || won ? slot : opp;
  if (extraRoll && !won) unchanged.messageKeys.push("board_extra_turn");
  return {
    ...unchanged,
    state: next,
    collided,
    firstFinish,
    won,
    extraRoll,
    quickReward: QUICK_REWARD_STEPS.includes(piece.position as (typeof QUICK_REWARD_STEPS)[number])
      ? QUICK_REWARD_LIBRARY[(next.rolls * 17 + piece.position * 13) % QUICK_REWARD_LIBRARY.length] ?? null
      : null,
  };
}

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
