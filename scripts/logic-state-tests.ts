import {
  HOME,
  STORED_GIFT_STEPS,
  armStoredExtraRoll,
  createBoardState,
  eligibleQuickRewards,
  movablePieces,
  movePiece,
  normalizeBoardState,
  passRoll,
  tileToCell,
  type BoardState,
} from "../src/lib/game/board";
import {
  DARE_PASS_PENALTY,
  allDares,
  replaceManagedDares,
} from "../src/lib/game/dares";
import { activePositionIds } from "../src/lib/game/positionDeck";
import {
  activateCurrentRound,
  cancelActiveRound,
  commitNextRound,
  completeCurrentRound,
  createDirectorState,
  isGameTypeEligible,
  type DirectorEligibilityContext,
  type DirectorGameType,
} from "../src/lib/game/gameDirector";
import {
  LOCAL_SHARED_CONSENT,
  buildLocalSharedGameOptions,
  type LocalSharedGameId,
} from "../src/lib/game/localSharedGames";
import {
  QUESTIONS,
  allQuestions,
  replaceManagedQuestions,
} from "../src/lib/game/questions";
import {
  TRUTH_QUESTIONS,
  allTruthQuestions,
  replaceManagedTruthQuestions,
} from "../src/lib/game/truth";
import {
  allLuckyActions,
  replaceManagedLuckyActions,
} from "../src/lib/game/luckyWheel";
import {
  LUCKY_DECLINE_BONUS,
  beginLuckySpin,
  chooseLuckyStarter,
  createLuckyDuel,
  finishLuckyTurn,
  settleLuckySpin,
  stopLuckySpin,
} from "../src/lib/game/luckyDuel";
import {
  buildPassThePhoneSequence,
  secretChoicePhase,
} from "../src/lib/remote/gameFoundationV2";

let passed = 0;
function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`FAIL: ${message}`);
  passed += 1;
  console.log(`PASS: ${message}`);
}

function boardWith(mutator: (state: BoardState) => void) {
  const state = createBoardState("logic-test");
  mutator(state);
  return state;
}

// Ludo movement, exact finish, capture and safe-cell rules.
const fresh = createBoardState("logic-test");
assert(
  tileToCell(0, "player1").row > 7 && tileToCell(0, "player2").row < 7,
  "each Ludo player starts from the board side directly in front of them",
);
assert(
  movablePieces(fresh, "player1", 5).length === 0,
  "a home piece cannot leave without a six",
);
const entered = movePiece(fresh, "a", 6);
assert(
  entered.state.pieces.player1[0]?.position === 0,
  "a six moves a home piece onto its exact start cell",
);

const safeState = boardWith((state) => {
  state.pieces.player1[0]!.position = 7;
  state.pieces.player2[0]!.position = 34;
});
const safeMove = movePiece(safeState, "a", 1);
assert(
  safeMove.state.pieces.player2[0]?.position === 34,
  "safe cells prevent capture",
);

const captureState = boardWith((state) => {
  state.pieces.player1[0]!.position = 8;
  state.pieces.player2[0]!.position = 35;
});
const capture = movePiece(captureState, "a", 1);
assert(
  capture.collided && capture.state.pieces.player2[0]?.position === HOME,
  "a non-safe landing captures the opponent",
);

const finishState = boardWith((state) => {
  state.pieces.player1[0]!.position = 54;
});
assert(
  !movablePieces(finishState, "player1", 3).includes("a"),
  "finish requires the exact die value",
);
assert(
  movePiece(finishState, "a", 2).state.pieces.player1[0]?.position === 56,
  "exact finish reaches home",
);

const blockedSix = boardWith((state) => {
  state.consecutive_extra_rolls = 2;
});
assert(
  movablePieces(blockedSix, "player1", 6).length === 0,
  "a third consecutive six cannot move a piece",
);

const resumable = boardWith((state) => {
  state.awaiting_pick = true;
  state.last_die = 4;
  state.rolls = 3;
});
const restored = normalizeBoardState(
  JSON.parse(JSON.stringify(resumable)),
  "logic-test",
);
assert(
  restored?.awaiting_pick === true && restored.last_die === 4,
  "reload restores a pending piece choice and die result",
);

const rewardState = boardWith((state) => {
  state.pieces.player1[0]!.position = 7;
});
assert(
  movePiece(rewardState, "a", 1, {
    level: "romantic",
    mutualPreferenceIds: ["light_dares"],
  }).quickReward !== null,
  "a reward cell returns a mutually eligible quick reward",
);
assert(
  movePiece(rewardState, "a", 1).quickReward === null,
  "Ludo never emits an intimate reward without consent context",
);

const giftState = boardWith((state) => {
  state.pieces.player1[0]!.position = STORED_GIFT_STEPS[0] - 1;
});
const giftMove = movePiece(giftState, "a", 1);
assert(
  giftMove.giftAward === "extra_roll" &&
    giftMove.state.gift_inventory.player1.extra_rolls === 1,
  "landing on a gift cell stores an extra roll for the winning player",
);
const readyGift = boardWith((state) => {
  state.gift_inventory.player1.extra_rolls = 1;
});
const armedGift = armStoredExtraRoll(readyGift, "player1");
assert(
  armedGift.armed_extra_roll === "player1" &&
    armedGift.gift_inventory.player1.extra_rolls === 0,
  "a stored extra roll can be armed only by its owner on their turn",
);
const spentGift = passRoll(armedGift, 2);
assert(
  spentGift.turn === "player1" && spentGift.armed_extra_roll === null,
  "an armed gift grants another turn even when no piece can move",
);
const naturalSix = passRoll(armedGift, 6);
assert(
  naturalSix.gift_inventory.player1.extra_rolls === 1,
  "a natural extra turn refunds an armed gift instead of wasting it",
);
const legacyGiftState = JSON.parse(JSON.stringify(readyGift)) as Record<
  string,
  unknown
>;
delete legacyGiftState.gift_inventory;
delete legacyGiftState.armed_extra_roll;
const restoredLegacyGift = normalizeBoardState(legacyGiftState, "logic-test");
assert(
  restoredLegacyGift?.gift_inventory.player1.extra_rolls === 0 &&
    restoredLegacyGift.armed_extra_roll === null,
  "older saved Ludo games receive an empty gift inventory safely",
);
assert(
  eligibleQuickRewards({
    level: "romantic",
    mutualPreferenceIds: ["light_dares"],
  }).length === 108,
  "romantic Ludo exposes only its 108 approved rewards",
);
assert(
  eligibleQuickRewards({
    level: "after_hours",
    mutualPreferenceIds: ["bold_dares", "private_rewards"],
  }).every((item) => item.intensity <= 3),
  "After Hours filtering never exceeds the selected level",
);

// Consent never transfers or removes score.
assert(
  LOCAL_SHARED_CONSENT.passPenalty === 0 &&
    DARE_PASS_PENALTY === 0 &&
    LUCKY_DECLINE_BONUS === 0,
  "all three consent systems are penalty-free",
);
let duel = chooseLuckyStarter(createLuckyDuel(), "player1");
duel = beginLuckySpin(duel);
duel = stopLuckySpin(duel, "kiss_10", "kissing");
duel = settleLuckySpin(duel);
duel = finishLuckyTurn(duel, 50, true);
assert(
  duel.scores.player1 === 0 && duel.scores.player2 === 0,
  "declining a wheel result awards neither partner",
);

const intimateQuestions = QUESTIONS.filter((item) =>
  item.id.startsWith("intimate_question_"),
);
assert(QUESTIONS.length === 400, "Know Me owns 400 questions after expansion");
assert(
  intimateQuestions.length === 100,
  "Know Me adds exactly 100 intimate questions",
);
assert(
  new Set(intimateQuestions.map((item) => item.promptAr)).size === 100,
  "the 100 intimate Know Me prompts are textually unique",
);
assert(
  TRUTH_QUESTIONS.length === 130,
  "Truth owns its original 30 plus 100 intimate questions",
);
assert(
  new Set(TRUTH_QUESTIONS.map((item) => item.textAr)).size === 130,
  "Truth prompts are textually unique",
);

// All local games own a distinct 300-item library.
const localIds: LocalSharedGameId[] = [
  "secret_sequence",
  "midnight_draft",
  "intimacy_sync",
  "secret_auction",
  "the_deal",
  "chain_reaction",
  "midnight_memory",
  "double_or_nothing",
  "crossroads",
  "the_vault",
  "midnight_heist",
];
for (const gameId of localIds) {
  const items = buildLocalSharedGameOptions(gameId);
  assert(items.length === 300, `${gameId} owns 300 scenarios`);
  assert(
    new Set(items.map((item) => item.textAr)).size === 300,
    `${gameId} scenarios are textually distinct`,
  );
  assert(
    items.slice(0, 100).every((item) => item.intensity === 1),
    `${gameId} romantic band is isolated`,
  );
  assert(
    items.slice(200).every((item) => item.intensity === 3),
    `${gameId} private band is isolated`,
  );
}

// Director state machine and new-game eligibility.
const wallet = {
  player_id: "p",
  love_points: 0,
  scratch_tokens: 1,
  command_tokens: 0,
  fire_tokens: 0,
};
const eligibility: DirectorEligibilityContext = {
  level: "after_hours",
  mutualPreferenceIds: [
    "light_dares",
    "bold_dares",
    "private_rewards",
    "surprise_round",
    "winner_command",
    "partner_pick",
    "mystery_card",
    "guess_partner",
    "deep_questions",
  ],
  wallets: { player1: wallet, player2: wallet },
  usedDareIds: [],
  usedQuestionIds: [],
};
for (const gameId of localIds) {
  if (gameId === "midnight_memory") continue;
  assert(
    isGameTypeEligible(gameId, eligibility),
    `director can select ${gameId} when its consent requirements are met`,
  );
}
assert(
  isGameTypeEligible("midnight_memory", eligibility) ===
    activePositionIds().length >= 4,
  "director enables Memory only when four real position assets are available",
);
let director = createDirectorState("director-test", "quick");
director = commitNextRound(director, "the_vault", "player1");
assert(
  director.history[0]?.status === "pending",
  "director persists selection before launch",
);
director = activateCurrentRound(director);
assert(
  director.history[0]?.status === "active",
  "director marks a launched game active",
);
director = completeCurrentRound(director, {
  gameType: "the_vault",
  completed: true,
});
const completedAt = director.history[0]?.completedAt;
const duplicate = completeCurrentRound(director, {
  gameType: "the_vault",
  completed: true,
});
assert(
  duplicate.history[0]?.completedAt === completedAt,
  "director completion is exactly-once",
);
let cancelled = activateCurrentRound(
  commitNextRound(
    createDirectorState("cancel-test", "classic"),
    "crossroads",
    "player1",
  ),
);
cancelled = cancelActiveRound(cancelled);
assert(
  cancelled.currentRound === 0 && cancelled.history.length === 0,
  "cancelling an active round removes only that unfinished round",
);

// Remote privacy/resume primitives.
const handoff = buildPassThePhoneSequence("player1");
assert(
  handoff.map((step) => step.stage).join(",") ===
    "cover,private_action,handoff,private_action,reveal",
  "private remote choices reveal only after both actions",
);
assert(
  secretChoicePhase({
    myLocked: true,
    partnerLocked: false,
    revealed: false,
  }) === "waiting_partner",
  "a locked remote choice waits without revealing partner data",
);
assert(
  secretChoicePhase({ myLocked: true, partnerLocked: true, revealed: true }) ===
    "revealed",
  "server reveal state takes precedence after both locks",
);

// Remotely managed content extends, but never mutates, the complete built-in packs.
replaceManagedQuestions([
  {
    id: "managed:q",
    type: "free_answer",
    category: "private",
    intensity: 3,
    promptAr: "سؤال مُدار",
    promptEn: "Managed question",
    enabled: true,
  },
]);
replaceManagedTruthQuestions([
  {
    id: "managed:t",
    category: "desire",
    intensity: 3,
    textAr: "سؤال صراحة مُدار",
    textEn: "Managed truth",
    enabled: true,
  },
]);
replaceManagedDares([
  {
    id: "managed:d",
    category: "private",
    intensity: 3,
    textAr: "حكم مُدار",
    textEn: "Managed rule",
    rewardPoints: 45,
    enabled: true,
  },
]);
replaceManagedLuckyActions([
  {
    id: "managed:r",
    label: "مكافأة مُدارة",
    detail: "تفاصيل",
    icon: "Sparkles",
    points: 45,
    intensity: 3,
    preferenceIds: ["bold_dares", "private_rewards"],
    weight: 8,
    categoryId: "surprise",
  },
]);
assert(
  allQuestions().length === QUESTIONS.length + 1,
  "managed questions extend the built-in Know Me pack",
);
assert(
  allTruthQuestions().length === TRUTH_QUESTIONS.length + 1,
  "managed questions extend the built-in Truth pack",
);
assert(
  allDares().length === 301,
  "managed rules extend the built-in Dare pack",
);
assert(
  allLuckyActions().length === 301,
  "managed rewards extend the built-in wheel pack",
);

console.log(`Logic state suite passed: ${passed} assertions.`);
