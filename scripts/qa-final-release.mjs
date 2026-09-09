import fs from "node:fs";
import path from "node:path";

const read = (file) => fs.readFileSync(file, "utf8");
const expect = (condition, message) => {
  if (!condition) throw new Error(message);
};

const hub = read("src/routes/night.index.tsx");
const ludo = read("src/components/afterhours/ludoBoard.tsx");
const board = read("src/routes/night.board.tsx");

const gameSection = hub.slice(hub.indexOf("const coreGames:"), hub.indexOf("return (", hub.indexOf("const coreGames:")));
const illustrationPaths = [...gameSection.matchAll(/illustration:\s*"([^"]+)"/g)].map((match) => match[1]);
expect(illustrationPaths.length === 15, `expected 15 illustrated game cards, found ${illustrationPaths.length}`);
expect(new Set(illustrationPaths).size === illustrationPaths.length, "every game card must use a distinct illustration");

for (const asset of illustrationPaths) {
  const file = path.join("public", asset.replace(/^\//, ""));
  expect(fs.existsSync(file), `missing game illustration: ${asset}`);
  expect(fs.statSync(file).size > 250, `game illustration is unexpectedly empty: ${asset}`);
}

const pawnStart = ludo.indexOf("function LudoPawn");
const pawnEnd = ludo.indexOf("export function BoardGrid", pawnStart);
const pawn = ludo.slice(pawnStart, pawnEnd);
expect(pawn.includes("rounded-full"), "Ludo pieces must use the classic round head and base");
expect(pawn.includes("rounded-t-full"), "Ludo pieces must keep the classic pawn body");
expect(!pawn.includes("gradient"), "Ludo pieces must not use visual-effect gradients");
expect(!pawn.includes("shadow"), "Ludo pieces must not use visual-effect shadows");
expect(!pawn.includes("clipPath"), "Ludo pieces must stay simple and CSS-native");
expect(ludo.includes("SAFE_TILES.map") && ludo.includes("ShieldCheck"), "all protected Ludo cells must be visibly marked");
expect(ludo.includes("mx-auto") && ludo.includes("aspect-square"), "the Ludo board must remain centered and square");

expect(board.includes('role="status"'), "board results must render as an inline status beside the dice");
expect(!board.includes("<BoardEvent"), "the blocking board event modal must remain removed");
expect(board.includes("<Dice3D"), "the board must keep the 3D dice");
expect(board.includes('board.turn === "player2"') && board.includes("rotate-180"), "the wife dice must appear at the opposite top edge");
expect(board.includes('board.turn === "player1"') && board.includes("minimal"), "the husband dice must appear at the bottom in compact mode");
expect(!board.includes("<TurnHud"), "the Ludo screen must not show turn-of-player text");

console.log("Final game-art, Ludo-piece, and inline-result release QA passed.");
