import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const sql = read("supabase/migrations/20260906030000_remote_secret_auction_v2.sql");
const lobby = read("src/lib/remote/gameLobby.ts");
const lobbyUi = read("src/components/afterhours/onlineGameLobby.tsx");
const r19Ui = read("src/components/afterhours/onlineGameRuntimeV2R19.tsx");
const r20Ui = read("src/components/afterhours/onlineGameRuntimeV2R20.tsx");
const r21Ui = read("src/components/afterhours/onlineGameRuntimeV2R21.tsx");
const r22Ui = read("src/components/afterhours/onlineGameRuntimeV2R22.tsx");
const r23Ui = read("src/components/afterhours/onlineGameRuntimeV2R23.tsx");
const r18Ui = read("src/components/afterhours/onlineGameRuntimeV2R18.tsx");
const r17Ui = read("src/components/afterhours/onlineGameRuntimeV2R17.tsx");
const runtimeUi = read("src/components/afterhours/onlineGameRuntimeV2R16.tsx");
const r15Ui = read("src/components/afterhours/onlineGameRuntimeV2R15.tsx");
const client = read("src/lib/remote/remoteSecretAuctionV2.ts");
const help = read("src/lib/game/gameHelp.ts");
const localRuntime = read("src/components/afterhours/localSharedGameNight.tsx");
const localPool = read("src/lib/game/localSharedGames.ts");

const checks = [
  [sql.includes("'secret_auction'") && sql.includes("remote_night_game_runtime_v2_game_id_check"), "lobby/runtime constraints include Secret Auction"],
  [sql.includes("result := array_append(result,'secret_auction')") && sql.includes("cardinality(sequence_kinds) >= 1"), "availability requires mutually eligible assets"],
  [sql.includes("start_locked_remote_secret_auction_v2") && sql.includes("l.locked_game <> 'secret_auction'") && sql.includes("l.player1_confirmed") && sql.includes("l.player2_confirmed"), "start requires joint lobby confirmation"],
  [sql.includes("remote_secret_sequence_dare_allowed_v2") && sql.includes("remote_level_allows_intensity_v2") && sql.includes("active position pool required"), "server pool enforces mutual level and asset eligibility"],
  [sql.includes("remote_secret_auction_pools_v2") && sql.includes("revoke all on table public.remote_secret_auction_pools_v2 from authenticated"), "full auction pool is server-only"],
  [sql.includes("'chips',jsonb_build_object('player1',100,'player2',100)") && sql.includes("'totalRounds',5"), "each player starts with 100 chips for five rounds"],
  [sql.includes("p_bid < 0 or p_bid > balance") && sql.includes("jsonb_build_object('bid',p_bid)"), "server rejects bids outside the current balance"],
  [sql.includes("if row_count = 2") && sql.includes("set revealed_at=coalesce(revealed_at,now())"), "bids reveal only after both players lock"],
  [sql.includes("p1_balance-p1_bid") && sql.includes("p2_balance-p2_bid"), "both locked bids are spent"],
  [sql.includes("p1_bid > p2_bid and p1_bid > 0") && sql.includes("p2_bid > p1_bid and p2_bid > 0"), "only a positive strict high bid wins; ties have no winner"],
  [sql.includes("'executionConsent',false") && sql.includes("'noBid',(p1_bid=0 and p2_bid=0)"), "No Bid and non-consenting outcomes are explicit"],
  [sql.includes("r.game_id in ('secret_sequence','midnight_draft','intimacy_sync','secret_auction')"), "generic secret RPCs cannot bypass auction validation"],
  [client.includes("get_remote_secret_auction_assets_v2") && client.includes("remote_secret_auction_bid_v2"), "client uses dedicated privacy-aware RPCs"],
  [runtimeUi.includes("مزايدتك اتقفلت في السر") && runtimeUi.includes("No Bid") && runtimeUi.includes("Accept / Change / Soft Pass"), "remote UI communicates privacy and ongoing consent"],
  [lobby.includes("SECRET_AUCTION_GAME_ID") && lobbyUi.includes("المزاد السري") && lobbyUi.includes("onlineGameRuntimeV2R23") && r23Ui.includes("onlineGameRuntimeV2R22") && r22Ui.includes("onlineGameRuntimeV2R21") && r21Ui.includes("onlineGameRuntimeV2R20") && r20Ui.includes("onlineGameRuntimeV2R19") && r19Ui.includes("onlineGameRuntimeV2R18") && r18Ui.includes("onlineGameRuntimeV2R17") && r17Ui.includes("onlineGameRuntimeV2R16") && runtimeUi.includes("onlineGameRuntimeV2R15") && r15Ui.includes("onlineGameRuntimeV2R14"), "R16 is exposed through the R18 -> R17 additive runtime wrapper chain"],
  [help.includes("secret_auction:") && help.includes("100 رقاقة") && help.includes("ليست موافقة"), "hold-help documents economy and consent"],
  [localPool.includes('"secret_auction"') && localRuntime.includes("LocalSecretAuction") && localRuntime.includes("handoff_auction"), "same-device pass-the-phone auction is available"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
console.log("Secret Auction QA passed.");
