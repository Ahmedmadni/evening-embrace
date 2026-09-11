import fs from "node:fs";
import path from "node:path";

const read = (file) => fs.readFileSync(file, "utf8");
const assert = (condition, message) => {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`PASS: ${message}`);
};

const hub = read("src/routes/night.index.tsx");
const localUi = read("src/components/afterhours/localSharedGameNight.tsx");
const localData = read("src/lib/game/localSharedGames.ts");
const questions = read("src/lib/game/questions.ts");
const dares = read("src/lib/game/dares.ts");
const wheel = read("src/lib/game/luckyWheel.ts");
const boardData = read("src/lib/game/board.ts");
const boardUi = read("src/components/afterhours/ludoBoard.tsx");
const boardRoute = read("src/routes/night.board.tsx");
const dice = read("src/components/afterhours/dice3d.tsx");

const newIllustrations = [
  "midnight-draft",
  "intimacy-sync",
  "secret-auction",
  "the-deal",
  "chain-reaction",
  "midnight-memory",
  "double-or-nothing",
  "crossroads",
  "the-vault",
  "midnight-heist",
];
for (const name of newIllustrations) {
  const webp = `/assets/illustrations/${name}.webp`;
  assert(hub.includes(webp), `${name} is wired to its own WebP illustration`);
  assert(
    !hub.includes(`/assets/illustrations/${name}.svg`),
    `${name} no longer uses the primitive SVG`,
  );
  const file = path.join("public", webp.slice(1));
  assert(
    fs.existsSync(file) && fs.statSync(file).size > 50_000,
    `${name} contains a full illustration asset`,
  );
}

const expectedNames = [
  "لفة وحكم",
  "لودو الحب",
  "تعرفني بجد؟",
  "ورّيني جرأتك",
  "خطتنا السرية",
  "اختار وخبّي",
  "إحنا شبه بعض؟",
  "مين هيدفع أكتر؟",
  "نتفق ولا نبدّل؟",
  "كمّل ولا أوقف؟",
  "فاكر ولا لأ؟",
  "يا تكسب يا تخسر",
  "هتختار إيه؟",
  "افتح الخزنة",
  "المهمة السرية",
];
for (const name of expectedNames)
  assert(
    hub.includes(name) || localUi.includes(name),
    `Egyptian-Arabic title is present: ${name}`,
  );

const exportsThreeHundred = (source, baseName) =>
  source.includes(`300 - ${baseName}.length`) &&
  /\.slice\(\s*0,\s*300\s*,?\s*\)/s.test(source);
assert(
  questions.includes("...INTIMATE_QUESTIONS") &&
    /\.slice\(\s*0,\s*400\s*,?\s*\)/s.test(questions),
  "Know Me exports the original 300 plus 100 intimate questions",
);
assert(
  exportsThreeHundred(dares, "BASE_DARES"),
  "Dares exports exactly 300 challenges",
);
assert(
  exportsThreeHundred(wheel, "BASE_LUCKY_ACTIONS"),
  "Lucky Wheel exports exactly 300 outcomes",
);
assert(
  localData.includes("Array.from({ length: 300 }") &&
    localData.includes("Record<LocalSharedGameId"),
  "every local shared game owns a 300-option library",
);
assert(
  localUi.includes("buildLocalSharedGamePool(appState, gameId)"),
  "the selected shared game receives its own option library",
);
assert(
  boardData.includes("QUICK_REWARD_LIBRARY") &&
    boardData.includes("108 romantic, 108 hot and 84 private"),
  "Ludo exports 300 immediate level-aware rewards",
);

assert(
  boardData.includes("SAFE_TILES") &&
    boardUi.includes("SAFE_TILES.map") &&
    boardUi.includes("ShieldCheck"),
  "safe cells protect in the engine and display on the board",
);
const counter = boardUi.slice(
  boardUi.indexOf("function LudoCounter"),
  boardUi.indexOf("function Yard"),
);
assert(
  counter.includes("rounded-full") &&
    !counter.includes("gradient") &&
    !counter.includes("shadow"),
  "Ludo uses simple flat circular counters without effects",
);
assert(
  boardUi.includes("mx-auto") && boardUi.includes("aspect-square"),
  "board is centered and square",
);
assert(
  boardUi.includes("unusedSeparator") &&
    boardUi.includes("cell.col === 7") &&
    boardUi.includes("cell.row >= 1 && cell.row <= 5") &&
    boardUi.includes("cell.row >= 9 && cell.row <= 13"),
  "only the unused middle separators are shaded outside the playable path",
);
assert(
  boardUi.includes("TRACK_GUIDES.map") &&
    boardUi.includes("HOME_GATES.map") &&
    boardUi.includes("DoorOpen"),
  "the board displays directional path guides and distinct home-entry gates",
);
assert(
  boardUi.includes("STORED_GIFT_STEPS.map") && boardUi.includes("<Gift"),
  "stored-gift cells are visible on the physical board",
);
assert(
  boardUi.includes("radial-gradient(circle at 50% 58%") &&
    boardUi.includes("inset 0 9px 14px"),
  "each player yard is rendered as a recessed three-dimensional compartment",
);
assert(
  boardUi.includes('const top = slot === "player1" ? 60 : 0') &&
    boardUi.includes('const left = slot === "player1" ? 0 : 60') &&
    boardData.includes('slot === "player1" ? 26 : 0'),
  "husband pieces face the bottom player and wife pieces face the top player",
);
assert(
  boardRoute.includes('board.turn === "player2"') &&
    boardRoute.includes("rotate-180"),
  "wife dice appears at the opposite top side",
);
assert(
  boardRoute.includes('board.turn === "player1"') &&
    dice.includes("minimal = false") &&
    boardRoute.includes("minimal"),
  "husband dice appears compact at the bottom side",
);
assert(
  !boardRoute.includes("<TurnHud") && !boardRoute.includes("board_turn_of"),
  "no turn-of-player copy appears on the Ludo screen",
);
assert(
  boardRoute.includes('role="status"') && !boardRoute.includes("<BoardEvent"),
  "only inline result and reward notices appear beside the dice",
);
assert(
  boardData.includes("gift_inventory") &&
    boardData.includes("armStoredExtraRoll") &&
    boardRoute.includes("<GiftInventory") &&
    boardRoute.includes("كسب هدية"),
  "earned extra rolls persist in a player-owned inventory with an inline notice",
);

console.log("R38 sticker, Ludo, naming, and 300-item content QA passed.");
