import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const migration = read("supabase/migrations/20260903120000_remote_night_invitations_v2.sql");
const cleanup = read("supabase/migrations/20260903120100_remote_night_sessions_v2_delete_cleanup.sql");
const client = read("src/lib/remote/nightInvitations.ts");
const friends = read("src/routes/friends.tsx");

const checks = [
  [migration.includes("create table if not exists public.remote_night_invitations"), "remote night invitations table"],
  [migration.includes("create table if not exists public.remote_night_sessions_v2"), "remote night session v2 table"],
  [migration.includes("status in ('pending', 'accepted', 'declined', 'cancelled', 'expired')"), "invitation lifecycle states"],
  [migration.includes("respond_remote_night_invitation"), "accept/decline RPC"],
  [migration.includes("player already in active night"), "single-open-night guard"],
  [migration.includes("auth.uid() in (inviter_id, invitee_id)"), "invitation participant RLS"],
  [migration.includes("auth.uid() in (player1_id, player2_id)"), "session participant RLS"],
  [migration.includes("supabase_realtime") && migration.includes("remote_night_sessions_v2"), "Realtime publication"],
  [cleanup.includes("on delete cascade") && cleanup.includes("remote_night_sessions_v2_friendship_id_fkey"), "friend/account delete cleanup"],
  [client.includes("useRemoteNightInvitations"), "remote invitation client hook"],
  [client.includes("respond_remote_night_invitation"), "client response RPC"],
  [friends.includes("عايز يبدأ جولة معاك"), "Arabic invitation notification copy"],
  [friends.includes("ابدأ ليلة معاه"), "friend start-night action"],
  [friends.includes("الليلة مش هتبدأ غير لما الطرف التاني يوافق"), "explicit acceptance gate copy"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
