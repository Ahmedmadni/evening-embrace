import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const migration = read("supabase/migrations/20260903140000_remote_night_preparation_v2.sql");
const client = read("src/lib/remote/nightPreparation.ts");
const ui = read("src/components/afterhours/onlineNightPreparation.tsx");
const friends = read("src/routes/friends.tsx");

const checks = [
  [migration.includes("create table if not exists public.remote_night_preference_submissions_v2"), "Remote V2 private preference table"],
  [migration.includes("revoke all on table public.remote_night_preference_submissions_v2 from authenticated"), "raw preferences are not directly readable"],
  [migration.includes("e.value not in ('want','maybe','not_tonight')"), "preference answer allowlist"],
  [migration.includes("a.value='want' and b.value in ('want','maybe')"), "mutual consent intersection"],
  [migration.includes("effective_level := case least"), "shared level uses lower intensity"],
  [migration.includes("set guidance_acknowledged=false,ready=false"), "changing boundaries invalidates old acknowledgements"],
  [migration.includes("'pre_night_guidance'"), "guidance phase"],
  [migration.includes("'ready_check'"), "ready-check phase"],
  [migration.includes("'game_lobby'"), "both-ready convergence to game lobby"],
  [migration.includes("if s.current_game is not null"), "preparation closes once a game starts"],
  [client.includes("useRemoteNightPreparation"), "Remote V2 preparation client hook"],
  [client.includes("get_remote_night_preparation_v2"), "private preparation status RPC"],
  [ui.includes("الموافقة مستمرة وليست مرة واحدة"), "Arabic ongoing-consent guidance"],
  [ui.includes("الألم أو النزيف أو الدوخة"), "stop-on-discomfort guidance"],
  [ui.includes("مش الليلة"), "clear not-tonight UI"],
  [ui.includes("مش موافقة مسبقة"), "ready check is not blanket consent"],
  [friends.includes("OnlineNightPreparationPanel"), "preparation integrated into online flow"],
  [!ui.includes("bg-gradient") && !ui.includes("linear-gradient"), "no-gradient visual invariant"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
