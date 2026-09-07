import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const sql = read("supabase/migrations/20260905170000_remote_dice_duel_v2.sql");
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
const runtimeUi = read("src/components/afterhours/onlineGameRuntimeV2R12.tsx");
const client = read("src/lib/remote/remoteDiceDuelV2.ts");

const checks = [
  [sql.includes("'dice_duel'") && sql.includes("remote_night_game_runtime_v2_game_id_check"), "lobby/runtime constraints include Dice Duel"],
  [sql.includes("result text[] := array['board','dice_duel']::text[]"), "Dice Duel is available without requiring intimate-content preferences"],
  [sql.includes("start_locked_remote_dice_duel_v2") && sql.includes("l.locked_game <> 'dice_duel'") && sql.includes("l.player1_confirmed") && sql.includes("l.player2_confirmed"), "start requires the jointly locked Dice Duel proposal"],
  [sql.includes("remote_game_init_risk_state_v2()") && sql.includes("'targetScore',p_target_score"), "R12 reuses the R10 risk primitive"],
  [sql.includes("remote_game_rng_int_v2(1,6)") && sql.includes("hazard_threshold := least(3,1+(risk_level/3))"), "dice and escalating hazard are server-authoritative"],
  [sql.includes("event_name := 'bust'") && sql.includes("'shield_saved'") && sql.includes("'shield_gained'") && sql.includes("event_name := 'attack'"), "bust, shield and attack events are resolved on the server"],
  [sql.includes("stolen := least(2,opponent_score)") && sql.includes("points_added := 8"), "special faces have bounded server-side effects"],
  [sql.includes("remote_dice_duel_bank_v2") && sql.includes("banked >= target_score"), "banking is authoritative and settles the target score"],
  [sql.includes("remote_game_complete_with_outcome_v2") && sql.includes("'type','competitive'") && sql.includes("'winnerSlot',my_slot"), "winner uses the shared R10 outcome contract"],
  [!sql.includes("skip_penalty") && !sql.includes("must execute"), "Dice Duel never creates consent or skip penalties"],
  [lobby.includes("DICE_DUEL_GAME_ID") && lobbyUi.includes("مبارزة النرد") && lobbyUi.includes("onlineGameRuntimeV2R23") && r23Ui.includes("onlineGameRuntimeV2R22") && r22Ui.includes("onlineGameRuntimeV2R21") && r21Ui.includes("onlineGameRuntimeV2R20") && r20Ui.includes("onlineGameRuntimeV2R19") && r19Ui.includes("onlineGameRuntimeV2R18") && r18Ui.includes("onlineGameRuntimeV2R17") && r17Ui.includes("onlineGameRuntimeV2R16") && r16Ui.includes("onlineGameRuntimeV2R15") && r15Ui.includes("onlineGameRuntimeV2R14") && r14Ui.includes("onlineGameRuntimeV2R13") && r13Ui.includes("onlineGameRuntimeV2R12"), "shared lobby exposes Dice Duel through the R18 -> R17 -> R16 -> R15 -> R14 -> R13 -> R12 wrapper chain"],
  [client.includes("start_locked_remote_dice_duel_v2") && client.includes("remote_dice_duel_roll_v2") && client.includes("remote_dice_duel_bank_v2"), "client uses only dedicated R12 RPC mutations"],
  [runtimeUi.includes("Dice3D") && runtimeUi.includes("خاطر وارمِ تاني") && runtimeUi.includes("ثبّت"), "UI reuses the existing 3D die and exposes push-or-bank decisions"],
  [runtimeUi.includes("R11RuntimePanel"), "R12 preserves every previous game runtime through the wrapper chain"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
