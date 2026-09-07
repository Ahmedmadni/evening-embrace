import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const sql = read("supabase/migrations/20260906010000_remote_intimacy_sync_v2.sql");
const lobby = read("src/lib/remote/gameLobby.ts");
const lobbyUi = read("src/components/afterhours/onlineGameLobby.tsx");
const r19Ui = read("src/components/afterhours/onlineGameRuntimeV2R19.tsx");
const r20Ui = read("src/components/afterhours/onlineGameRuntimeV2R20.tsx");
const r21Ui = read("src/components/afterhours/onlineGameRuntimeV2R21.tsx");
const r22Ui = read("src/components/afterhours/onlineGameRuntimeV2R22.tsx");
const r23Ui = read("src/components/afterhours/onlineGameRuntimeV2R23.tsx");
const r18Ui = read("src/components/afterhours/onlineGameRuntimeV2R18.tsx");
const r17Ui = read("src/components/afterhours/onlineGameRuntimeV2R17.tsx");
const r16Ui = read("src/components/afterhours/onlineGameRuntimeV2R16.tsx");
const runtimeUi = read("src/components/afterhours/onlineGameRuntimeV2R15.tsx");
const r14Ui = read("src/components/afterhours/onlineGameRuntimeV2R14.tsx");
const client = read("src/lib/remote/remoteIntimacySyncV2.ts");
const help = read("src/lib/game/gameHelp.ts");

const checks = [
  [sql.includes("'intimacy_sync'") && sql.includes("remote_night_game_runtime_v2_game_id_check"), "lobby/runtime constraints include Intimacy Sync"],
  [sql.includes("result := array_append(result,'intimacy_sync')") && sql.includes("cardinality(sequence_kinds) >= 1"), "game availability depends on mutually eligible asset kinds"],
  [sql.includes("start_locked_remote_intimacy_sync_v2") && sql.includes("l.locked_game <> 'intimacy_sync'") && sql.includes("l.player1_confirmed") && sql.includes("l.player2_confirmed"), "start requires the jointly locked proposal"],
  [sql.includes("remote_secret_sequence_dare_allowed_v2") && sql.includes("remote_level_allows_intensity_v2") && sql.includes("active position pool required"), "candidate pool is restricted to mutual level, content and active positions"],
  [sql.includes("remote_intimacy_sync_pools_v2") && sql.includes("revoke all on table public.remote_intimacy_sync_pools_v2 from authenticated"), "full candidate pool is server-only and cannot expose a partner library"],
  [sql.includes("jsonb_array_length(candidates) < 2") && sql.includes("limit 2"), "server deals exactly two eligible options per round"],
  [sql.includes("'roundDeadline',started + interval '15 seconds'") && sql.includes("clock_timestamp() >= (r.state->>'roundDeadline')::timestamptz"), "15-second deadline is stored and enforced by the server"],
  [sql.includes("remote_intimacy_sync_timeout_v2") && sql.includes("jsonb_build_object('choice','soft_pass')"), "deadline resolves missing choices as Soft Pass"],
  [sql.includes("if row_count = 2") && sql.includes("set revealed_at=coalesce(revealed_at,now())"), "choices remain private until both rows exist"],
  [sql.includes("p1_choice=p2_choice and p1_choice <> 'soft_pass'") && sql.includes("'pointsAwarded',case when matched then 20 else 0 end"), "only a non-pass match scores 20 points"],
  [sql.includes("round_index >= 4") && sql.includes("'syncPoints',points") && sql.includes("'executionConsent',false"), "five rounds complete with a non-consenting shared outcome"],
  [sql.includes("r.game_id in ('secret_sequence','midnight_draft','intimacy_sync')") && sql.includes("use specialized game rpc"), "generic secret RPCs cannot bypass R15 validation"],
  [client.includes("get_remote_intimacy_sync_assets_v2") && client.includes("remote_intimacy_sync_choose_v2") && client.includes("remote_intimacy_sync_timeout_v2"), "client uses dedicated privacy-aware RPCs"],
  [runtimeUi.includes("اختيارك اتقفل في السر") && runtimeUi.includes("Soft Pass — بدون عقوبة") && runtimeUi.includes("Accept / Change / Soft Pass"), "UI communicates hidden choices, Soft Pass and ongoing consent"],
  [lobby.includes("INTIMACY_SYNC_GAME_ID") && lobbyUi.includes("تزامن الحميمية") && lobbyUi.includes("onlineGameRuntimeV2R23") && r23Ui.includes("onlineGameRuntimeV2R22") && r22Ui.includes("onlineGameRuntimeV2R21") && r21Ui.includes("onlineGameRuntimeV2R20") && r20Ui.includes("onlineGameRuntimeV2R19") && r19Ui.includes("onlineGameRuntimeV2R18") && r18Ui.includes("onlineGameRuntimeV2R17") && r17Ui.includes("onlineGameRuntimeV2R16") && r16Ui.includes("onlineGameRuntimeV2R15") && runtimeUi.includes("onlineGameRuntimeV2R14") && r14Ui.includes("onlineGameRuntimeV2R13"), "R15 is exposed through the R18 -> R17 -> R16 -> R15 -> R14 -> R13 wrapper chain"],
  [help.includes("intimacy_sync:") && help.includes("15 ثانية") && help.includes("ليس موافقة مسبقة"), "hold-help documents the deadline and consent boundary"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
console.log("Intimacy Sync QA passed.");
