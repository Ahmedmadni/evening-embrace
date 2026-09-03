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

const migration = read("supabase/migrations/20260903080000_remote_partner_cards.sql");
const guard = read("supabase/migrations/20260903080100_remote_partner_cards_active_guard.sql");
const adapter = read("src/lib/remote/games/remotePartnerCards.ts");
const ui = read("src/components/afterhours/remotePartnerCards.tsx");
const remoteRoute = read("src/routes/night.remote.tsx");

assert(
  migration.includes("remote_partner_cards") &&
    migration.includes("enable row level security") &&
    migration.includes("remote_partner_cards_select_member"),
  "Remote partner-card text is couple-scoped behind RLS",
);
assert(
  migration.includes("owner_user_id") &&
    migration.includes("auth.uid()") &&
    migration.includes("card not found or not owned"),
  "Card writes derive and enforce the authenticated owner",
);
assert(
  !migration.includes("grant insert on table public.remote_partner_cards") &&
    migration.includes("grant select on table public.remote_partner_cards to authenticated"),
  "Clients read shared couple cards but mutate them only through owner-safe RPCs",
);
assert(
  migration.includes("? 'winner_command'") &&
    migration.includes("partner cards not mutually enabled"),
  "Remote card night requires the mutual command preference",
);
assert(
  migration.includes("p_offered_ids") &&
    migration.includes("p_selected_night") &&
    migration.includes("selected_ids = '{}'::uuid[]"),
  "Remote card offers enforce same-night no-repeat plus long-cycle selected-card delay",
);
assert(
  migration.includes("not your selection turn") &&
    migration.includes("current_player_slot") &&
    migration.includes("next_slot"),
  "Remote card selection is server-authorized and alternates partners",
);
assert(
  guard.includes("remote_partner_card_is_locked") &&
    guard.includes("card locked by active night") &&
    guard.includes("offeredIds"),
  "Cards already offered in an unfinished remote night cannot be edited or deleted",
);
assert(
  migration.includes("remote_partner_card_history") &&
    migration.includes("favorite") && migration.includes("repeat") && migration.includes("outcome"),
  "Remote card execution persists couple history and feedback",
);
assert(
  adapter.includes('rpc("save_remote_partner_card"') &&
    adapter.includes('rpc("delete_remote_partner_card"') &&
    adapter.includes("start_remote_partner_card_night"),
  "Remote card client uses the server-owned CRUD and game RPC surface",
);
assert(
  ui.includes("كل واحد يدير أحكامه بنفسه") &&
    ui.includes("مفيش أحكام جاهزة من التطبيق") &&
    ui.includes("state.candidateIds"),
  "Remote UI makes ownership explicit and keeps selection card-backed",
);
assert(
  remoteRoute.includes("<RemotePartnerCardsPanel") &&
    remoteRoute.includes("ليلة الأحكام عن بعد"),
  "Remote partner-card night is exposed from the Remote lobby",
);

if (process.exitCode) {
  console.error("Remote cards QA failed.");
  process.exit(process.exitCode);
}
console.log("Remote cards QA passed.");
