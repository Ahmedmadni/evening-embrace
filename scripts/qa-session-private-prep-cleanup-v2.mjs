import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const sql = read("supabase/migrations/20260907210000_remote_session_private_prep_cleanup.sql");

const privatePrepTables = [
  "remote_night_preference_submissions_v2",
  "remote_night_readiness_v2",
  "remote_night_command_snapshots",
  "remote_night_command_prep",
];

const gameplayTables = [
  "remote_night_game_secret_choices_v2",
  "remote_intimacy_sync_pools_v2",
  "remote_secret_auction_pools_v2",
  "remote_the_deal_hands_v2",
  "remote_chain_reaction_pool_v2",
  "remote_midnight_memory_board_v2",
  "remote_double_or_nothing_rewards_v2",
  "remote_vault_secrets_v2",
  "remote_midnight_heist_secrets_v2",
];

const checks = [
  [sql.includes("create or replace function public.cancel_remote_night_session_v2"), "cancel RPC is hardened in place"],
  [sql.includes("auth.uid() in (player1_id,player2_id)") && sql.includes("for update"), "only a participant may cancel a locked session"],
  [privatePrepTables.every((table) => sql.includes(`delete from public.${table} where session_id=s.id`)), "future cancellation purges every private preparation table"],
  [privatePrepTables.every((table) => sql.includes(`delete from public.${table}`)) && sql.includes("s.status='cancelled'"), "historical cancelled nights are backfilled"],
  [gameplayTables.every((table) => sql.includes(`delete from public.${table} where session_id=s.id`)), "existing gameplay-secret purge remains complete"],
  [sql.includes("state=jsonb_build_object") && !sql.includes("state=jsonb_set"), "cancelled session state is replaced instead of retaining private keys"],
  [sql.includes("'executionConsent',false") && sql.includes("'passPenalty',0") && sql.includes("'individualChoicesExposed',false"), "minimal session tombstone remains consent-safe"],
  [!sql.includes("delete from public.user_command_cards"), "account-owned saved command library is preserved"],
  [sql.includes("revoke execute on function public.cancel_remote_night_session_v2(uuid) from public") && sql.includes("to authenticated"), "RPC execution stays authenticated-only"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
console.log("Session private preparation cleanup QA passed.");
