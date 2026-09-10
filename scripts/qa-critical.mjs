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
const mixedNight = read("src/lib/game/mixedCardNight.ts");
const remoteRoute = read("src/routes/night.remote.tsx");
const remoteKnowMeRoute = read("src/routes/night.remote.know-me.tsx");
const lucky = read("src/lib/game/luckyWheel.ts");
const nightSetup = read("src/routes/night.setup.tsx");
const nightPreferences = read("src/routes/night.preferences.tsx");
const coupleSetup = read("src/routes/setup.tsx");
const gameStore = read("src/lib/game/store.tsx");
const auth = read("src/lib/auth/auth.ts");
const supabaseBridge = read("src/lib/supabase/client.ts");
const remotePreferences = read("src/lib/remote/remotePreferences.ts");
const remotePreferencesUi = read(
  "src/components/afterhours/remotePreferences.tsx",
);
const remotePreferencesMigration = read(
  "supabase/migrations/20260903050000_remote_preferences.sql",
);
const remoteDare = read("src/lib/remote/games/remoteDare.ts");
const remoteDareUi = read("src/components/afterhours/remoteDare.tsx");
const remoteDareMigration = read(
  "supabase/migrations/20260903060000_remote_dare.sql",
);
const remoteGameSwitchGuard = read(
  "supabase/migrations/20260903060100_remote_game_switch_guard.sql",
);
const remotePositions = read("src/lib/remote/games/remotePositions.ts");
const remotePositionsUi = read("src/components/afterhours/remotePositions.tsx");
const remotePositionsMigration = read(
  "supabase/migrations/20260903070000_remote_position_night.sql",
);

const activeCurrencyBlock =
  constants.match(/export const CURRENCIES:[\s\S]*?\];/)?.[0] ?? "";
const luckyOutcomesBlock =
  lucky.match(/export const LUCKY_OUTCOMES:[\s\S]*?\n\];/)?.[0] ?? "";

assert(
  !activeCurrencyBlock.includes("command_tokens"),
  "Command Tokens are retired from the active wallet UI",
);
assert(
  !luckyOutcomesBlock.includes('type: "command_token"'),
  "New Lucky spins do not award Command Tokens",
);
assert(
  gameStore.includes('game_level: "after_hours"') &&
    gameStore.includes("mutual_preference_ids: PREFERENCE_ITEMS.map"),
  "A new local night enables every built-in category by default",
);
assert(
  nightSetup.includes("AutomaticNightSetup") &&
    nightPreferences.includes("RetiredPreferencesRedirect"),
  "Legacy setup and preference URLs redirect into the ready game hub",
);
assert(
  !coupleSetup.includes("PLAYER_COLOR_CLASS") &&
    coupleSetup.includes("احفظ وابدأ اللعب"),
  "Entry setup asks only for names and avatars before play",
);
assert(
  boardRoute.includes("import { Dice3D }"),
  "Board uses the dedicated 3D dice component",
);
assert(
  boardRoute.includes("DICE_ROLL_MS = 1800"),
  "Board waits for the full solid-dice roll before resolving movement",
);
assert(
  dice3d.includes("[transform-style:preserve-3d]"),
  "3D dice preserves cube depth",
);
assert(
  dice3d.includes("FACE_ORIENTATION"),
  "3D dice maps the real result to a deterministic face",
);
assert(
  dice3d.includes("DICE_CAMERA_TRANSFORM") && !dice3d.includes("drop-shadow-["),
  "3D dice keeps a visible camera angle without a flattening filter",
);
assert(
  !boardRoute.includes("setRolling(false);\n      setRollingDie(null);"),
  "Board keeps the rolled face visible after landing",
);
assert(
  !dareRoute.includes("addPoints(round.targetPlayerId, -"),
  "Passing a Dare never deducts Love Points",
);
assert(
  dareRoute.includes("LEGACY_COMMAND_MODE_ENTRY_ENABLED = false"),
  "Old token-paid Command Mode cannot start in new Dare rounds",
);
assert(
  mixedNight.includes("CommandNight.offeredIds still prevents"),
  "Mixed command selection recovers safely after refresh without repeat",
);
assert(
  remoteRoute.includes("<Outlet />"),
  "Nested Remote games render through the parent Outlet",
);
assert(
  supabaseBridge.includes("VITE_SUPABASE_PUBLISHABLE_KEY") &&
    supabaseBridge.includes("lovableCloudSupabase"),
  "Existing auth/couple/remote modules reuse Lovable Cloud's generated Supabase client",
);
assert(
  supabaseBridge.includes("VITE_SUPABASE_ANON_KEY"),
  "Legacy anon-key Supabase deployment remains supported outside Lovable Cloud",
);
assert(
  auth.includes('lovable.auth.signInWithOAuth("google"') &&
    auth.includes("redirect_uri: window.location.origin"),
  "Google OAuth uses Lovable Cloud broker with preview-safe redirect",
);
assert(
  remotePreferencesMigration.includes("primary key (session_id, user_id)") &&
    remotePreferencesMigration.includes(
      "revoke all on table public.remote_preference_submissions from authenticated",
    ),
  "Remote raw preferences are session-scoped and not directly readable",
);
assert(
  remotePreferencesMigration.includes(
    "a.value = 'want' and b.value in ('want', 'maybe')",
  ) &&
    remotePreferencesMigration.includes(
      "b.value = 'want' and a.value in ('want', 'maybe')",
    ),
  "Remote mutual preferences require a want+want or want+maybe match",
);
assert(
  remotePreferences.includes('supabase.rpc("get_remote_preferences_status")') &&
    remotePreferences.includes('supabase.rpc("submit_remote_preferences"'),
  "Remote preference client uses the privacy-preserving RPC surface",
);
assert(
  remotePreferencesUi.includes("Only mutual choices are shown") &&
    remotePreferencesUi.includes("إجابتك خاصة"),
  "Remote preferences UI communicates the private/raw vs mutual-only boundary",
);
assert(
  remoteDare.includes("selectDare({") &&
    remoteDare.includes("mutualPreferenceIds: preferences.mutualIds") &&
    remoteDare.includes("effectiveLevel"),
  "Remote Dare selection reuses the local consent-aware dare selector",
);
assert(
  remoteDareMigration.includes("remote preferences not ready") &&
    remoteDareMigration.includes("dare category not mutually enabled"),
  "Remote Dare cannot start until both private preference submissions allow dares",
);
assert(
  remoteDareMigration.includes("caller_slot <> (s.state ->> 'targetSlot')") &&
    remoteDareMigration.includes("not the target player"),
  "Only the target player can accept, redraw, pass, or finish a Remote Dare",
);
assert(
  !remoteDareMigration.includes("pass penalty") &&
    !remoteDareMigration.includes("love_points"),
  "Remote Dare passing has no penalty and does not fake a cloud wallet",
);
assert(
  remoteGameSwitchGuard.includes("another remote game is active") &&
    remoteGameSwitchGuard.includes(
      "new.current_game is distinct from old.current_game",
    ),
  "An unfinished remote game cannot be overwritten by starting another game",
);
assert(
  remoteDareUi.includes("الرفض من غير أي عقوبة") &&
    remoteRoute.includes("<RemoteDarePanel"),
  "Remote Dare UI exposes the consent-safe flow from the Remote lobby",
);
assert(
  remoteKnowMeRoute.includes("getRemotePreferencesStatus") &&
    remoteKnowMeRoute.includes(
      "const sharedLevel = preferences?.effectiveLevel ?? null",
    ),
  "Remote Know Me reads the effective shared level from private remote preferences",
);
assert(
  !remoteKnowMeRoute.includes('pickNextQuestion("romantic"') &&
    remoteKnowMeRoute.includes("pickNextQuestion(sharedLevel"),
  "Remote Know Me no longer hardcodes Romantic for new rounds",
);
assert(
  remoteKnowMeRoute.includes("otherGameActive") &&
    remoteKnowMeRoute.includes("في لعبة شغالة دلوقتي"),
  "Remote Know Me blocks UI-level cross-game overwrite while another round is active",
);
assert(
  remotePositionsMigration.includes("remote_position_deck_state") &&
    remotePositionsMigration.includes("selected_ids = '{}'::integer[]") &&
    remotePositionsMigration.includes("last_selected_id"),
  "Remote Position selected cards stay out until the shared long-cycle deck resets",
);
assert(
  remotePositionsMigration.includes("p_offered_ids") &&
    remotePositionsMigration.includes("p_selected_night") &&
    remotePositionsMigration.includes("order by random()"),
  "Remote Position candidate groups exclude every card already offered or selected that night",
);
assert(
  remotePositionsMigration.includes("position cards not mutually enabled") &&
    remotePositionsMigration.includes("? 'private_rewards'"),
  "Remote Position Night is gated by the mutual private-rewards preference",
);
assert(
  remotePositionsMigration.includes("remote_position_history") &&
    remotePositionsMigration.includes("duration_ms") &&
    remotePositionsMigration.includes("favorite") &&
    remotePositionsMigration.includes("repeat"),
  "Remote Position execution persists duration and feedback history",
);
assert(
  remotePositions.includes("activePositionIds()") &&
    remotePositions.includes("supabase.rpc(fn, args)") &&
    remotePositions.includes("elapsedRemotePositionMs"),
  "Remote Position adapter uses the generated manifest and shared RPC/timer state",
);
assert(
  remotePositionsUi.includes("<PositionHandGrid") &&
    remotePositionsUi.includes("<PositionRevealCard") &&
    remotePositionsUi.indexOf("<PositionHandGrid") <
      remotePositionsUi.indexOf("<PositionRevealCard"),
  "Remote Position UI keeps selection face-down before revealing the execution card",
);
assert(
  remotePositionsUi.includes("عجبتنا جدًا") &&
    remotePositionsUi.includes("مش بتاعتنا") &&
    remotePositionsUi.includes("نكررها"),
  "Remote Position feedback preserves the approved natural Arabic labels",
);
assert(
  remoteRoute.includes("<RemotePositionsPanel"),
  "Remote Position Night is available from the Remote lobby",
);

if (process.exitCode) {
  console.error("Critical QA failed.");
  process.exit(process.exitCode);
}

console.log("Critical QA passed.");
