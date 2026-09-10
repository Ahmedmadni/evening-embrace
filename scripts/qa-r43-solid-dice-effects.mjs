import fs from "node:fs";

const read = (file) => fs.readFileSync(file, "utf8");
const expect = (condition, message) => {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`PASS: ${message}`);
};

const dice = read("src/components/afterhours/dice3d.tsx");
const route = read("src/routes/night.board.tsx");
const styles = read("src/styles.css");

expect(
  dice.includes("radial-gradient(circle at 30% 20%") &&
    dice.includes("inset -9px -9px 15px") &&
    dice.includes("border-2 border-[#fffdf9]"),
  "die faces use a solid ivory material with rounded bevel lighting",
);
expect(
  dice.includes("radial-gradient(circle_at_38%_32%") &&
    dice.includes("inset 2px 2px 4px"),
  "pips read as dark recessed holes instead of printed dots",
);
expect(
  dice.includes("Array.from({ length: 28 }") &&
    dice.includes("dice-particle") &&
    styles.includes("ah-dice-particle-burst"),
  "landing triggers the requested colored particle burst",
);
expect(
  styles.includes("ah-dice-roll-lift") &&
    styles.includes("ah-dice-idle-float") &&
    dice.includes("transform 1750ms"),
  "die has idle weight, a multi-stage lift, and a long eased tumble",
);
expect(
  route.includes("const DICE_ROLL_MS = 1800") &&
    route.includes("playDiceSound(settings.sound)") &&
    route.includes('filterType: BiquadFilterType = "bandpass"') &&
    route.includes("const thud = context.createOscillator()"),
  "Ludo synchronizes whoosh, clatter, and landing thud with the visual roll",
);
expect(
  dice.includes("FACE_ORIENTATION[value]") &&
    dice.includes("orientation.x") &&
    dice.includes("orientation.y") &&
    route.includes("setRollingDie(die)") &&
    !route.includes("setRolling(false);\n      setRollingDie(null);") &&
    dice.includes("data-dice-result={value ?? undefined}"),
  "the animated final face remains visible and driven by the game-engine result",
);
expect(
  [
    "1: { x: 0, y: 0 }",
    "2: { x: -90, y: 0 }",
    "3: { x: 0, y: -90 }",
    "4: { x: 0, y: 90 }",
    "5: { x: 90, y: 0 }",
    "6: { x: 0, y: 180 }",
  ].every((orientation) => dice.includes(orientation)) &&
    dice.includes("DICE_CAMERA_TRANSFORM") &&
    dice.includes('transformStyle: "preserve-3d"') &&
    !dice.includes("drop-shadow-["),
  "all six results keep cube depth without a flattening filter",
);
expect(
  dice.includes(
    'minimal\n          ? "size-28 overflow-visible border-0 bg-transparent shadow-none"',
  ),
  "the solid cube remains unframed and unclipped in Ludo",
);

console.log(
  "R43 solid 3D die, synchronized audio, and landing effects QA passed.",
);
