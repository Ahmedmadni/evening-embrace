import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const sql = read("supabase/migrations/20260906050000_remote_the_deal_v2.sql");
const lobby = read("src/lib/remote/gameLobby.ts");
const lobbyUi = read("src/components/afterhours/onlineGameLobby.tsx");
const r19Ui = read("src/components/afterhours/onlineGameRuntimeV2R19.tsx");
const r20Ui = read("src/components/afterhours/onlineGameRuntimeV2R20.tsx");
const r21Ui = read("src/components/afterhours/onlineGameRuntimeV2R21.tsx");
const r22Ui = read("src/components/afterhours/onlineGameRuntimeV2R22.tsx");
const r23Ui = read("src/components/afterhours/onlineGameRuntimeV2R23.tsx");
const r18Ui = read("src/components/afterhours/onlineGameRuntimeV2R18.tsx");
const runtimeUi = read("src/components/afterhours/onlineGameRuntimeV2R17.tsx");
const r16Ui = read("src/components/afterhours/onlineGameRuntimeV2R16.tsx");
const client = read("src/lib/remote/remoteTheDealV2.ts");
const help = read("src/lib/game/gameHelp.ts");
const localRuntime = read("src/components/afterhours/localSharedGameNight.tsx");
const localPool = read("src/lib/game/localSharedGames.ts");

const checks = [
  [sql.includes("'the_deal'") && sql.includes("remote_night_game_runtime_v2_game_id_check"), "lobby/runtime constraints include The Deal"],
  [sql.includes("result := array_append(result,'the_deal')") && sql.includes("eligible_command_count >= 10") && sql.includes("'position'=any(sequence_kinds) or 'dare'=any(sequence_kinds)"), "availability requires enough mutually eligible supported assets"],
  [sql.includes("start_locked_remote_the_deal_v2") && sql.includes("l.locked_game <> 'the_deal'") && sql.includes("l.player1_confirmed") && sql.includes("l.player2_confirmed"), "start requires joint lobby confirmation"],
  [sql.includes("remote_secret_sequence_dare_allowed_v2") && sql.includes("remote_level_allows_intensity_v2") && sql.includes("active position pool required"), "server pool enforces mutual level and eligibility"],
  [sql.includes("remote_the_deal_hands_v2") && sql.includes("revoke all on table public.remote_the_deal_hands_v2 from authenticated"), "full hands table is server-only"],
  [sql.includes("limit 10") && sql.includes("d.ord <= 5") && sql.includes("d.ord > 5") && sql.includes("'totalRounds',5"), "server deals five cards each for five rounds"],
  [sql.includes("jsonb_set(st,'{offerValues}',jsonb_build_object('player1',(p1_item->>'value')::integer,'player2',(p2_item->>'value')::integer),true)") && !sql.includes("'{offerItems}'"), "public round state exposes offer values, not identities"],
  [sql.includes("jsonb_build_object('itemKey',p_item_key)") && sql.includes("jsonb_build_object('decision',p_decision)"), "offers and decisions remain in the secret-choice store"],
  [sql.includes("swapped := p1_decision='accept' and p2_decision='accept'"), "a swap requires both players to Accept"],
  [sql.includes("and not coalesce((st->>'changeUsed')::boolean,false)") && sql.includes("'{changeUsed}','true'::jsonb"), "Change is limited to once per round"],
  [sql.includes("'soft_pass'") && sql.includes("'executionConsent',false"), "Soft Pass and non-consenting outcomes are explicit"],
  [sql.includes("'player1Hand',next_h1,'player2Hand',next_h2") && sql.includes("if round_index>=4"), "both full hands reveal only at completion"],
  [sql.includes("if kind_count >= 3 then bonus := 15") && sql.includes("'diversityBonus',bonus"), "three item types earn the 15-point diversity bonus"],
  [sql.includes("r.game_id in ('secret_sequence','midnight_draft','intimacy_sync','secret_auction','the_deal')"), "generic secret RPCs cannot bypass The Deal validators"],
  [client.includes("get_remote_the_deal_assets_v2") && client.includes("remote_the_deal_offer_v2") && client.includes("remote_the_deal_decide_v2"), "client uses dedicated privacy-aware RPCs"],
  [runtimeUi.includes("القيم فقط") && runtimeUi.includes("Accept / Change / Soft Pass") && runtimeUi.includes("لا يتم استنتاج سبب"), "remote UI communicates value-only privacy and consent"],
  [lobby.includes("THE_DEAL_GAME_ID") && lobbyUi.includes("الصفقة") && lobbyUi.includes("onlineGameRuntimeV2R23") && r23Ui.includes("onlineGameRuntimeV2R22") && r22Ui.includes("onlineGameRuntimeV2R21") && r21Ui.includes("onlineGameRuntimeV2R20") && r20Ui.includes("onlineGameRuntimeV2R19") && r19Ui.includes("onlineGameRuntimeV2R18") && r18Ui.includes("onlineGameRuntimeV2R17") && runtimeUi.includes("onlineGameRuntimeV2R16") && r16Ui.includes("onlineGameRuntimeV2R15"), "R17 is exposed through the additive runtime wrapper chain"],
  [help.includes("the_deal:") && help.includes("15 نقطة تنوع") && help.includes("ليست موافقة"), "hold-help documents scoring and consent"],
  [localPool.includes('"the_deal"') && localRuntime.includes("LocalTheDeal") && localRuntime.includes("handoff_decision") && localRuntime.includes("item.kind !== \"private_card\""), "same-device pass-the-phone version uses the approved card types"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
console.log("The Deal QA passed.");
