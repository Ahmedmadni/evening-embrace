import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const migration = read("supabase/migrations/20260903150000_remote_game_lobby_v2.sql");
const client = read("src/lib/remote/gameLobby.ts");
const ui = read("src/components/afterhours/onlineGameLobby.tsx");
const friends = read("src/routes/friends.tsx");

const checks = [
  [migration.includes("create table if not exists public.remote_night_game_lobby_v2"), "dedicated Remote V2 lobby state"],
  [migration.includes("proposal_version bigint not null default 0"), "proposal version protects stale confirmations"],
  [migration.includes("player1_confirmed boolean not null default false") && migration.includes("player2_confirmed boolean not null default false"), "both players confirm independently"],
  [migration.includes("proposal_version=public.remote_night_game_lobby_v2.proposal_version+1"), "changing a proposal advances version"],
  [migration.includes("player1_confirmed=(my_slot='player1')") && migration.includes("player2_confirmed=(my_slot='player2')"), "new proposal clears old partner confirmation"],
  [migration.includes("game not allowed by mutual preferences"), "server rejects games outside mutual boundaries"],
  [migration.includes("remote_game_lobby_allowed_ids_v2"), "server computes consent-aware allowed games"],
  [migration.includes("'truth'") && migration.includes("'deep_questions'=any(mutual_ids)"), "Truth is distinct and preference-gated"],
  [migration.includes("locked_game=proposed_game"), "both confirmations lock one proposal"],
  [migration.includes("'game_selected'"), "confirmed proposal converges session phase"],
  [migration.includes("command_ready_count <> 2 or night_ready_count <> 2"), "lobby cannot bypass command/pre-night readiness"],
  [migration.includes("revoke all on table public.remote_night_game_lobby_v2 from authenticated"), "lobby writes and reads stay RPC-mediated"],
  [client.includes("useRemoteGameLobby"), "shared lobby client hook"],
  [client.includes("p_proposal_version: status.proposalVersion"), "client confirms exact proposal version"],
  [ui.includes("اختاروا اللعبة معًا"), "Arabic shared-lobby UI"],
  [ui.includes("غير متاحة حسب اختياراتكم المشتركة الليلة"), "UI explains preference gating"],
  [friends.includes("gameLobbyOpen") && friends.includes("OnlineGameLobbyPanel"), "online flow switches into shared lobby"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
