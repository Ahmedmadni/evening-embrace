import {
  HOME,
  createBoardState,
  eligibleQuickRewards,
  movablePieces,
  movePiece,
  normalizeBoardState,
  type BoardState,
} from "../src/lib/game/board";
import { DARE_PASS_PENALTY } from "../src/lib/game/dares";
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

console.log(`Logic state suite passed: ${passed} assertions.`);
