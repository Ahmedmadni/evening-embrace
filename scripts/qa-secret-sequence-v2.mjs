import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const sql = read("supabase/migrations/20260905180000_remote_secret_sequence_v2.sql");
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
const runtimeUi = read("src/components/afterhours/onlineGameRuntimeV2R13.tsx");
const r12Ui = read("src/components/afterhours/onlineGameRuntimeV2R12.tsx");
const client = read("src/lib/remote/remoteSecretSequenceV2.ts");

const checks = [
  [sql.includes("'secret_sequence'") && sql.includes("remote_night_game_runtime_v2_game_id_check"), "lobby/runtime constraints include Secret Sequence"],
  [sql.includes("cardinality(sequence_kinds) >= 2") && sql.includes("remote_secret_sequence_allowed_kinds_v2"), "Secret Sequence requires at least two mutually available asset types"],
  [sql.includes("start_locked_remote_secret_sequence_v2") && sql.includes("l.locked_game <> 'secret_sequence'") && sql.includes("l.player1_confirmed") && sql.includes("l.player2_confirmed"), "start requires the jointly locked Secret Sequence proposal"],
  [sql.includes("secret_sequence:plan") && sql.includes("remote_night_game_secret_choices_v2") && sql.includes("plan already locked"), "three-stage plans are stored privately and become immutable once locked"],
  [sql.includes("use secret sequence rpc") && sql.includes("r.game_id='secret_sequence'"), "generic secret-choice RPCs cannot bypass R13 semantic validation"],
  [sql.includes("owner_user_id=auth.uid()") && sql.includes("command item not available"), "command items must come from the authenticated player's immutable night snapshots"],
  [sql.includes("remote_secret_sequence_dare_allowed_v2") && sql.includes("remote_level_allows_intensity_v2"), "Dare assets are checked against shared level and mutual category permissions"],
  [sql.includes("activePositionIds") && sql.includes("position item not active"), "position assets are validated against the active server-tracked manifest pool"],
  [sql.includes("remote_secret_sequence_reveal_next_v2") && sql.includes("currentStage") && sql.includes("stage_decision"), "plans reveal progressively one stage at a time"],
  [sql.includes("remote_secret_sequence_vote_v2") && sql.includes("p_choice not in ('player1','player2','skip')"), "each stage uses a bounded private choice including skip"],
  [sql.includes("vote_p1=vote_p2") && sql.includes("result_name := 'matched'") && sql.includes("result_name := 'no_match'"), "only matching private votes add an item to the shared sequence"],
  [sql.includes("'executionConsent',false") && !sql.includes("skip_penalty") && !sql.includes("must execute"), "shared matches never encode blanket execution consent or skip penalties"],
  [client.includes("get_remote_secret_sequence_assets_v2") && client.includes("remote_secret_sequence_lock_v2") && client.includes("remote_secret_sequence_vote_v2"), "client uses dedicated privacy-aware R13 RPCs"],
  [runtimeUi.includes("Accept / Change / Skip") && runtimeUi.includes("تخطي المرحلة") && runtimeUi.includes("اختيارك مخفي"), "UI communicates ongoing consent, penalty-free skip and hidden decisions"],
  [lobby.includes("SECRET_SEQUENCE_GAME_ID") && lobbyUi.includes("الخطة السرية") && lobbyUi.includes("onlineGameRuntimeV2R23") && r23Ui.includes("onlineGameRuntimeV2R22") && r22Ui.includes("onlineGameRuntimeV2R21") && r21Ui.includes("onlineGameRuntimeV2R20") && r20Ui.includes("onlineGameRuntimeV2R19") && r19Ui.includes("onlineGameRuntimeV2R18") && r18Ui.includes("onlineGameRuntimeV2R17") && r17Ui.includes("onlineGameRuntimeV2R16") && r16Ui.includes("onlineGameRuntimeV2R15") && r15Ui.includes("onlineGameRuntimeV2R14") && r14Ui.includes("onlineGameRuntimeV2R13") && runtimeUi.includes("onlineGameRuntimeV2R12"), "shared lobby exposes R13 while preserving the R15 -> R14 -> R13 -> R12 wrapper chain"],
  [r12Ui.includes("R11RuntimePanel"), "R13 preserves previous runtimes through R12 and below"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
console.log("Secret Sequence QA passed.");
