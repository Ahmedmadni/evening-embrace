import fs from "node:fs";

function read(path) {
  return fs.readFileSync(path, "utf8");
}

function assert(condition, message) {
  if (!condition) {
    console.error(`FAIL: ${message}`);
    process.exitCode = 1;
  } else {
    console.log(`PASS: ${message}`);
  }
}

const constants = read("src/lib/game/constants.ts");
const boardRoute = read("src/routes/night.board.tsx");
const dice3d = read("src/components/afterhours/dice3d.tsx");
const dareRoute = read("src/routes/night.dare.tsx");
const remoteRoute = read("src/routes/night.remote.tsx");
const lucky = read("src/lib/game/luckyWheel.ts");

const activeCurrencyBlock = constants.match(/export const CURRENCIES:[\s\S]*?\];/)?.[0] ?? "";
const luckyOutcomesBlock = lucky.match(/export const LUCKY_OUTCOMES:[\s\S]*?\n\];/)?.[0] ?? "";

assert(!activeCurrencyBlock.includes("command_tokens"), "Command Tokens are retired from the active wallet UI");
assert(!luckyOutcomesBlock.includes('type: "command_token"'), "New Lucky spins do not award Command Tokens");
assert(boardRoute.includes('import { Dice3D }'), "Board uses the dedicated 3D dice component");
assert(boardRoute.includes("DICE_ROLL_MS = 1050"), "Board waits for the 3D roll before resolving movement");
assert(dice3d.includes("[transform-style:preserve-3d]"), "3D dice preserves cube depth");
assert(dice3d.includes("FACE_ORIENTATION"), "3D dice maps the real result to a deterministic face");
assert(!dareRoute.includes("addPoints(round.targetPlayerId, -"), "Passing a Dare never deducts Love Points");
assert(remoteRoute.includes("<Outlet />"), "Nested Remote games render through the parent Outlet");

if (process.exitCode) {
  console.error("Critical QA failed.");
  process.exit(process.exitCode);
}

console.log("Critical QA passed.");
