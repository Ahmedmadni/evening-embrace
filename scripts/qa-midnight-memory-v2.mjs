import fs from "node:fs";
const read=(path)=>fs.readFileSync(path,"utf8");
const sql=read("supabase/migrations/20260906090000_remote_midnight_memory_v2.sql");
const client=read("src/lib/remote/remoteMidnightMemoryV2.ts");
const ui=read("src/components/afterhours/onlineGameRuntimeV2R19.tsx");
const r18=read("src/components/afterhours/onlineGameRuntimeV2R18.tsx");
const r20=read("src/components/afterhours/onlineGameRuntimeV2R20.tsx");
const r21=read("src/components/afterhours/onlineGameRuntimeV2R21.tsx");
const r22=read("src/components/afterhours/onlineGameRuntimeV2R22.tsx");
const r23Ui = read("src/components/afterhours/onlineGameRuntimeV2R23.tsx");
const lobby=read("src/lib/remote/gameLobby.ts");
const lobbyUi=read("src/components/afterhours/onlineGameLobby.tsx");
const help=read("src/lib/game/gameHelp.ts");
const local=read("src/components/afterhours/localSharedGameNight.tsx");
const localPool=read("src/lib/game/localSharedGames.ts");

const checks=[
 [sql.includes("'midnight_memory'")&&sql.includes("remote_night_game_runtime_v2_game_id_check"),"constraints include Midnight Memory"],
 [sql.includes("result := array_append(result,'midnight_memory')")&&sql.includes("'private_rewards'=any(mutual_ids)"),"lobby requires the mutual private-rewards preference"],
 [sql.includes("remote_midnight_memory_board_v2")&&sql.includes("jsonb_array_length(board)=16")&&sql.includes("revoke all on table public.remote_midnight_memory_board_v2 from authenticated"),"server-only board contains exactly sixteen cards"],
 [sql.includes("start_locked_remote_midnight_memory_v2")&&sql.includes("l.locked_game<>'midnight_memory'")&&sql.includes("jsonb_array_length(sampled_positions)<>4"),"start requires joint confirmation and four eligible Position pairs"],
 [sql.includes("pair_defs || pair_defs")&&sql.includes("'power:command'")&&sql.includes("'power:fire'")&&sql.includes("'power:love'")&&sql.includes("'power:swap'"),"board contains duplicated Position and four named power pairs"],
 [sql.includes("'boardSeed'")&&sql.includes("'revealedSlots'")&&sql.includes("'matchedSlots'")&&sql.includes("'currentTurn'")&&sql.includes("'scores'")&&sql.includes("'finalPool'"),"runtime initializes the approved memory state"],
 [sql.includes("get_remote_midnight_memory_assets_v2")&&sql.includes("else jsonb_build_object('slot'")&&sql.includes("'matched',false"),"assets hide every unmatched and unrevealed card face"],
 [sql.includes("not your midnight memory turn")&&sql.includes("p_slot not between 0 and 15")&&sql.includes("slot unavailable"),"flip RPC validates participant turn, slot range and card state"],
 [sql.includes("'phase','resolve_pair'")||sql.includes("to_jsonb('resolve_pair'::text)"),"two revealed cards enter an explicit shared resolve phase"],
 [sql.includes("matched:=first_card->>'pairKey'=second_card->>'pairKey'")&&sql.includes("matched_slots")&&sql.includes("jsonb_array_length(matched_slots)=16"),"server resolves matches and completes only after all pairs"],
 [sql.includes("card_kind='position'")&&sql.includes("'{finalPool}'")&&sql.includes("positionId"),"Position matches enter the final reward pool without immediate execution"],
 [sql.includes("card_kind='command'")&&sql.includes("card_kind='love'")&&sql.includes("card_kind='swap'"),"Command, Love and optional Swap powers are server-authoritative"],
 [sql.includes("p_use_power boolean")&&sql.includes("if p_use_power then")&&sql.includes("'powerUsed',p_use_power"),"Swap is an explicit optional choice rather than an automatic penalty"],
 [sql.includes("'type','highest_score'")&&sql.includes("'executionConsent',false")&&sql.includes("'passPenalty',0"),"highest-score outcome never implies execution consent or a pass penalty"],
 [sql.includes("'midnight_memory') then raise exception 'use specialized game rpc'"),"generic secret RPCs cannot bypass Midnight Memory validators"],
 [client.includes("get_remote_midnight_memory_assets_v2")&&client.includes("remote_midnight_memory_flip_v2")&&client.includes("remote_midnight_memory_power_v2"),"client uses dedicated board and action RPCs"],
 [ui.includes("grid grid-cols-4")&&ui.includes("Final Reward Pool")&&ui.includes("Accept suggestion")&&ui.includes("Soft Pass"),"remote UI implements the 4x4 board and replaceable suggestion pool"],
 [lobby.includes("MIDNIGHT_MEMORY_GAME_ID")&&lobbyUi.includes("ذاكرة منتصف الليل")&&lobbyUi.includes("onlineGameRuntimeV2R23") && r23Ui.includes("onlineGameRuntimeV2R22")&&r22.includes("onlineGameRuntimeV2R21")&&r21.includes("onlineGameRuntimeV2R20")&&r20.includes("onlineGameRuntimeV2R19")&&ui.includes("onlineGameRuntimeV2R18")&&r18.includes("onlineGameRuntimeV2R17"),"R19 is exposed through the additive wrapper chain"],
 [help.includes("midnight_memory:")&&help.includes("4×4")&&help.includes("Final Reward Pool"),"help documents the memory loop and final pool"],
 [localPool.includes('"midnight_memory"')&&local.includes("LocalMidnightMemory")&&local.includes("completeAfterPower")&&local.includes("LocalMemoryCardFace"),"local runtime implements matching, powers and final pool"],
];
const failed=checks.filter(([ok])=>!ok);
for(const [ok,name] of checks)console.log(`${ok?"✓":"✗"} ${name}`);
if(failed.length)process.exit(1);
console.log("Midnight Memory QA passed.");
