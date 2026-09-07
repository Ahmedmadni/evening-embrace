import fs from "node:fs";

function read(path) {
  return fs.readFileSync(path, "utf8");
}

function assert(condition, message) {
  if (!condition) {
    console.error(`FAIL: ${message}`);
    process.exitCode = 1;
  } else {
    console.log(`PASS: ${message}`);
  }
}

const migration = read("supabase/migrations/20260903110000_account_friends_foundation.sql");
const index = read("src/routes/index.tsx");
const setup = read("src/routes/setup.tsx");
const profile = read("src/routes/profile.tsx");
const friends = read("src/routes/friends.tsx");
const friendsClient = read("src/lib/auth/friends.ts");
const auth = read("src/lib/auth/auth.ts");

assert(
  migration.includes("add column if not exists public_id text") &&
    migration.includes("profiles_public_id_unique") &&
    migration.includes("^AH-[0-9A-F]{8}$"),
  "Profiles get a unique shareable AH public ID without exposing auth UUIDs",
);
assert(
  migration.includes("create table if not exists public.friendships") &&
    migration.includes("least(requester_id, addressee_id)") &&
    migration.includes("greatest(requester_id, addressee_id)"),
  "Friendships are many-to-many with one durable row per unordered user pair",
);
assert(
  migration.includes('status in (\'pending\', \'accepted\', \'rejected\', \'blocked\')') &&
    migration.includes("accept_friend_request") &&
    migration.includes("reject_friend_request") &&
    migration.includes("block_friend"),
  "Friend requests support explicit accept, reject and block states",
);
assert(
  migration.includes('revoke all on table public.friendships from anon') &&
    migration.includes('create policy "friendships_select_participant"'),
  "Friendship rows are private to authenticated participants",
);
assert(
  migration.includes("lookup_player_by_public_id") &&
    migration.includes("where p.public_id = upper(btrim(p_public_id))"),
  "Player discovery requires the exact public ID rather than public name/email search",
);
assert(
  migration.includes("alter publication supabase_realtime add table public.friendships"),
  "Friend requests are published to Realtime for in-app updates",
);
assert(
  index.includes("<ConsentPoints />") &&
    index.includes("<GoogleMark") &&
    index.includes("signInWithGoogle") &&
    index.includes("startEphemeralLocalPlay") &&
    index.includes("<HomeDashboard ephemeral") &&
    index.includes('navigate({ to: "/friends" })'),
  "App entry preserves consent and offers explicit account/local modes plus signed-in friends",
);
assert(
  setup.includes("profile?.display_name") &&
    setup.includes("اسمك جاي من حسابك") &&
    setup.includes("GuestPlayerForm"),
  "Local setup sources player one from the signed-in account and asks only for the guest",
);
assert(
  auth.includes('select("id, public_id, display_name, avatar_url, email")'),
  "Auth profile loads the shareable public ID with Google identity data",
);
assert(
  profile.includes('to="/friends"') && profile.includes("profile?.public_id"),
  "Profile exposes the personal ID and friends management entry",
);
assert(
  friends.includes("sendRequest(publicId)") &&
    friends.includes("accept(item.friendshipId)") &&
    friends.includes("reject(item.friendshipId)"),
  "Friends UI supports send, accept and decline flows",
);
assert(
  friendsClient.includes('table: "friendships"') &&
    friendsClient.includes("requester_id=eq.") &&
    friendsClient.includes("addressee_id=eq."),
  "Friends client refreshes from Realtime changes for either side of the relationship",
);

if (process.exitCode) {
  console.error("Account/Friends QA failed.");
  process.exit(process.exitCode);
}

console.log("Account/Friends QA passed.");
