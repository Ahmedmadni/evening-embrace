import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const sql = read("supabase/migrations/20260905150000_shared_game_foundation_v2.sql");
const hardening = read("supabase/migrations/20260905150100_shared_game_foundation_v2_hardening.sql");
const client = read("src/lib/remote/gameFoundationV2.ts");

const checks = [
  [sql.includes("remote_night_game_secret_choices_v2") && sql.includes("revoke all on table public.remote_night_game_secret_choices_v2 from authenticated"), "secret choices are stored outside the shared runtime and direct client access is revoked"],
  [hardening.includes("remote_game_secret_choice_submit_v2") && hardening.includes("public.assert_remote_runtime_v2") && hardening.includes("p_expected_runtime_revision"), "secret choice submission is participant-scoped and revision guarded"],
  [hardening.includes("on conflict(session_id,game_id,choice_key,owner_slot) do nothing") && hardening.includes("secret choice already locked"), "a locked secret choice is immutable until an internal reset"],
  [hardening.includes("remote_game_secret_choice_reveal_v2") && hardening.includes("both players must lock before reveal") && hardening.includes("owner_slot='player1'") && hardening.includes("owner_slot='player2'"), "both players must lock before direct per-slot payload reveal"],
  [hardening.includes("update public.remote_night_game_runtime_v2\n  set revision=revision+1"), "private choice actions wake the shared Realtime runtime through revision bumps"],
  [sql.includes("remote_game_rng_int_v2") && sql.includes("random()"), "server RNG primitive exists"],
  [sql.includes("remote_game_resolve_card_pool_v2") && sql.includes("p_eligible_pool") && sql.includes("p_excluded"), "generic eligible card-pool sampling primitive exists"],
  [sql.includes("remote_game_init_draft_state_v2") && sql.includes("remote_game_init_elimination_state_v2") && sql.includes("remote_game_init_risk_state_v2"), "draft, elimination and risk state builders are reusable server primitives"],
  [sql.includes("remote_game_complete_with_outcome_v2") && sql.includes("'competitive','shared','none'") && sql.includes("winnerSlot"), "common completion outcome contract supports competitive and shared games"],
  [sql.includes("get_remote_game_resume_v2") && sql.includes("secretChoices") && sql.includes("serverTime"), "authoritative resume snapshot includes runtime and safe secret-choice summaries"],
  [sql.includes("revoke execute on function public.remote_game_secret_choice_reset_v2") && sql.includes("revoke execute on function public.remote_game_complete_with_outcome_v2"), "internal mutation helpers are not executable by authenticated clients"],
  [client.includes("buildPassThePhoneSequence") && client.includes("PassThePhoneStage"), "local pass-the-phone behavior has one reusable abstraction"],
  [client.includes("secretChoicePhase") && client.includes("both_locked") && client.includes("waiting_partner"), "client exposes a shared secret-choice state machine"],
  [client.includes("getRemoteGameResumeV2") && client.includes("submitSecretChoiceV2") && client.includes("revealSecretChoiceV2"), "client adapter exposes resume, submit and reveal primitives for future games"],
  [!sql.includes("skip_penalty") && !hardening.includes("skip_penalty") && !sql.includes("must execute"), "foundation does not encode execution penalties or forced content"],
];

const failed = checks.filter(([ok]) => !ok);
for (const [ok, name] of checks) console.log(`${ok ? "✓" : "✗"} ${name}`);
if (failed.length) process.exit(1);
