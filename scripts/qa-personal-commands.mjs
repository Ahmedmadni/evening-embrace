import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const migration = read("supabase/migrations/20260903130000_personal_saved_commands.sql");
const client = read("src/lib/remote/personalCommands.ts");
const route = read("src/routes/night.online.commands.tsx");

const checks = [
  [migration.includes("create table if not exists public.user_command_cards"), "account-owned command library"],
  [migration.includes("owner_user_id = auth.uid()"), "owner-only saved command reads"],
  [migration.includes("create table if not exists public.remote_night_command_snapshots"), "night command snapshots"],
  [migration.includes("text_snapshot text not null"), "snapshot text is immutable copy"],
  [migration.includes("source_card_id uuid references public.user_command_cards(id) on delete set null"), "library delete preserves snapshot"],
  [migration.includes("revoke all on table public.remote_night_command_snapshots from authenticated"), "partner cannot directly read prep text"],
  [migration.includes("'partnerCount',partner_count") && !migration.includes("'partnerCommands'"), "partner sees readiness/count, not command text"],
  [migration.includes("set_remote_night_command_selection"), "server-side per-night selection"],
  [migration.includes("set_remote_night_commands_ready"), "server-side ready state"],
  [migration.includes("'commands_ready'"), "both-ready phase convergence"],
  [migration.includes("card_count + custom_count > 20"), "server command-count cap"],
  [client.includes("usePersonalCommands"), "personal commands client hook"],
  [route.includes("أنت بس اللي شايف نصوص أحكامك"), "Arabic privacy explanation"],
  [route.includes("احفظ الحكم في حسابي"), "save-for-future option"],
  [route.includes("حفظ اختيارات السهرة"), "explicit snapshot save action"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
