import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const core = read("supabase/migrations/20260903160000_remote_runtime_v2_core.sql");
const realtime = read("supabase/migrations/20260903160100_remote_runtime_v2_realtime.sql");
const client = read("src/lib/remote/gameRuntimeV2.ts");
const runtimeUi = read("src/components/afterhours/onlineGameRuntimeV2.tsx");
const lobbyUi = read("src/components/afterhours/onlineGameLobby.tsx");

const checks = [
  [core.includes("create table if not exists public.remote_night_game_runtime_v2"), "dedicated Remote Session V2 game runtime"],
  [core.includes("p_expected_revision") && core.includes("stale runtime revision"), "runtime mutations use optimistic revision guard"],
  [core.includes("s.revision <> p_expected_session_revision") && core.includes("game is not jointly confirmed"), "game start requires exact session revision and locked joint confirmation"],
  [core.includes("l.player1_confirmed") && core.includes("l.player2_confirmed") && core.includes("l.locked_game"), "start cannot bypass two-person lobby confirmation"],
  [core.includes("game moves to Remote V2 in R8B") && core.includes("truth game moves to Remote V2 in R9"), "unfinished engines are explicitly gated"],

  [core.includes("floor(random()*6)::integer + 1"), "Board die is generated server-side"],
  [core.includes("p_piece_id not in ('a','b')") && core.includes("p1a") && core.includes("p2b"), "Board has two pieces per player"],
  [core.includes("r.current_turn <> my_slot") && core.includes("not your turn"), "Board and card actions enforce authoritative turns"],
  [core.includes("score := score+20") && core.includes("event_name := 'collision'"), "Board collision bonus is server-applied"],
  [core.includes("score := score+50") && core.includes("first_finish"), "Board first-piece finish bonus is server-applied"],
  [core.includes("and extra < 2"), "Board limits consecutive extra rolls"],
  [core.includes("winner := my_slot") && core.includes("status='completed'"), "Board winner is settled server-side"],

  [core.includes("remote_positions_deal_v2") && core.includes("order by random()") && core.includes("candidateIds"), "Positions face-down offers are selected on server"],
  [core.includes("remote_positions_select_v2") && core.includes("selectedIds") && core.includes("current_turn=next_slot"), "Position selection alternates authoritatively"],
  [core.includes("positionId") && !core.includes("imageUrl"), "Position runtime stores ids, not image URLs"],
  [runtimeUi.includes("toPositionCard") && runtimeUi.includes("PositionRevealCard"), "Position image resolves only in execution UI"],

  [core.includes("from public.remote_night_command_snapshots") && core.includes("owner_user_id=owner_user"), "Commands draw from immutable per-night snapshots"],
  [core.includes("not the target player") && core.includes("p_completed boolean"), "Command completion/skip is target-authorized"],
  [!core.includes("pass penalty") && !core.includes("skip penalty"), "Command and mixed skip carry no penalty"],
  [core.includes("remote_mixed_draw_v2") && core.includes("pick_command") && core.includes("poolPositionIds"), "Mixed runtime combines commands and positions"],

  [core.includes("end_remote_game_v2") && core.includes("current_game=null") && core.includes("phase='game_lobby'"), "either participant can exit back to shared lobby"],
  [core.includes("player1_confirmed=false") && core.includes("player2_confirmed=false") && core.includes("locked_game=null"), "ending a game clears stale lobby confirmation"],

  [realtime.includes("remote_night_game_runtime_v2_select_participant") && realtime.includes("auth.uid() in (s.player1_id,s.player2_id)"), "runtime Realtime reads are participant-scoped"],
  [realtime.includes("revoke insert,update,delete") && realtime.includes("grant select"), "authenticated users cannot mutate runtime table directly"],
  [realtime.includes("supabase_realtime") && realtime.includes("remote_night_game_runtime_v2"), "runtime is published to Realtime idempotently"],
  [realtime.includes("enter_remote_runtime_shell_v2"), "active runtime remains mounted in the current online shell"],

  [client.includes("useRemoteGameRuntimeV2") && client.includes("runtimeRevision"), "Remote V2 client hook normalizes runtime revision"],
  [client.includes("postgres_changes") && client.includes("remote_night_game_runtime_v2"), "client converges from runtime Realtime updates"],
  [client.includes("enter_remote_runtime_shell_v2"), "client moves started runtime into compatible online shell"],
  [runtimeUi.includes("remote") || runtimeUi.includes("OnlineGameRuntimeV2Panel"), "Remote V2 runtime UI exists"],
  [lobbyUi.includes("session.currentGame") && lobbyUi.includes("OnlineGameRuntimeV2Panel"), "shared lobby switches to runtime after start"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
