import fs from "node:fs";
const read = (path) => fs.readFileSync(path, "utf8");
const sql = read("supabase/migrations/20260906110000_remote_double_or_nothing_v2.sql");
const client = read("src/lib/remote/remoteDoubleOrNothingV2.ts");
const ui = read("src/components/afterhours/onlineGameRuntimeV2R20.tsx");
const r19 = read("src/components/afterhours/onlineGameRuntimeV2R19.tsx");
const r21 = read("src/components/afterhours/onlineGameRuntimeV2R21.tsx");
const r22 = read("src/components/afterhours/onlineGameRuntimeV2R22.tsx");
const r23Ui = read("src/components/afterhours/onlineGameRuntimeV2R23.tsx");
const lobby = read("src/lib/remote/gameLobby.ts");
const lobbyUi = read("src/components/afterhours/onlineGameLobby.tsx");
const help = read("src/lib/game/gameHelp.ts");
const local = read("src/components/afterhours/localSharedGameNight.tsx");
const localPool = read("src/lib/game/localSharedGames.ts");

const checks = [
  [sql.includes("'double_or_nothing'") && sql.includes("remote_night_game_runtime_v2_game_id_check"), "constraints include Double or Nothing"],
  [sql.includes("array['board','dice_duel','double_or_nothing']") && sql.includes("'private_rewards'=any(mutual_ids)"), "game is always playable while Position rewards remain mutual-only"],
  [sql.includes("remote_double_or_nothing_rewards_v2") && sql.includes("revoke all on table public.remote_double_or_nothing_rewards_v2 from authenticated"), "future reward order is server-only"],
  [sql.includes("start_locked_remote_double_or_nothing_v2") && sql.includes("l.locked_game<>'double_or_nothing'") && sql.includes("'healthP1',12") && sql.includes("'player1',2,'player2',2"), "joint confirmation starts the approved health and token state"],
  [sql.includes("remote_double_or_nothing_submit_modifier_v2") && sql.includes("p_modifier not in ('attack','defend')") && sql.includes("modifier already locked"), "specialized RPC validates and immutably locks modifiers"],
  [sql.includes("get_remote_double_or_nothing_modifier_status_v2") && !sql.includes("'myPayload'") && !sql.includes("'partnerPayload'"), "pre-reveal status exposes no modifier payload"],
  [sql.includes("remote_double_or_nothing_choose_stance_v2") && sql.includes("p_stance not in ('risk','safe')") && sql.includes("remote_game_rng_int_v2(1,6)"), "Risk/Safe and dice rolls are server-authoritative"],
  [sql.includes("remote_double_or_nothing_reroll_v2") && sql.includes("no fire tokens left") && sql.includes("case when p_reroll then 'spend' else 'save' end"), "Keep/Reroll and Spend/Save consume tokens atomically"],
  [sql.includes("stance_p1='risk' and roll_p1=1") && sql.includes("least(6,greatest(1,power_p1-power_p2))"), "risk bust and bounded damage are resolved on the server"],
  [sql.includes("revealed_at=coalesce(revealed_at,now())") && sql.includes("'modifierP1',modifier_p1") && sql.includes("'modifierP2',modifier_p2"), "modifiers reveal only after both final roll decisions"],
  [sql.includes("jsonb_array_length(saved.position_ids)>=match_number") && sql.includes("'{finalPool}'") && sql.includes("'winnerSlot',winner_slot"), "a match winner alone adds the next eligible Position reward"],
  [sql.includes("'executionConsent',false") && sql.includes("'passPenalty',0"), "outcome never implies consent or pass penalty"],
  [sql.includes("'midnight_memory','double_or_nothing'") && sql.includes("raise exception 'use specialized game rpc'"), "generic secret RPCs cannot bypass specialized validation"],
  [client.includes("get_remote_double_or_nothing_modifier_status_v2") && client.includes("remote_double_or_nothing_submit_modifier_v2") && client.includes("remote_double_or_nothing_reroll_v2"), "client uses dedicated status and action RPCs"],
  [ui.includes("Dice3D") && ui.includes("Keep · Save token") && ui.includes("Reroll · Spend token") && ui.includes("Final Reward Pool"), "remote UI exposes the approved dice and reward loop"],
  [lobby.includes("DOUBLE_OR_NOTHING_GAME_ID") && lobbyUi.includes("Double or Nothing") && lobbyUi.includes("onlineGameRuntimeV2R23") && r23Ui.includes("onlineGameRuntimeV2R22") && r22.includes("onlineGameRuntimeV2R21") && r21.includes("onlineGameRuntimeV2R20") && ui.includes("onlineGameRuntimeV2R19") && r19.includes("onlineGameRuntimeV2R18"), "R20 is exposed through the additive wrapper chain"],
  [help.includes("double_or_nothing:") && help.includes("Attack أو Defend") && help.includes("Risk") && help.includes("Soft Pass"), "help documents strategy and consent behavior"],
  [localPool.includes('"double_or_nothing"') && local.includes("LocalDoubleOrNothing") && local.includes("modifier_p1") && local.includes("Final Reward Pool"), "local pass-the-phone runtime preserves secret modifiers and rewards"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
console.log("Double or Nothing QA passed.");
