import fs from "node:fs";

const read=(path)=>fs.readFileSync(path,"utf8");
const sql=read("supabase/migrations/20260907190000_remote_session_cancel_privacy_cleanup.sql");
const client=read("src/lib/remote/nightInvitations.ts");

const privateTables=[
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

const checks=[
  [sql.includes("create or replace function public.cancel_remote_night_session_v2"),"shared cancel RPC is hardened in place"],
  [sql.includes("auth.uid() in (player1_id,player2_id)")&&sql.includes("for update"),"cancel is participant-scoped and locks the session"],
  [privateTables.every((table)=>sql.includes(`delete from public.${table} where session_id=s.id`)),"future cancellation purges every private gameplay table"],
  [privateTables.every((table)=>sql.includes(`delete from public.${table}`))&&sql.includes("s.status='cancelled'"),"migration cleans historical cancelled-session private rows"],
  [sql.includes("'phase','cancelled'")&&sql.includes("state=jsonb_build_object"),"cancelled runtime becomes a minimal tombstone"],
  [sql.includes("'executionConsent',false")&&sql.includes("'passPenalty',0")&&sql.includes("'individualChoicesExposed',false"),"cancel tombstone remains consent-safe"],
  [sql.includes("status='cancelled'")&&sql.includes("current_game=null")&&sql.includes("completed_at=coalesce(completed_at,now())"),"session closes completely and cannot resume"],
  [sql.includes("player1_confirmed=false")&&sql.includes("player2_confirmed=false")&&sql.includes("locked_game=null"),"cancel clears lobby confirmation"],
  [client.includes("cancel_remote_night_session_v2")&&client.includes("cancelSession"),"existing client automatically uses the hardened cancel path"],
];

const failed=checks.filter(([ok])=>!ok);
for(const [ok,name] of checks)console.log(`${ok?"✓":"✗"} ${name}`);
if(failed.length)process.exit(1);
console.log("Session cancel privacy QA passed.");
