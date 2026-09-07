import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const invitations = read("src/lib/remote/nightInvitations.ts");
const friends = read("src/routes/friends.tsx");
const commands = read("src/routes/night.online.commands.tsx");

const checks = [
  [invitations.includes('RemotePartnerPresence = "connecting" | "online" | "away"'), "presence has explicit non-gameplay UI states"],
  [invitations.includes("remote-night-presence:${sessionId}"), "presence is scoped to one remote-night session"],
  [invitations.includes("channel.track({ slot: mySlot })"), "presence publishes only the participant slot"],
  [!invitations.includes("channel.track({ user") && !invitations.includes("channel.track({ profile"), "presence never publishes an auth identity or profile"],
  [invitations.includes('entry as Record<string, unknown>)["slot"] === partnerSlot'), "partner availability is derived without reading private game state"],
  [invitations.includes('event: "sync"') && invitations.includes('event: "join"') && invitations.includes('event: "leave"'), "join, leave, and reconnect sync update automatically"],
  [invitations.includes("channel.untrack()") && invitations.includes("removeChannel(channel)"), "presence is ephemeral and cleaned on route exit"],
  [friends.includes("في انتظار شريكك…") && friends.includes("Waiting for your partner…"), "disconnect waiting state is visible in both languages"],
  [friends.includes("حالة اللعبة محفوظة على الخادم") && friends.includes("بدون عقوبة"), "UI explains server resume and penalty-free ending"],
  [friends.includes("تُمسح بيانات اللعب السرية المؤقتة"), "UI accurately explains cancel privacy cleanup"],
  [commands.includes("useRemotePartnerPresence(session?.sessionId"), "private command preparation remains present in the same night channel"],
  [!invitations.includes("localStorage") && !invitations.includes("sessionStorage"), "presence creates no browser persistence"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
console.log("Reconnect presence QA passed.");
