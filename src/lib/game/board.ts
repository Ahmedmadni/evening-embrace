import type { GameLevel, PlayerSlot } from "./types";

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

export const BOARD: Tile[] = Array.from(
  { length: BOARD_SIZE + 1 },
  (_, index) => {
    const kind: TileKind =
      index === 0
        ? "start"
        : index === BOARD_SIZE
          ? "finish"
          : (SPECIALS[index] ?? "normal");
    return { index, kind, emoji: TILE_EMOJI[kind] };
  },
);

export function tileAt(index: number): Tile {
  return BOARD[Math.max(0, Math.min(BOARD_SIZE, index))]!;
}

// Classic 15x15 Ludo track. With the phone between the couple, player1's
// blue home/start sits on the bottom side and player2's burgundy home/start
// sits on the opposite top side. Progress stays relative to each player.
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
    ? (position + (slot === "player1" ? 26 : 0)) % TRACK_LENGTH
    : null;
}
export function tileToCell(position: number, slot: PlayerSlot = "player1") {
  const index = trackIndex(slot, position);
  if (index !== null) return LUDO_TRACK[index]!;
  if (position >= BOARD_SIZE)
    return { row: 7, col: slot === "player1" ? 6 : 8 };
  return { row: 7, col: slot === "player1" ? position - 50 : 64 - position };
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
  gift_inventory: Record<PlayerSlot, { extra_rolls: number }>;
  armed_extra_roll: PlayerSlot | null;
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

const newPieces = (): Piece[] =>
  PIECE_IDS.map((id) => ({ id, position: HOME }));

export function createBoardState(
  session_id: string,
  directorMode = false,
): BoardState {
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
    gift_inventory: {
      player1: { extra_rolls: 0 },
      player2: { extra_rolls: 0 },
    },
    armed_extra_roll: null,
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

export function normalizeBoardState(
  raw: unknown,
  session_id: string,
): BoardState | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Partial<BoardState>;
  if (s.session_id !== session_id) return null;
  // Old 36-cell progress cannot be interpreted as Ludo coordinates.
  if (Number(s.version) !== 3)
    return createBoardState(session_id, s.directorMode === true);
  const valid = (pieces: Piece[] | undefined) =>
    Array.isArray(pieces) &&
    pieces.length === 4 &&
    PIECE_IDS.every((id) => pieces.filter((p) => p.id === id).length === 1) &&
    pieces.every(
      (p) =>
        Number.isInteger(p.position) &&
        p.position >= HOME &&
        p.position <= BOARD_SIZE,
    );
  if (!valid(s.pieces?.player1) || !valid(s.pieces?.player2)) return null;
  if (s.turn !== "player1" && s.turn !== "player2") return null;
  const state: BoardState = {
    ...createBoardState(session_id),
    ...s,
    pieces: {
      player1: s.pieces!.player1.map((p) => ({ ...p })),
      player2: s.pieces!.player2.map((p) => ({ ...p })),
    },
    gift_inventory: {
      player1: {
        extra_rolls: Math.max(
          0,
          Math.floor(Number(s.gift_inventory?.player1?.extra_rolls) || 0),
        ),
      },
      player2: {
        extra_rolls: Math.max(
          0,
          Math.floor(Number(s.gift_inventory?.player2?.extra_rolls) || 0),
        ),
      },
    },
    armed_extra_roll:
      s.armed_extra_roll === "player1" || s.armed_extra_roll === "player2"
        ? s.armed_extra_roll
        : null,
    directorMode: s.directorMode === true,
    pendingMiniGame: null,
  };
  state.winner = hasWon(state, "player1")
    ? "player1"
    : hasWon(state, "player2")
      ? "player2"
      : null;
  state.awaiting_pick =
    !state.winner &&
    s.awaiting_pick === true &&
    Number.isInteger(s.last_die) &&
    Number(s.last_die) >= 1 &&
    Number(s.last_die) <= 6;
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

export function movablePieces(
  state: BoardState,
  slot: PlayerSlot,
  die: number | null,
): PieceId[] {
  if (
    state.winner ||
    state.pendingMiniGame ||
    die === null ||
    !Number.isInteger(die) ||
    die < 1 ||
    die > 6
  )
    return [];
  if (die === 6 && state.consecutive_extra_rolls >= MAX_EXTRA_ROLLS) return [];
  return state.pieces[slot]
    .filter((p) =>
      p.position === HOME
        ? die === 6
        : !isFinished(p) && p.position + die <= BOARD_SIZE,
    )
    .map((p) => p.id);
}

/** Resolve a roll without a legal move (including the third consecutive six). */
export function passRoll(state: BoardState, die: number): BoardState {
  const sixExtra = die === 6 && state.consecutive_extra_rolls < MAX_EXTRA_ROLLS;
  const storedExtra = state.armed_extra_roll === state.turn;
  const extra = sixExtra || storedExtra;
  const next = clone(state);
  // A stored gift is only spent when it creates an extra turn. A natural six
  // already grants one, so return the gift to the player's inventory.
  if (storedExtra && sixExtra) next.gift_inventory[state.turn].extra_rolls += 1;
  return {
    ...next,
    last_die: die,
    rolls: state.rolls + 1,
    awaiting_pick: false,
    turn: extra ? state.turn : other(state.turn),
    extra_roll_pending: extra,
    consecutive_extra_rolls: sixExtra ? state.consecutive_extra_rolls + 1 : 0,
    armed_extra_roll: null,
  };
}

export function armStoredExtraRoll(
  state: BoardState,
  slot: PlayerSlot,
): BoardState {
  if (
    state.winner ||
    state.pendingMiniGame ||
    state.turn !== slot ||
    state.awaiting_pick ||
    state.armed_extra_roll ||
    state.gift_inventory[slot].extra_rolls < 1
  ) {
    return state;
  }
  const next = clone(state);
  next.gift_inventory[slot].extra_rolls -= 1;
  next.armed_extra_roll = slot;
  return next;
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

export function addReward(
  a: BoardReward,
  b: Partial<BoardReward>,
): BoardReward {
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
  {
    key: "lucky_scratch",
    reward: { scratch_tokens: 1 },
    move: 0,
    extraRoll: false,
  },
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
  giftAward: "extra_roll" | null;
}

export const QUICK_REWARD_STEPS = [8, 18, 29, 40, 53] as const;
export const STORED_GIFT_STEPS = [5, 15, 25, 35, 45] as const;

type QuickRewardIntensity = 1 | 2 | 3;

export interface QuickRewardAction {
  id: string;
  text: string;
  intensity: QuickRewardIntensity;
  preferenceIds: string[];
}

export interface QuickRewardContext {
  level: GameLevel;
  mutualPreferenceIds: string[];
}

const ROMANTIC_REWARDS = [
  "بوسة هادية على الشفايف لمدة 10 ثواني",
  "حضن قريب لمدة 20 ثانية",
  "بوسة على الرقبة لمدة 10 ثواني",
  "تدليك للكتفين لمدة 30 ثانية",
  "تدليك لليدين لمدة 20 ثانية",
  "ثلاث بوسات يختار الشريك أماكنها",
  "مسكة خصر وقبلة قصيرة",
  "قبلة طويلة واحدة قبل الرمية الجاية",
  "همسة حلوة في الودن مع بوسة",
  "تدليك خفيف للظهر لمدة 30 ثانية",
  "بوسة مفاجئة يختار الفائز توقيتها الآن",
  "حضن من الخلف لمدة 20 ثانية",
  "قبلة من غير استخدام الإيدين لمدة 15 ثانية",
  "تبادلوا خمس بوسات بطيئة",
  "لمسة حنونة للوجه مع قبلة",
  "تدليك للقدمين لمدة 30 ثانية",
  "بوسة مع تواصل بالعين لمدة 15 ثانية",
  "اقعدوا قريب من بعض لحد الرمية الجاية",
] as const;

const HOT_REWARDS = [
  "قبلات بطيئة على الرقبة لمدة 20 ثانية",
  "تدليك للفخذين لمدة 30 ثانية",
  "عضة خفيفة متفق عليها في مكان يختاره الشريك",
  "مشبك خفيف متفق عليه مرة واحدة",
  "طريق قبلات من الرقبة للصدر لمدة 30 ثانية",
  "قبلة طويلة والطرف التاني يحدد سرعتها",
  "لمسة جريئة في مكان يختاره الشريك لمدة 20 ثانية",
  "مداعبة فوق الملابس لمدة 30 ثانية",
  "قبلات للفخذين لمدة 20 ثانية",
  "الفائز يوجه إيد شريكه للمكان المريح له",
  "تدليك قريب بالزيت أو الكريم لمدة دقيقة",
  "قبلة معصوب العينين لمدة 20 ثانية لو مناسب",
  "مداعبة الرقبة والصدر بالنفس والقبلات لمدة 30 ثانية",
  "انزعوا قطعة ملابس واحدة فقط لو الطرفين موافقين",
  "رقصة قريبة لمدة 30 ثانية",
  "الفائز يختار قبلة أو لمسة جريئة الآن",
  "مداعبة بقطعة ثلج لمدة 20 ثانية لو مناسبة",
  "تبادلوا دور المبادرة في قبلة مدتها 30 ثانية",
] as const;

const AFTER_HOURS_REWARDS = [
  "مداعبة الزوجة باليد لمدة 45 ثانية",
  "مداعبة الزوج باليد لمدة 45 ثانية",
  "مداعبة صدر الزوجة بالفم لمدة 30 ثانية",
  "مداعبة فموية للزوجة لمدة 45 ثانية",
  "مداعبة فموية للزوج لمدة 45 ثانية",
  "تدليك الخصيتين برفق لمدة 30 ثانية",
  "مداعبة متبادلة لمدة دقيقة",
  "الفائز يختار نقطة إثارة واحدة لمداعبتها 45 ثانية",
  "مداعبة بطيئة لمدة دقيقة ثم توقفوا مع المؤقت",
  "مداعبة فموية متبادلة لمدة دقيقة لو مناسبة",
  "الشريك يختار مكان المداعبة وسرعتها لمدة دقيقة",
  "مداعبة معصوب العينين لمدة 45 ثانية لو مناسبة",
  "الفائز يتلقى المداعبة التي يختارها لمدة دقيقة",
  "قبلات ومداعبة من الرقبة حتى أكثر مكان يفضله الشريك",
] as const;

const QUICK_REWARD_STYLES = [
  "ابدأوا بعد موافقة واضحة.",
  "بهدوء ومن غير استعجال.",
  "والطرف التاني له حق يغيّرها.",
  "والطرف التاني يحدد الوتيرة.",
  "مع كلمة توقف واضحة بينكم.",
  "نفّذوها الآن ثم ارجعوا للعب فورًا.",
] as const;

function expandQuickRewards(
  prefix: string,
  actions: readonly string[],
  intensity: QuickRewardIntensity,
  preferenceIds: string[],
): QuickRewardAction[] {
  return actions.flatMap((text, actionIndex) =>
    QUICK_REWARD_STYLES.map((style, styleIndex) => ({
      id: `${prefix}_${actionIndex + 1}_${styleIndex + 1}`,
      text: `${text}. ${style}`,
      intensity,
      preferenceIds,
    })),
  );
}

/** 300 immediate, Ludo-specific rewards: 108 romantic, 108 hot and 84 private. */
export const QUICK_REWARD_LIBRARY: QuickRewardAction[] = [
  ...expandQuickRewards("romantic", ROMANTIC_REWARDS, 1, ["light_dares"]),
  ...expandQuickRewards("hot", HOT_REWARDS, 2, ["bold_dares"]),
  ...expandQuickRewards("after_hours", AFTER_HOURS_REWARDS, 3, [
    "bold_dares",
    "private_rewards",
  ]),
];

const LEVEL_INTENSITY: Record<GameLevel, QuickRewardIntensity> = {
  romantic: 1,
  hot: 2,
  after_hours: 3,
};

export function eligibleQuickRewards(
  context: QuickRewardContext,
): QuickRewardAction[] {
  const mutual = new Set(context.mutualPreferenceIds);
  return QUICK_REWARD_LIBRARY.filter(
    (reward) =>
      reward.intensity <= LEVEL_INTENSITY[context.level] &&
      reward.preferenceIds.every((id) => mutual.has(id)),
  );
}

function pickQuickReward(
  context: QuickRewardContext | undefined,
  seed: number,
): string | null {
  if (!context) return null;
  const eligible = eligibleQuickRewards(context);
  return eligible.length > 0
    ? eligible[Math.abs(seed) % eligible.length]!.text
    : null;
}

function clone(state: BoardState): BoardState {
  return {
    ...state,
    pieces: {
      player1: state.pieces.player1.map((p) => ({ ...p })),
      player2: state.pieces.player2.map((p) => ({ ...p })),
    },
    first_finish_bonus: { ...state.first_finish_bonus },
    gift_inventory: {
      player1: { ...state.gift_inventory.player1 },
      player2: { ...state.gift_inventory.player2 },
    },
  };
}

export function movePiece(
  state: BoardState,
  pieceId: PieceId,
  die: number,
  rewardContext?: QuickRewardContext,
): MoveOutcome {
  const unchanged: MoveOutcome = {
    state,
    reward: { ...NO_REWARD },
    messageKeys: [],
    collided: false,
    swapped: false,
    firstFinish: false,
    won: false,
    extraRoll: false,
    requiresMiniGame: null,
    quickReward: null,
    giftAward: null,
  };
  if (!movablePieces(state, state.turn, die).includes(pieceId))
    return unchanged;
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
    unchanged.reward = addReward(unchanged.reward, {
      love_points: COLLISION_BONUS,
    });
    unchanged.messageKeys.push("board_collision_msg");
  }
  const firstFinish = isFinished(piece) && !next.first_finish_bonus[slot];
  if (firstFinish) {
    next.first_finish_bonus[slot] = true;
    unchanged.reward = addReward(unchanged.reward, {
      love_points: FIRST_FINISH_BONUS,
    });
    unchanged.messageKeys.push("board_first_piece_home");
  }
  const won = hasWon(next, slot);
  const usedStoredExtra = state.armed_extra_roll === slot;
  const wonStoredGift = STORED_GIFT_STEPS.includes(
    piece.position as (typeof STORED_GIFT_STEPS)[number],
  );
  if (wonStoredGift) next.gift_inventory[slot].extra_rolls += 1;
  const naturalExtraRoll = die === 6 || collided || isFinished(piece);
  if (usedStoredExtra && naturalExtraRoll)
    next.gift_inventory[slot].extra_rolls += 1;
  const extraRoll = !won && (naturalExtraRoll || usedStoredExtra);
  next.winner = won ? slot : null;
  next.last_die = die;
  next.rolls += 1;
  next.awaiting_pick = false;
  next.extra_roll_pending = extraRoll;
  next.armed_extra_roll = null;
  next.consecutive_extra_rolls =
    die === 6 ? state.consecutive_extra_rolls + 1 : 0;
  next.turn = extraRoll || won ? slot : opp;
  if (extraRoll && !won) unchanged.messageKeys.push("board_extra_turn");
  return {
    ...unchanged,
    state: next,
    collided,
    firstFinish,
    won,
    extraRoll,
    giftAward: wonStoredGift ? "extra_roll" : null,
    quickReward: QUICK_REWARD_STEPS.includes(
      piece.position as (typeof QUICK_REWARD_STEPS)[number],
    )
      ? pickQuickReward(rewardContext, next.rolls * 17 + piece.position * 13)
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
