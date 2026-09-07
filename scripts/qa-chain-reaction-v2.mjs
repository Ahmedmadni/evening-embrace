import fs from "node:fs";
const read=(path)=>fs.readFileSync(path,"utf8");
const sql=read("supabase/migrations/20260906070000_remote_chain_reaction_v2.sql");
const client=read("src/lib/remote/remoteChainReactionV2.ts");
const r19=read("src/components/afterhours/onlineGameRuntimeV2R19.tsx");
const r20Ui = read("src/components/afterhours/onlineGameRuntimeV2R20.tsx");
const r21Ui = read("src/components/afterhours/onlineGameRuntimeV2R21.tsx");
const r22Ui = read("src/components/afterhours/onlineGameRuntimeV2R22.tsx");
const r23Ui = read("src/components/afterhours/onlineGameRuntimeV2R23.tsx");
const ui=read("src/components/afterhours/onlineGameRuntimeV2R18.tsx");
const r17=read("src/components/afterhours/onlineGameRuntimeV2R17.tsx");
const lobby=read("src/lib/remote/gameLobby.ts");
const lobbyUi=read("src/components/afterhours/onlineGameLobby.tsx");
const help=read("src/lib/game/gameHelp.ts");
const local=read("src/components/afterhours/localSharedGameNight.tsx");
const localPool=read("src/lib/game/localSharedGames.ts");

const checks=[
 [sql.includes("'chain_reaction'")&&sql.includes("remote_night_game_runtime_v2_game_id_check"),"constraints include Chain Reaction"],
 [sql.includes("result := array_append(result,'chain_reaction')")&&sql.includes("guess_partner")&&sql.includes("'position'=any(sequence_kinds)"),"lobby requires at least one mutually eligible module"],
 [sql.includes("remote_chain_reaction_pool_v2")&&sql.includes("revoke all on table public.remote_chain_reaction_pool_v2 from authenticated"),"future module pool is server-only"],
 [sql.includes("start_locked_remote_chain_reaction_v2")&&sql.includes("l.locked_game<>'chain_reaction'")&&sql.includes("l.player1_confirmed")&&sql.includes("l.player2_confirmed"),"start requires joint lobby confirmation"],
 [sql.includes("remote_question_intensity_v2")&&sql.includes("remote_secret_sequence_dare_allowed_v2")&&sql.includes("remote_level_allows_intensity_v2"),"server filters questions, dares and commands by shared level"],
 [sql.includes("'chainLength',0,'multiplier',1.0")&&sql.includes("'sharedRewardPool',0")&&sql.includes("'cashoutState',null"),"runtime initializes the approved chain state fields"],
 [sql.includes("p_decision not in ('accept','change','soft_pass')")&&sql.includes("success:=p1='accept' and p2='accept'"),"a module succeeds only after two private Accept decisions"],
 [sql.includes("'options',options")&&sql.includes("p_position_id")&&sql.includes("p1_position=p2_position"),"Position modules show three cards and add only a private matching choice"],
 [sql.includes("'penalty',0")&&sql.includes("'replaced'")&&sql.includes("'dice_retry'"),"Change, Soft Pass and failed dice replace without penalty"],
 [sql.includes("new_multiplier:=1+(chain_length*0.25)")&&sql.includes("floor(20*new_multiplier)"),"each completed link adds 0.25 to the shared multiplier"],
 [sql.includes("p_choice not in ('continue','cash_out','break_chain')")&&sql.includes("p1_choice='break_chain' and p2_choice='break_chain'"),"breaking the chain requires an explicit joint choice"],
 [sql.includes("p1_choice<>'continue' or p2_choice<>'continue'")&&sql.includes("case when break_chain then 0 else reward end"),"a safer mismatch cashes out and preserves the reward"],
 [sql.includes("'type','cooperative'")&&sql.includes("'executionConsent',false"),"outcome is cooperative and never execution consent"],
 [sql.includes("'chain_reaction') then raise exception 'use specialized game rpc'"),"generic secret RPCs cannot bypass chain validators"],
 [client.includes("get_remote_chain_reaction_assets_v2")&&client.includes("remote_chain_reaction_module_vote_v2")&&client.includes("remote_chain_reaction_cashout_vote_v2"),"client uses dedicated privacy-aware RPCs"],
 [ui.includes("اختيارك اتقفل في السر")&&ui.includes("Soft Pass")&&ui.includes("نستنتج سبب القرار"),"remote UI communicates private decisions and ongoing consent"],
 [ui.includes("module.options ?? []")&&ui.includes("لا تدخل السلسلة إلا البطاقة المتطابقة"),"remote UI implements the three-card Position contract"],
 [lobby.includes("CHAIN_REACTION_GAME_ID")&&lobbyUi.includes("سلسلة التفاعل")&&lobbyUi.includes("onlineGameRuntimeV2R23") && r23Ui.includes("onlineGameRuntimeV2R22") && r22Ui.includes("onlineGameRuntimeV2R21") && r21Ui.includes("onlineGameRuntimeV2R20") && r20Ui.includes("onlineGameRuntimeV2R19")&&r19.includes("onlineGameRuntimeV2R18")&&ui.includes("onlineGameRuntimeV2R17")&&r17.includes("onlineGameRuntimeV2R16"),"R18 is exposed through the additive wrapper chain"],
 [help.includes("chain_reaction:")&&help.includes("Cash Out")&&help.includes("لا يوجد فائز فردي"),"help documents the cooperative cashout rules"],
 [localPool.includes('"chain_reaction"')&&local.includes("LocalChainReaction")&&local.includes("handoff_cashout")&&local.includes("jointBreak")&&local.includes("positionSets"),"local pass-the-phone version preserves private joint decisions and Position matching"],
];
const failed=checks.filter(([ok])=>!ok);
for(const [ok,name] of checks)console.log(`${ok?"✓":"✗"} ${name}`);
if(failed.length)process.exit(1);
console.log("Chain Reaction QA passed.");
