# AFTER HOURS

Private, consent-first couples games for two adults. The production codebase is at **R23** and supports both same-device local play and authenticated online nights.

## Release status

- Roadmap implementation through R23 is complete.
- The current closeout includes privacy-safe game ending, full remote-night cancellation cleanup, and reconnect presence.
- App QA covers TypeScript, product invariants, privacy boundaries, migration guards, local-mode storage boundaries, and the production build.
- No additional games are approved after R23. Prefer hardening and reusable mechanics over expanding the catalogue.

## Entry modes

### Sign in and save

Google authentication enables account-owned data, exact-ID friends, invitations, online nights, synchronization, and recovery. Cloud failures must never block the alternative local entry path.

### Play locally without saving

Same-device pass-the-phone play requires no account or Cloud connection. Ephemeral-night data stays in React memory and is erased by refresh or app close. Local shared games must not call Supabase or write private gameplay data to browser storage.

## Consent and privacy contract

- Adults only and mutual participation are confirmed before entry.
- Either participant may stop, skip, change, end a game, or cancel a night without punishment.
- A result, reward, match, win, or ready state never implies consent to perform an activity.
- Eligible content follows `candidateAssets → nightMutualAllowedFilter → runtimeEligiblePool → gameSelection`.
- Game mechanics receive only mutually eligible IDs and cannot learn who rejected an item or why.
- Private choices, bids, clues, packs, hands, and secret answers remain server-side until their authorized reveal.
- Spoken answers and intimate media are not accepted, stored, logged, or analyzed.
- Ending a game purges its transient private gameplay rows and returns the night to the shared lobby.
- Cancelling a night purges private preference submissions, readiness rows, command snapshots, preparation rows, and every transient gameplay-secret table.
- Account-owned saved command cards, accounts, profiles, and friendships are not deleted by game/night cleanup.
- Reconnect presence is ephemeral, publishes only the participant slot, and never authorizes an action.

## Online architecture

- Supabase is authoritative for online session, lobby, runtime, revision, and private secret state.
- Participant-scoped RPCs perform mutations; clients do not directly mutate protected tables.
- Optimistic revisions reject stale actions and trigger snapshot refresh.
- Realtime updates converge both clients; reload requests the current authoritative snapshot.
- Disconnecting does not change game state or consent. The partner sees a waiting state, and play resumes when the participant returns.

## Database changes

Migrations live in `supabase/migrations/` and must be applied in filename order. The application workflow is:

1. Merge the reviewed PR after App QA succeeds.
2. Run the exact merged migration in Supabase SQL Editor.
3. Confirm `Query succeeded` before starting work that depends on it.

Never delete or rewrite an already-applied migration. Add a later migration that replaces functions or performs an idempotent backfill.

## Quality gate

Pull requests to `main` run `.github/workflows/phase9-qa.yml`, including:

- `npx tsc --noEmit`
- cumulative product and privacy invariant scripts under `scripts/qa-*.mjs`
- `npm run build`
- the legacy lint report as a non-blocking debt signal

A change is merge-ready only when App QA succeeds, GitHub reports it mergeable, the changed-file scope is correct, and no unresolved review thread remains.

## Manual release smoke test

Automated QA does not replace a live two-account check. Before public release, verify on two separate browser sessions or devices:

1. Local entry works while Cloud authentication is unavailable.
2. Both online participants see the same lobby/game revision after concurrent actions.
3. Closing and reopening one client restores the current server snapshot.
4. The other client sees the waiting/connected presence transition.
5. End Game returns both participants to the game lobby without penalty.
6. Cancel Online Night removes the open session from both clients.
7. A new night starts cleanly without preferences, commands, or secrets from the cancelled night.

## Development

```sh
npm install
npm run dev
```

Production verification:

```sh
npx tsc --noEmit
npm run build
```

The project remains connected to its [Lovable workspace](https://lovable.dev/projects/614bc710-8942-4792-9dda-58afec05aa6f). GitHub `main` is the implementation source of truth.
