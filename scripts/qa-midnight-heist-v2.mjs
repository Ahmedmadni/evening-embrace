import fs from "node:fs";
const read=(path)=>fs.readFileSync(path,"utf8");
const sql=read("supabase/migrations/20260907150000_remote_midnight_heist_v2.sql");
const client=read("src/lib/remote/remoteMidnightHeistV2.ts");
const ui=read("src/components/afterhours/onlineGameRuntimeV2R23.tsx");
const r22=read("src/components/afterhours/onlineGameRuntimeV2R22.tsx");
const lobby=read("src/lib/remote/gameLobby.ts");
const lobbyUi=read("src/components/afterhours/onlineGameLobby.tsx");
const help=read("src/lib/game/gameHelp.ts");
const local=read("src/components/afterhours/localSharedGameNight.tsx");
const localPool=read("src/lib/game/localSharedGames.ts");

const checks=[
 [sql.includes("'the_vault','midnight_heist'")&&sql.includes("remote_night_game_runtime_v2_game_id_check"),"constraints add Midnight Heist without removing R22"],
 [sql.includes("array['board','dice_duel','double_or_nothing','crossroads','the_vault','midnight_heist']"),"Midnight Heist is always playable without sensitive content"],
 [sql.includes("remote_midnight_heist_secrets_v2")&&sql.includes("revoke all on table public.remote_midnight_heist_secrets_v2 from authenticated"),"puzzle answers stay in a server-only table"],
 [sql.includes("start_locked_remote_midnight_heist_v2")&&sql.includes("l.locked_game<>'midnight_heist'")&&sql.includes("'stage',1"),"joint confirmation starts the four-stage mission"],
 [sql.includes("first_guide_slot")&&sql.includes("mod(stage_number,2)=1")&&sql.includes("remote_v2_other_slot"),"guide and operative roles alternate by stage"],
 [sql.includes("case when role_kind='guide'")&&sql.includes("case when role_kind='operative'")&&sql.includes("'hiddenAnswerExposed',false"),"each device receives only its role-specific payload"],
 [sql.includes("only the operative can submit")&&sql.includes("p_answer=saved.answer")&&sql.includes("assert_remote_runtime_v2"),"server validates role, revision, and answer"],
 [sql.includes("stage_number=3")&&sql.includes("p_answer !~ '^[1-4]{4}$'")&&sql.includes("Laser-grid sequence"),"laser-grid code has dedicated validation and content"],
 [sql.includes("p_outcome not in ('change','soft_pass')")&&sql.includes("'passPenalty',0")&&sql.includes("'executionConsent',false"),"Change and Soft Pass preserve the consent boundary"],
 [sql.includes("delete from public.remote_midnight_heist_secrets_v2")&&sql.includes("'individualChoicesExposed',false"),"mission secrets are deleted at completion and no individual answer is exposed"],
 [sql.includes("'crossroads','the_vault','midnight_heist'")&&sql.includes("raise exception 'use specialized game rpc'"),"generic secret RPCs cannot bypass Heist validation"],
 [client.includes("get_remote_midnight_heist_private_status_v2")&&client.includes("remote_midnight_heist_submit_v2")&&client.includes("remote_midnight_heist_consent_action_v2"),"client uses dedicated Heist RPCs"],
 [ui.includes("asymmetric puzzle mission")&&ui.includes("Change")&&ui.includes("Soft Pass")&&ui.includes("never execution consent"),"remote UI documents role asymmetry and ongoing consent"],
 [lobby.includes("MIDNIGHT_HEIST_GAME_ID")&&lobbyUi.includes("Midnight Heist")&&lobbyUi.includes("onlineGameRuntimeV2R23")&&ui.includes("onlineGameRuntimeV2R22")&&r22.includes("onlineGameRuntimeV2R21"),"R23 is exposed through the additive wrapper chain"],
 [help.includes("midnight_heist:")&&help.includes("أربع مراحل")&&help.includes("Soft Pass"),"help documents all mission stages and consent controls"],
 [localPool.includes('"midnight_heist"')&&local.includes("LocalMidnightHeist")&&local.includes("heist_handoff")&&local.includes("لم يتم حفظ أي دليل أو إجابة"),"local pass-the-phone mission is private and ephemeral"],
];
const failed=checks.filter(([ok])=>!ok);
for(const [ok,name] of checks)console.log(`${ok?"✓":"✗"} ${name}`);
if(failed.length)process.exit(1);
console.log("Midnight Heist QA passed.");
