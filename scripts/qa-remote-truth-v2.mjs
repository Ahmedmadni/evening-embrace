import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const sql = read("supabase/migrations/20260903170000_remote_truth_v2.sql");
const library = read("src/lib/game/truth.ts");
const adapter = read("src/lib/remote/remoteTruthV2.ts");
const ui = read("src/components/afterhours/onlineGameRuntimeV2R9.tsx");
const r11Ui = read("src/components/afterhours/onlineGameRuntimeV2R11.tsx");
const r12Ui = read("src/components/afterhours/onlineGameRuntimeV2R12.tsx");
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
const lobby = read("src/components/afterhours/onlineGameLobby.tsx");

const checks = [
  [sql.includes("start_locked_remote_truth_v2") && sql.includes("l.locked_game <> 'truth'") && sql.includes("l.player1_confirmed") && sql.includes("l.player2_confirmed"), "Truth start requires the jointly locked lobby selection"],
  [sql.includes("where m.value = 'deep_questions'") && sql.includes("truth not allowed by mutual preferences"), "Truth remains gated by the mutual deep-questions preference"],
  [sql.includes("remote_truth_intensity_v2") && sql.includes("remote_level_allows_intensity_v2") && sql.includes("truth exceeds mutual level"), "Truth question intensity is server-checked against the shared level"],
  [sql.includes("remote_truth_draw_v2") && sql.includes("r.current_turn <> my_slot") && sql.includes("truth already used"), "Truth draw enforces turn and no-repeat rules"],
  [sql.includes("remote_truth_finish_v2") && sql.includes("not the target player"), "only the current Truth target can finish or skip"],
  [sql.includes("'answerStored', false") && !sql.includes("p_answer text"), "Truth never accepts or persists answer text"],
  [sql.includes("p_skipped boolean") && !sql.includes("skip_penalty") && !sql.includes("scoreP1") && !sql.includes("scoreP2"), "Truth skip has no scoring penalty or disclosure score"],
  [sql.includes("next_slot := public.remote_v2_other_slot(target_slot)"), "Truth alternates target turns authoritatively"],
  [library.includes("truth_r10") && library.includes("truth_h10") && library.includes("truth_a10"), "Truth ships distinct Romantic, Hot and After Hours question pools"],
  [adapter.includes("selectTruthQuestion") && adapter.includes("usedTruthIds"), "Truth client reuses a level-aware no-repeat selector"],
  [ui.includes("لا يتم حفظ نص أي إجابة") && ui.includes("تخطي بدون عقوبة"), "Truth UI clearly communicates private spoken answers and penalty-free skip"],
  [lobby.includes("onlineGameRuntimeV2R23") && r23Ui.includes("onlineGameRuntimeV2R22") && r22Ui.includes("onlineGameRuntimeV2R21") && r21Ui.includes("onlineGameRuntimeV2R20") && r20Ui.includes("onlineGameRuntimeV2R19") && r19Ui.includes("onlineGameRuntimeV2R18") && r18Ui.includes("onlineGameRuntimeV2R17") && r17Ui.includes("onlineGameRuntimeV2R16") && r16Ui.includes("onlineGameRuntimeV2R15") && r15Ui.includes("onlineGameRuntimeV2R14") && r14Ui.includes("onlineGameRuntimeV2R13") && r13Ui.includes("onlineGameRuntimeV2R12") && r12Ui.includes("onlineGameRuntimeV2R11") && r11Ui.includes("onlineGameRuntimeV2R9"), "shared lobby preserves Truth through the R18 -> R17 -> R16 -> R15 -> R14 -> R13 -> R12 -> R11 -> R9 wrapper chain"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
