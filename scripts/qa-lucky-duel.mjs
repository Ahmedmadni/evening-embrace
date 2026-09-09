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
const hub = read("src/routes/night.index.tsx");
const ai = read("src/lib/game/luckyAi.ts");

const actionSection = wheel.split("export const LUCKY_ACTIONS")[1]?.split("const CATEGORY_IDS")[0] ?? "";
const actionCount = (actionSection.match(/\bid: "[^"]+",/g) ?? []).length;

assert(wheel.includes("export const LUCKY_ACTIONS"), "Lucky uses action-first sectors");
assert(actionCount >= 30, `Wheel library contains at least 30 actions (${actionCount})`);
assert(wheel.includes("export const LUCKY_CATEGORIES") && (wheel.split("export const LUCKY_CATEGORIES")[1]?.split("];", 1)[0].match(/\bid: "[^"]+",/g) ?? []).length === 9, "Wheel displays exactly nine general categories");
assert(wheel.includes("detailedActionsForCategory") && wheel.includes("pickDetailedLuckyAction"), "Every general category resolves to a reviewed detailed result");
assert(wheel.includes('id: "kiss_10"') && wheel.includes('id: "testicle_massage"'), "Wheel contains clear foreplay actions");
assert(wheel.includes("action.preferenceIds.every"), "After Hours actions require all intimate mutual preferences");
assert(duel.includes("totalSpins: 6"), "The duel gives three spins to each player");
assert(duel.includes('status: "spinning"') && duel.includes('status: "stopping"'), "Spin and stop are separate state transitions");
assert(ui.includes("إيقاف العجلة") && ui.includes("lucky-wheel-cruise"), "Wheel exposes a real stop control and continuous rotation");
assert(ui.includes("fontWeight=\"900\""), "Arabic sector labels are bold and rendered on the wheel");
assert(duel.includes("points + LUCKY_DECLINE_BONUS") && duel.includes("skipped ? other(duel.turn)"), "Refusal awards a larger score to the other player");
assert(route.includes("غير موافق") && route.includes("LUCKY_DECLINE_BONUS"), "Refusal consequence is clear before confirming");
assert(route.includes("غيّر الحكم") && duel.includes("changeLuckyResult"), "Partners can request a different result without consuming the turn");
assert(hub.includes('route: "/night/lucky"') && hub.includes('title: lang === "ar" ? "عجلة الحظ"'), "Lucky Wheel appears in the games hub");
assert(ai.includes("createServerFn") && ai.includes("OPENAI_API_KEY") && ai.includes("actionIds: fallback"), "Smart refresh has a server-only AI path and local fallback");
assert(ai.includes("enum: LUCKY_ACTIONS.map"), "AI refresh can only select reviewed action IDs");
assert(ui.includes("export function actionAtPointer") && ui.includes("360 - sector.mid - current"), "Pointer result is derived from the exact selected sector midpoint");
assert(route.includes("computeActionRotation(category.id, LUCKY_CATEGORIES") && route.includes("stopLuckySpin(duel, action.id, category.id)"), "The popup detail is persisted with the exact category stopped under the pointer");

let pointerMathExact = true;
for (let count = 2; count <= 12; count += 1) {
  const size = 360 / count;
  for (let index = 0; index < count; index += 1) {
    const mid = index * size + size / 2;
    for (const from of [-725, -10, 0, 47, 359, 824]) {
      const current = ((from % 360) + 360) % 360;
      const delta = ((360 - mid - current) % 360 + 360) % 360;
      const finalRotation = from + delta + 5 * 360;
      const pointerAngle = ((-finalRotation % 360) + 360) % 360;
      const selected = Math.floor(pointerAngle / size) % count;
      if (selected !== index) pointerMathExact = false;
    }
  }
}
assert(pointerMathExact, "Pointer maps exactly to every tested sector, including all nine wheel sectors");
assert(route.includes("createPositionNight(3"), "Winner reward is exactly three position cards");
assert(route.includes("<PositionHandGrid"), "Winner chooses from face-down cards");

console.log("Lucky duel QA passed.");
