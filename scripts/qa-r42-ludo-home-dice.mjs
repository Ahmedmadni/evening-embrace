import fs from "node:fs";

const read = (file) => fs.readFileSync(file, "utf8");
const expect = (condition, message) => {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`PASS: ${message}`);
};

const board = read("src/components/afterhours/ludoBoard.tsx");
const dice = read("src/components/afterhours/dice3d.tsx");
const route = read("src/routes/night.board.tsx");

for (const coordinate of ["1.525", "3.475", "10.525", "12.475"]) {
  expect(
    board.includes(coordinate),
    `home layout uses the corrected ${coordinate} center coordinate`,
  );
}
expect(
  board.includes("style={cellStyle(cell)}"),
  "home bases and pieces still share one coordinate system",
);

expect(
  dice.includes(
    'minimal\n          ? "size-28 overflow-visible border-0 bg-transparent shadow-none"',
  ),
  "minimal Ludo die has a free transparent hit area without a decorative frame",
);
expect(
  dice.includes("!minimal ? (") && dice.includes("جاهز للرمي"),
  "visible dice labels are omitted in minimal Ludo mode",
);
expect(
  route.match(/<Dice3D[\s\S]*?minimal/g)?.length === 2,
  "both shared-phone Ludo sides use the corrected minimal die",
);

console.log("R42 Ludo home-piece centering and unframed dice QA passed.");
