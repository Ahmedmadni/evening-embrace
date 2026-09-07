import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const sql = read("supabase/migrations/20260905160000_remote_last_card_standing_v2.sql");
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
const r15Ui = read("src/components/afterhours/onlineGameRuntimeV2R15.tsx");
const r14Ui = read("src/components/afterhours/onlineGameRuntimeV2R14.tsx");
const r13Ui = read("src/components/afterhours/onlineGameRuntimeV2R13.tsx");
const r12Ui = read("src/components/afterhours/onlineGameRuntimeV2R12.tsx");
const runtimeUi = read("src/components/afterhours/onlineGameRuntimeV2R11.tsx");
const client = read("src/lib/remote/remoteLastCardV2.ts");

const checks = [
  [sql.includes("'last_card_standing'") && sql.includes("remote_night_game_runtime_v2_game_id_check"), "lobby/runtime constraints include Last Card Standing"],
  [sql.includes("result := array_append(result,'last_card_standing')") && sql.includes("'private_rewards'=any(mutual_ids)"), "Last Card Standing is gated by the mutual private-rewards preference"],
  [sql.includes("start_locked_remote_last_card_v2") && sql.includes("l.locked_game <> 'last_card_standing'") && sql.includes("l.player1_confirmed") && sql.includes("l.player2_confirmed"), "start requires the jointly locked lobby selection"],
  [sql.includes("remote_game_resolve_card_pool_v2") && sql.includes("jsonb_array_length(sampled) <> 8"), "server selects exactly eight distinct position candidates"],
  [sql.includes("remote_game_init_elimination_state_v2") && sql.includes("'roundCandidates',sampled"), "R11 reuses the R10 elimination primitive"],
  [sql.includes("remote_last_card_vote_v2") && sql.includes("p_position_id not in (a_id,b_id)") && sql.includes("remote_game_secret_choice_submit_v2"), "votes are candidate-validated and stored through the R10 private-choice primitive"],
  [sql.includes("both players must lock before reveal") && sql.includes("revealed_at=coalesce(revealed_at,now())"), "both private votes must be locked before simultaneous reveal"],
  [sql.includes("remote_game_rng_int_v2(1,6)") && sql.includes("resolution_method := 'server_die'"), "split votes use server-side dice rather than client randomness"],
  [sql.includes("jsonb_array_length(round_winners)=1") && sql.includes("'championPositionId',winner_id"), "8-to-4-to-2 tournament ends in one shared champion card"],
  [sql.includes("'type','shared'") && !sql.includes("must execute") && !sql.includes("skip_penalty"), "champion outcome is shared and never encodes forced execution or skip penalties"],
  [lobby.includes('"last_card_standing"') && lobbyUi.includes("الكارت الأخير") && lobbyUi.includes("onlineGameRuntimeV2R23") && r23Ui.includes("onlineGameRuntimeV2R22") && r22Ui.includes("onlineGameRuntimeV2R21") && r21Ui.includes("onlineGameRuntimeV2R20") && r20Ui.includes("onlineGameRuntimeV2R19") && r19Ui.includes("onlineGameRuntimeV2R18") && r18Ui.includes("onlineGameRuntimeV2R17") && r17Ui.includes("onlineGameRuntimeV2R16") && r16Ui.includes("onlineGameRuntimeV2R15") && r15Ui.includes("onlineGameRuntimeV2R14") && r14Ui.includes("onlineGameRuntimeV2R13") && r13Ui.includes("onlineGameRuntimeV2R12") && r12Ui.includes("onlineGameRuntimeV2R11"), "shared lobby keeps R11 through the R18 -> R17 -> R16 -> R15 -> R14 -> R13 -> R12 -> R11 wrapper chain"],
  [client.includes("POSITION_IMAGE_IDS") && client.includes("start_locked_remote_last_card_v2") && client.includes("remote_last_card_vote_v2") && client.includes("remote_last_card_resolve_v2"), "client uses the generated position manifest and dedicated R11 RPCs"],
  [runtimeUi.includes("اختيارك سري") && runtimeUi.includes("اكشفوا النتيجة معًا") && runtimeUi.includes("Accept / Change / Skip"), "UI communicates private voting, synchronized reveal and runtime consent"],
  [runtimeUi.includes("R9RuntimePanel"), "R11 preserves all previous game runtimes through the wrapper chain"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
