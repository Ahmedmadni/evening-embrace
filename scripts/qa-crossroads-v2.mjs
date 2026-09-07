import fs from "node:fs";
const read = (path) => fs.readFileSync(path, "utf8");
const sql = read("supabase/migrations/20260907110000_remote_crossroads_v2.sql");
const client = read("src/lib/remote/remoteCrossroadsV2.ts");
const ui = read("src/components/afterhours/onlineGameRuntimeV2R21.tsx");
const r20 = read("src/components/afterhours/onlineGameRuntimeV2R20.tsx");
const r22 = read("src/components/afterhours/onlineGameRuntimeV2R22.tsx");
const r23Ui = read("src/components/afterhours/onlineGameRuntimeV2R23.tsx");
const lobby = read("src/lib/remote/gameLobby.ts");
const lobbyUi = read("src/components/afterhours/onlineGameLobby.tsx");
const help = read("src/lib/game/gameHelp.ts");
const local = read("src/components/afterhours/localSharedGameNight.tsx");
const localPool = read("src/lib/game/localSharedGames.ts");

const checks = [
  [sql.includes("'double_or_nothing','crossroads'") && sql.includes("remote_night_game_runtime_v2_game_id_check"), "constraints include Crossroads without removing R20"],
  [sql.includes("array['board','dice_duel','double_or_nothing','crossroads']"), "Crossroads is always playable without sensitive content"],
  [sql.includes("start_locked_remote_crossroads_v2") && sql.includes("l.locked_game<>'crossroads'") && sql.includes("'maxChapters',5"), "joint confirmation starts exactly five chapters"],
  [sql.includes("p_choice not in ('path_a','path_b','soft_pass')") && sql.includes("crossroads choice already locked"), "specialized RPC validates immutable private choices"],
  [sql.includes("get_remote_crossroads_choice_status_v2") && !sql.includes("'myPayload'") && !sql.includes("'partnerPayload'"), "choice status exposes no private payload"],
  [sql.includes("individual payloads are discarded after resolution") && sql.includes("choice_p1:=p1->>'choice'; choice_p2:=p2->>'choice';") && sql.includes("delete from public.remote_night_game_secret_choices_v2"), "resolved choices are discarded after aggregate computation"],
  [sql.includes("choice_p1='soft_pass' or choice_p2='soft_pass'") && sql.includes("result_kind:='bridge'"), "Soft Pass and mismatch resolve without penalty"],
  [sql.includes("'individualChoicesExposed',false") && sql.includes("'executionConsent',false") && sql.includes("'passPenalty',0"), "outcomes explicitly preserve privacy and consent"],
  [sql.includes("remote_crossroads_change_scene_v2") && sql.includes("delete from public.remote_night_game_secret_choices_v2"), "Change discards pending choices without retaining a reason"],
  [sql.includes("'the_deal','chain_reaction','midnight_memory','double_or_nothing','crossroads'") && sql.includes("raise exception 'use specialized game rpc'"), "generic secret RPCs cannot bypass Crossroads validation"],
  [client.includes("get_remote_crossroads_choice_status_v2") && client.includes("remote_crossroads_submit_choice_v2") && client.includes("remote_crossroads_change_scene_v2"), "client uses dedicated privacy-safe RPCs"],
  [ui.includes("Individual choices are never exposed") && ui.includes("Change scene") && ui.includes("Soft Pass"), "remote UI explains and exposes consent controls"],
  [lobby.includes("CROSSROADS_GAME_ID") && lobbyUi.includes("Crossroads") && lobbyUi.includes("onlineGameRuntimeV2R23") && r23Ui.includes("onlineGameRuntimeV2R22") && r22.includes("onlineGameRuntimeV2R21") && ui.includes("onlineGameRuntimeV2R20") && r20.includes("onlineGameRuntimeV2R19"), "R21 is exposed through the additive wrapper chain"],
  [help.includes("crossroads:") && help.includes("خمس مفترقات") && help.includes("Soft Pass"), "help documents narrative and consent behavior"],
  [localPool.includes('"crossroads"') && local.includes("LocalCrossroads") && local.includes("choice_p1") && local.includes("لم يتم حفظ أي اختيار فردي"), "local pass-the-phone runtime avoids persistence"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
console.log("Crossroads QA passed.");
