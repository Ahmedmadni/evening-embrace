import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const assert = (condition, message) => {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`PASS: ${message}`);
};

const wheel = read("src/lib/game/luckyWheel.ts");
const duel = read("src/lib/game/luckyDuel.ts");
const ui = read("src/components/afterhours/lucky.tsx");
const route = read("src/routes/night.lucky.tsx");

assert(wheel.includes("export const LUCKY_ACTIONS"), "Lucky uses action-first sectors");
assert(wheel.includes('id: "kiss_10"') && wheel.includes('id: "testicle_massage"'), "Wheel contains clear foreplay actions");
assert(wheel.includes("action.preferenceIds.every"), "After Hours actions require all intimate mutual preferences");
assert(duel.includes("totalSpins: 6"), "The duel gives three spins to each player");
assert(duel.includes('status: "spinning"') && duel.includes('status: "stopping"'), "Spin and stop are separate state transitions");
assert(ui.includes("إيقاف العجلة") && ui.includes("lucky-wheel-cruise"), "Wheel exposes a real stop control and continuous rotation");
assert(ui.includes("fontWeight=\"900\""), "Arabic sector labels are bold and rendered on the wheel");
assert(route.includes("تخطي من غير عقوبة"), "Every action can be skipped without penalty");
assert(route.includes("createPositionNight(3"), "Winner reward is exactly three position cards");
assert(route.includes("<PositionHandGrid"), "Winner chooses from face-down cards");

console.log("Lucky duel QA passed.");
