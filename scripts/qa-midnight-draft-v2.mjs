import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const sql = read("supabase/migrations/20260905190000_remote_midnight_draft_v2.sql");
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
const runtimeUi = read("src/components/afterhours/onlineGameRuntimeV2R14.tsx");
const r13Ui = read("src/components/afterhours/onlineGameRuntimeV2R13.tsx");
const client = read("src/lib/remote/remoteMidnightDraftV2.ts");
const help = read("src/lib/game/gameHelp.ts");

const checks = [
  [sql.includes("'midnight_draft'") && sql.includes("remote_night_game_runtime_v2_game_id_check"), "lobby/runtime constraints include Midnight Draft"],
  [sql.includes("cardinality(sequence_kinds) >= 1") && sql.includes("result := array_append(result,'midnight_draft')"), "Draft is available only when at least one mutual asset type exists"],
  [sql.includes("start_locked_remote_midnight_draft_v2") && sql.includes("l.locked_game <> 'midnight_draft'") && sql.includes("l.player1_confirmed") && sql.includes("l.player2_confirmed"), "start requires the jointly locked Midnight Draft proposal"],
  [sql.includes("jsonb_array_length(candidates) < 6") && sql.includes("limit 6"), "server deals exactly six eligible items into two packs"],
  [sql.includes("'midnight_draft:pack:0'") && sql.includes("revealed_at") && sql.includes("'myPack'"), "each three-item pack is stored privately and only its owner receives it"],
  [sql.includes("r.game_id in ('secret_sequence','midnight_draft')") && sql.includes("use specialized game rpc"), "generic secret-choice RPCs cannot bypass R14 validation"],
  [sql.includes("item is not in your current pack") && sql.includes("midnight draft pick already locked"), "picks are pack-bounded and immutable per round"],
  [sql.includes("if row_count < 2") && sql.includes("set revealed_at=coalesce(revealed_at,now())"), "a pick remains private until both players lock"],
  [sql.includes("from jsonb_array_elements(p2_pack)") && sql.includes("from jsonb_array_elements(p1_pack)"), "unpicked packs are passed cross-player for the next round"],
  [sql.includes("round_index not between 0 and 2") && sql.includes("round_index >= 2"), "the draft completes authoritatively after three rounds"],
  [sql.includes("p_item_key <> 'skip'") && !sql.includes("skip_penalty"), "every round supports a penalty-free skip"],
  [sql.includes("'executionConsent',false") && !sql.includes("must execute"), "draft outcome never grants execution consent"],
  [client.includes("get_remote_midnight_draft_assets_v2") && client.includes("remote_midnight_draft_pick_v2"), "client uses dedicated privacy-aware R14 RPCs"],
  [runtimeUi.includes("اختيارك اتقفل في السر") && runtimeUi.includes("تخطي الجولة بدون عقوبة") && runtimeUi.includes("Accept / Change / Skip"), "UI communicates hidden picks, skip and ongoing consent"],
  [lobby.includes("MIDNIGHT_DRAFT_GAME_ID") && lobbyUi.includes("مسودة منتصف الليل") && lobbyUi.includes("onlineGameRuntimeV2R23") && r23Ui.includes("onlineGameRuntimeV2R22") && r22Ui.includes("onlineGameRuntimeV2R21") && r21Ui.includes("onlineGameRuntimeV2R20") && r20Ui.includes("onlineGameRuntimeV2R19") && r19Ui.includes("onlineGameRuntimeV2R18") && r18Ui.includes("onlineGameRuntimeV2R17") && r17Ui.includes("onlineGameRuntimeV2R16") && r16Ui.includes("onlineGameRuntimeV2R15") && r15Ui.includes("onlineGameRuntimeV2R14") && runtimeUi.includes("onlineGameRuntimeV2R13") && r13Ui.includes("onlineGameRuntimeV2R12"), "R14 is exposed through the R18 -> R17 -> R16 -> R15 -> R14 -> R13 -> R12 wrapper chain"],
  [help.includes("midnight_draft:") && help.includes("تمر") && (help.includes("ليس موافقة مسبقة") || help.includes("مش موافقة مسبقة")), "hold-help documents passing and the consent boundary"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
console.log("Midnight Draft QA passed.");
