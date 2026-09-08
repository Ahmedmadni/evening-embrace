import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const catalog = read("src/lib/game/gameHelp.ts");
const help = read("src/components/afterhours/gameHelpHold.tsx");
const nav = read("src/components/afterhours/nav.tsx");
const localHub = read("src/routes/night.index.tsx");
const remoteLobby = read("src/components/afterhours/onlineGameLobby.tsx");

const ids = [
  "director",
  "board",
  "know_me",
  "truth",
  "dare",
  "positions",
  "commands",
  "mixed",
  "last_card_standing",
  "dice_duel",
  "secret_sequence",
  "midnight_draft",
  "intimacy_sync",
  "lucky",
  "scratch",
];

const checks = [
  [ids.every((id) => catalog.includes(`${id}: {`)), "central help catalog covers every current game/mode"],
  [help.includes("onPointerDown={openHelp}") && help.includes("onPointerUp={closeHelp}") && help.includes("onPointerCancel={closeHelp}"), "help opens on press and closes on finger/pointer release"],
  [help.includes("Release to close") && help.includes("ارفع إصبعك لإغلاق الشرح"), "overlay explicitly teaches release-to-close behavior"],
  [help.includes("createPortal") && help.includes("fixed inset-0") && help.includes("z-[120]"), "help explanation renders as a full-screen overlay"],
  [nav.includes("gameHelpForPath") && nav.includes("/night/board") && nav.includes("/night/know-me") && nav.includes("/night/dare") && nav.includes("/night/positions") && nav.includes("/night/commands") && nav.includes("/night/scratch") && nav.includes("/night/lucky") && nav.includes("/night/play"), "active local game headers infer the correct help entry"],
  [localHub.includes('gameId="director"') && localHub.includes('gameId="positions"') && !localHub.includes('gameId="commands"') && !localHub.includes('gameId="mixed"') && localHub.includes("HELP_BY_ROUTE[route]") && localHub.includes("GameHelpHoldIcon gameId={gameId}"), "local game chooser exposes hold-help on every displayed game while command and mixed modes remain reward-only"],
  [remoteLobby.includes("GAMES.map") && remoteLobby.includes("GameHelpHoldIcon gameId={helpIdForGame(game.id)}") && remoteLobby.includes("activeGame"), "remote game cards and active runtime expose the same hold-help interaction"],
  [catalog.includes("not advance consent") || catalog.includes("ليس موافقة مسبقة") || catalog.includes("مش موافقة مسبقة"), "game help preserves the consent boundary for outcome-driven games"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, label] of checks) console.log(`${ok ? "PASS" : "FAIL"}: ${label}`);
if (failed.length) process.exit(1);
console.log("Game help hold QA passed.");
