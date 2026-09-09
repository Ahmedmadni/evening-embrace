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
expect(pawn.includes("rounded-full"), "Ludo pieces must remain simple circular discs");
expect(pawn.includes("radial-gradient"), "Ludo discs need a subtle physical highlight");
expect(!pawn.includes("clipPath"), "Ludo pieces must not return to tall pawn silhouettes");
expect(!pawn.includes("rounded-[55%_55%"), "Ludo pieces must not return to the old sculpted shape");

expect(board.includes('role="status"'), "board results must render as an inline status beside the dice");
expect(!board.includes("<BoardEvent"), "the blocking board event modal must remain removed");
expect(board.includes("<Dice3D"), "the board must keep the 3D dice");

console.log("Final game-art, Ludo-piece, and inline-result release QA passed.");
