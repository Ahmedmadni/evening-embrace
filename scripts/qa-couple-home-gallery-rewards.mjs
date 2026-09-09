import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const expect = (source, needle, message) => {
  if (!source.includes(needle)) throw new Error(message);
};

const profile = read("src/lib/game/localCoupleProfile.ts");
const store = read("src/lib/game/store.tsx");
const setup = read("src/routes/setup.tsx");
const home = read("src/routes/index.tsx");
const gallery = read("src/routes/positions.tsx");
const hub = read("src/routes/night.index.tsx");
const rewards = read("src/components/afterhours/winnerRewardPicker.tsx");

expect(profile, "LOCAL_COUPLE_PROFILE_KEY", "names-only local profile key is missing");
expect(profile, "player1: SavedLocalPlayer", "local profile must contain only explicit player profiles");
for (const forbidden of ["preferences", "mutual_preference", "history", "session", "answer"]) {
  if (profile.includes(forbidden)) throw new Error(`local profile must not persist ${forbidden}`);
}
expect(store, "freshEphemeralState()", "local play must hydrate remembered names without hydrating a night");
expect(setup, "تذكّر الأسماء على هذا الجهاز", "names-only saving needs a visible choice");
expect(setup, "لا تُحفظ اختيارات التراضي أو تاريخ اللعب", "local privacy scope must be explicit");
expect(home, 'navigate({ to: "/positions" })', "home gallery must open the standalone gallery");
expect(gallery, "activePositionIds()", "gallery must render the complete active manifest");
if (gallery.includes("savePositionDeckState") || gallery.includes("appendPositionHistoryEntry")) {
  throw new Error("browsing the gallery must not consume cards or write game history");
}
expect(home, "couple?.partnerId", "home must show the linked Google-couple state");
expect(home, 'navigate({ to: "/night/remote" })', "linked partners need a shared-play action");
expect(hub, "كروت القرب", "position cards must be a standalone game with the simplified Egyptian-Arabic title");
expect(hub, "WinnerRewardPicker", "competitive winners need a unified reward choice");
if (hub.includes('chooseCardMode("command")')) {
  throw new Error("commands must not appear as a standalone game choice");
}
expect(rewards, 'type RewardType = "position" | "command"', "winner reward must offer position or command cards");
expect(rewards, "تخطي الجائزة بدون عقوبة", "reward consent needs a penalty-free skip");
expect(rewards, "التنفيذ يحتاج موافقة الطرفين", "position rewards must require fresh mutual consent");

console.log("Couple home, gallery, local-profile and winner-reward QA passed.");
