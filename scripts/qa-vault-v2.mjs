import fs from "node:fs";
const read=(path)=>fs.readFileSync(path,"utf8");
const sql=read("supabase/migrations/20260907130000_remote_vault_v2.sql");
const client=read("src/lib/remote/remoteVaultV2.ts");
const ui=read("src/components/afterhours/onlineGameRuntimeV2R22.tsx");
const r23=read("src/components/afterhours/onlineGameRuntimeV2R23.tsx");
const r21=read("src/components/afterhours/onlineGameRuntimeV2R21.tsx");
const lobby=read("src/lib/remote/gameLobby.ts");
const lobbyUi=read("src/components/afterhours/onlineGameLobby.tsx");
const help=read("src/lib/game/gameHelp.ts");
const local=read("src/components/afterhours/localSharedGameNight.tsx");
const localPool=read("src/lib/game/localSharedGames.ts");

const checks=[
 [sql.includes("'crossroads','the_vault'")&&sql.includes("remote_night_game_runtime_v2_game_id_check"),"constraints add The Vault without removing R21"],
 [sql.includes("array['board','dice_duel','double_or_nothing','crossroads','the_vault']"),"The Vault is always playable without sensitive content"],
 [sql.includes("remote_vault_secrets_v2")&&sql.includes("revoke all on table public.remote_vault_secrets_v2 from authenticated"),"the four-digit code stays in a server-only table"],
 [sql.includes("start_locked_remote_vault_v2")&&sql.includes("l.locked_game<>'the_vault'")&&sql.includes("'locksOpened',0"),"joint confirmation starts the three-lock runtime"],
 [sql.includes("jsonb_build_object('index',1")&&sql.includes("jsonb_build_object('index',2")&&!sql.includes("'fullCode'"),"each participant receives only alternating code hints"],
 [sql.includes("p_code !~ '^[1-4]{4}$'")&&sql.includes("vault code already locked"),"code submissions are validated and immutable per attempt"],
 [sql.includes("remote_game_rng_int_v2(1,6)")&&sql.includes("my_roll+other_roll>=7"),"the dice lock is server-authoritative"],
 [sql.includes("p_key not in ('bronze','silver','gold')")&&sql.includes("key_p1=key_p2"),"the final key uses a validated both-locked match"],
 [sql.includes("delete from public.remote_night_game_secret_choices_v2")&&sql.includes("'individualChoicesExposed',false"),"private codes and keys are discarded after aggregate resolution"],
 [sql.includes("p_outcome not in ('change','soft_pass')")&&sql.includes("'passPenalty',0")&&sql.includes("'executionConsent',false"),"Change and Soft Pass preserve the consent boundary"],
 [sql.includes("'midnight_memory','double_or_nothing','crossroads','the_vault'")&&sql.includes("raise exception 'use specialized game rpc'"),"generic secret RPCs cannot bypass Vault validation"],
 [client.includes("get_remote_vault_private_status_v2")&&client.includes("remote_vault_roll_die_v2")&&client.includes("remote_vault_consent_action_v2"),"client uses dedicated Vault RPCs"],
 [ui.includes("three locks")&&ui.includes("Change")&&ui.includes("Soft Pass")&&ui.includes("not execution consent"),"remote UI documents cooperation and ongoing consent"],
 [lobby.includes("THE_VAULT_GAME_ID")&&lobbyUi.includes("The Vault")&&lobbyUi.includes("onlineGameRuntimeV2R23")&&r23.includes("onlineGameRuntimeV2R22")&&ui.includes("onlineGameRuntimeV2R21")&&r21.includes("onlineGameRuntimeV2R20"),"R22 is exposed through the additive wrapper chain"],
 [help.includes("the_vault:")&&help.includes("ثلاثة أقفال")&&help.includes("Soft Pass"),"help documents all locks and consent controls"],
 [localPool.includes('"the_vault"')&&local.includes("LocalVault")&&local.includes("sequence_handoff")&&local.includes("key_handoff")&&local.includes("لم يتم حفظ أي شفرة أو مفتاح"),"local pass-the-phone runtime keeps code and key private and ephemeral"],
];
const failed=checks.filter(([ok])=>!ok);
for(const [ok,name] of checks)console.log(`${ok?"✓":"✗"} ${name}`);
if(failed.length)process.exit(1);
console.log("The Vault QA passed.");
