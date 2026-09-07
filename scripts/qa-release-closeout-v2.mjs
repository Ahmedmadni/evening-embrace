import fs from "node:fs";

const read=(path)=>fs.readFileSync(path,"utf8");
const sql=read("supabase/migrations/20260907170000_remote_game_end_privacy_cleanup.sql");
const runtimeClient=read("src/lib/remote/gameRuntimeV2.ts");
const heistClient=read("src/lib/remote/remoteMidnightHeistV2.ts");
const vaultClient=read("src/lib/remote/remoteVaultV2.ts");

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
  [sql.includes("create or replace function public.end_remote_game_v2"),"shared end RPC is hardened in place"],
  [sql.includes("auth.uid() in (player1_id,player2_id)")&&sql.includes("stale session revision"),"end remains participant-scoped and revision guarded"],
  [privateTables.every((table)=>sql.includes(`delete from public.${table} where session_id=s.id`)),"future exits purge every private gameplay table"],
  [privateTables.every((table)=>sql.includes(`delete from public.${table}`)&&sql.includes("s.current_game is null")),"migration removes historical orphaned private rows"],
  [sql.includes("'phase','ended'")&&sql.includes("state=jsonb_build_object"),"ended runtime is reduced to a non-resumable tombstone"],
  [sql.includes("update public.remote_night_game_runtime_v2 r")&&sql.includes("coalesce(r.state->>'phase','')<>'ended'"),"historical ended runtimes are minimized once"],
  [sql.includes("'executionConsent',false")&&sql.includes("'passPenalty',0")&&sql.includes("'individualChoicesExposed',false"),"tombstone preserves consent invariants"],
  [sql.includes("player1_confirmed=false")&&sql.includes("player2_confirmed=false")&&sql.includes("locked_game=null"),"exit still clears stale lobby confirmation"],
  [sql.includes("current_game=null")&&sql.includes("phase='game_lobby'"),"exit still returns both players to the shared lobby"],
  [runtimeClient.includes("end_remote_game_v2")&&heistClient.includes("end_remote_game_v2")&&vaultClient.includes("end_remote_game_v2"),"existing clients automatically use the hardened shared end path"],
];

const failed=checks.filter(([ok])=>!ok);
for(const [ok,name] of checks)console.log(`${ok?"✓":"✗"} ${name}`);
if(failed.length)process.exit(1);
console.log("Release closeout privacy QA passed.");
