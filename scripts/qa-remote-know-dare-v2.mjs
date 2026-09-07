import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const sql = read("supabase/migrations/20260903160200_remote_knowme_dare_v2.sql");
const adapter = read("src/lib/remote/remoteKnowDareV2.ts");
const ui = read("src/components/afterhours/onlineGameRuntimeV2R8B.tsx");
const r9Ui = read("src/components/afterhours/onlineGameRuntimeV2R9.tsx");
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
  [sql.includes("remote_night_private_game_data_v2") && sql.includes("enable row level security"), "Know Me secret answers have a dedicated RLS table"],
  [sql.includes("revoke all on table public.remote_night_private_game_data_v2 from authenticated"), "clients cannot directly read or mutate private Know Me answers"],
  [sql.includes("start_locked_remote_know_dare_v2") && sql.includes("l.player1_confirmed") && sql.includes("l.player2_confirmed") && sql.includes("l.locked_game"), "R8B start requires the jointly locked lobby choice"],
  [sql.includes("game_id not in ('know_me','dare')"), "R8B start cannot launch unrelated games"],
  [sql.includes("remote_level_allows_intensity_v2") && sql.includes("question exceeds mutual level") && sql.includes("dare exceeds mutual level"), "question and dare intensity is server-checked against the effective mutual level"],

  [sql.includes("remote_know_me_submit_answer_v2") && sql.includes("remote_night_private_game_data_v2") && sql.includes("revealed=false"), "Know Me answer stays private before the guess"],
  [sql.includes("remote_know_me_submit_guess_v2") && sql.includes("set revealed=true"), "Know Me reveal happens only during authoritative guess submission"],
  [sql.includes("guesser_points := 40") && sql.includes("answerer_points := 20"), "Know Me core scoring is server-set"],
  [sql.includes("interval '5 seconds'") && sql.includes("speed_bonus"), "Know Me speed bonus uses server timestamps"],
  [sql.includes("perfect_match := correct") && sql.includes("10 else 0"), "Know Me perfect-match bonus is server-set"],
  [sql.includes("remote_know_me_advance_v2") && sql.includes("p_skip boolean") && !sql.includes("skip_penalty"), "Know Me can be skipped without a penalty"],

  [sql.includes("remote_dare_draw_v2") && sql.includes("remote_dare_intensity_v2"), "Dare ids are intensity-validated on the server"],
  [sql.includes("command dare not mutually allowed") && sql.includes("winner_command"), "command-category dares require the mutual command preference"],
  [sql.includes("remote_dare_redraw_v2") && sql.includes("redraw already used"), "Dare allows one authoritative redraw"],
  [sql.includes("not the target player") && sql.includes("remote_dare_finish_v2"), "only the Dare target can complete or pass"],
  [sql.includes("when 1 then 15") && sql.includes("when 2 then 25") && sql.includes("else 40"), "Dare completion rewards stay 15/25/40"],
  [sql.includes("'passed',not coalesce(p_completed,false)") && !sql.includes("pass_penalty"), "Dare pass is recorded without a penalty"],

  [adapter.includes("pickWeightedType") && adapter.includes("selectQuestion"), "Remote Know Me reuses the existing question selector"],
  [adapter.includes("buildOptionsForRound") && adapter.includes("selectDare"), "R8B client reuses existing Know Me and Dare libraries"],
  [ui.includes("إجابتك لا تظهر") && ui.includes("تخطي السؤال بدون عقوبة"), "Know Me UI communicates privacy and consent-safe skip"],
  [ui.includes("تخطي بدون عقوبة") && ui.includes("غيّر التحدي مرة واحدة"), "Dare UI exposes pass-without-penalty and one redraw"],
  [lobby.includes("onlineGameRuntimeV2R23") && r23Ui.includes("onlineGameRuntimeV2R22") && r22Ui.includes("onlineGameRuntimeV2R21") && r21Ui.includes("onlineGameRuntimeV2R20") && r20Ui.includes("onlineGameRuntimeV2R19") && r19Ui.includes("onlineGameRuntimeV2R18") && r18Ui.includes("onlineGameRuntimeV2R17") && r17Ui.includes("onlineGameRuntimeV2R16") && r16Ui.includes("onlineGameRuntimeV2R15") && r15Ui.includes("onlineGameRuntimeV2R14") && r14Ui.includes("onlineGameRuntimeV2R13") && r13Ui.includes("onlineGameRuntimeV2R12") && r12Ui.includes("onlineGameRuntimeV2R11") && r11Ui.includes("onlineGameRuntimeV2R9") && r9Ui.includes("onlineGameRuntimeV2R8B"), "shared lobby preserves the R8B runtime through the R18 -> R17 -> R16 -> R15 -> R14 -> R13 -> R12 -> R11 -> R9 -> R8B wrapper chain"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
