import fs from "node:fs";

function read(path) {
  return fs.readFileSync(path, "utf8");
}

function expect(source, needle, message) {
  if (!source.includes(needle)) throw new Error(message);
}

const index = read("src/routes/index.tsx");
const setup = read("src/routes/setup.tsx");
const auth = read("src/lib/auth/auth.ts");
const store = read("src/lib/game/store.tsx");
const storage = read("src/lib/game/localPlayStorage.ts");

expect(index, "سجّل الدخول للمزامنة", "entry screen must offer account saving");
expect(index, "العب على هذا الجهاز", "entry screen must offer local play");
expect(index, "وتظل بيانات الليلة مؤقتة", "entry screen must disclose that night data stays ephemeral");
expect(index, 'persistenceMode === "undecided"', "startup must recognize an unresolved local mode");
// Consent-first entry (2026-12-17): hydration resolves to the entry landing,
// and ephemeral local play starts only after the adults/consent checkbox —
// never automatically, so the age/consent gate cannot be bypassed.
expect(index, "if (!hydrated) {", "startup must wait for hydration before resolving entry mode");
expect(index, 'if (persistenceMode === "undecided") return <EntryLanding />;', "unresolved mode must land on the consent entry screen after hydration");
expect(index, "disabled={!checked}", "entry choices must stay disabled until adults/consent is confirmed");
expect(index, "startEphemeralLocalPlay();", "local play must enter ephemeral mode from the entry screen");
expect(index, "اللعب المحلي متاح الآن بدون انتظار", "Cloud failure needs a non-blocking local fallback");
expect(setup, 'persistenceMode === "ephemeral"', "setup must allow account-free local play");
expect(setup, 'startSession();', "initial local setup must start an all-enabled night");
expect(setup, 'navigate({ to: "/night" })', "initial local setup must enter the game hub directly");
expect(auth, 'persistenceMode !== "persistent"', "Cloud auth must stay idle outside account mode");
expect(store, 'persistenceMode !== "persistent"', "root game state must persist only in account mode");
expect(storage, 'mode === "ephemeral"', "game storage adapter must keep ephemeral data in memory");

const gameStorageFiles = [
  "src/components/afterhours/commandRewardPicker.tsx",
  "src/components/afterhours/mixedCardNight.tsx",
  "src/components/afterhours/localSharedGameNight.tsx",
  "src/lib/game/localSharedGames.ts",
  "src/components/afterhours/rewardCards.tsx",
  "src/lib/game/commandDeck.ts",
  "src/lib/game/commandHistory.ts",
  "src/lib/game/commandSession.ts",
  "src/lib/game/dareRound.ts",
  "src/lib/game/gameDirector.ts",
  "src/lib/game/knowMe.ts",
  "src/lib/game/luckyRound.ts",
  "src/lib/game/mixedCardNight.ts",
  "src/lib/game/positionDeck.ts",
  "src/lib/game/positionHistory.ts",
  "src/lib/game/positionNight.ts",
  "src/lib/game/positionRound.ts",
  "src/lib/game/rewardModifier.ts",
  "src/lib/game/scratchRound.ts",
  "src/routes/night.board.tsx",
  "src/routes/night.dare.tsx",
  "src/routes/night.know-me.tsx",
  "src/routes/night.play.tsx",
  "src/lib/game/store.tsx",
];

for (const path of gameStorageFiles) {
  const source = read(path);
  if (source.includes("window.localStorage")) {
    throw new Error(`${path} bypasses the local-play storage boundary`);
  }
}

const authStorage = read("src/integrations/supabase/previewAuthStorage.ts");
expect(authStorage, "return localStorage;", "account auth storage must remain separate");
if (authStorage.includes("localPlayStorage")) {
  throw new Error("account auth storage must not use the local-game adapter");
}

console.log("R14.1 local entry and ephemeral storage invariants passed.");
