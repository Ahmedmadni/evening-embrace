# Game Night Director

Route: `/night/play` (`src/routes/night.play.tsx`).
Domain: `src/lib/game/gameDirector.ts` (selection, round records, winner,
persistence) + `src/lib/game/directorReturn.ts` (the one completion hook
every mini-game calls).
UI: `src/components/afterhours/director.tsx`.

The Director orchestrates the *existing* mini-games — it does not duplicate
any of them. It keeps its own round counter and history
(`GameDirectorState`, keyed by `game_sessions.id` in LocalStorage under
`after-hours:game-director:v1`) rather than reusing
`game_sessions.current_round`/`total_rounds`, specifically so a
Director-launched Couple Board round can't collide with Board's own
standalone round-completion logic (see "Round ownership" below).

## Duration → round count

`directorRoundsForDuration()` (Director-specific, independent of
`constants.ts`'s `DURATIONS.rounds` which other standalone flows still use):

| duration | rounds |
| --- | --- |
| quick | 3 |
| classic | 5 |
| long_night | 8 |
| unlimited | 5 (then offers "جولة إضافية" / "إنهاء الليلة" each time the count is reached) |

## Round selection algorithm

`selectNextGameType(state, ctx)`:

1. Filter `DirectorGameType` candidates by eligibility
   (`isGameTypeEligible`): `scratch` needs a Scratch Token in *either*
   wallet plus active position cards; `position_cards` needs active
   position cards; `dare`/`know_me` need at least one eligible
   dare/question for the session's level and used-history (via
   `dareEligibleFn`/`knowMeEligibleFn` passed in from the route).
2. Base weights: `know_me` 22, `dare` 22, `couple_board` 18, `lucky` 16,
   `position_cards` 14, `scratch` 8.
3. History-aware discount: the immediately previous round's type is
   multiplied by 0.05 (effectively never repeats back-to-back); any type
   played in the last 3 completed rounds is multiplied by `0.55^n`; `lucky`
   is discounted an extra ×0.85 since it can itself redirect into another
   mini-game.
4. Weighted random pick (`weightedPick`) over the adjusted weights.

Never random-uniform, never hard-coded in a route component — the whole
algorithm lives in `gameDirector.ts`.

## Deterministic resume

`commitNextRound()` persists the selected `{gameType, playerId}` as a
`pending` `DirectorRoundRecord` **before** navigation. A refresh on the
reveal screen re-reads the same persisted record — the same game stays
selected, never rerolled. `activateCurrentRound()` flips it to `active`
right before the actual `navigate()` call into the mini-game route.

## Round ownership (#29) — exactly-once completion

Standalone play keeps its existing semantics untouched (Couple Board still
calls the store's `bumpRound`/`setWinner` itself when played from the hub).

A **Director-launched** round never touches `game_sessions.current_round`
or `winner_player_id`:

- Every mini-game route accepts a typed `returnTo` search param
  (`"/night" | "/night/play"`), used for its exit/back-to-hub navigation
  instead of a hard-coded `/night`.
- When `returnTo === "/night/play"`, each route's genuine "done" CTA (never
  a plain exit) also calls `reportDirectorRoundResult(sessionId, result)`
  (`directorReturn.ts`) — the single call site that runs
  `completeCurrentRound()` on the Director's own state and persists it.
  Exiting mid-round never calls this, so the round stays `active` and
  `/night/play` shows the resume/cancel screen on return (#52).
- Couple Board specifically: `night.board.tsx` reads
  `source === "director"` and, in that branch, skips `setWinner()` /
  `bumpRound()` entirely — a Director Board round's winner is recorded only
  as that round's own metadata (`playerIds: [board.winner]`), never as the
  session's overall winner. Standalone Board (`source !== "director"`) keeps
  its original "wins the session" semantics unchanged.

This is the one authoritative round-completion strategy for Director mode;
standalone games keep whatever completion semantics they already had.

## Source/return integration per mini-game

| Game | Director launch | Return |
| --- | --- | --- |
| Know Me | `source=standalone` | single "العودة إلى الليلة" CTA replaces play-again/back-to-hub when `returnTo=/night/play` |
| Dare | `source=standalone` | `DareResult`'s new `directorMode` prop collapses to the same single CTA |
| Position Cards | (no source param) | same single-CTA collapse, gated on `returnTo` |
| Scratch | `source=standalone` | same; token spend/redraw logic is untouched |
| Couple Board | `source=director` | dedicated `director_back_to_director` CTA on the winner panel, reports `playerIds:[winner]` |
| Lucky | `source=director`, plus `player` preset from the Director's alternation | Lucky's own `returnTo` is threaded through as `/night/play`; any mini-game *it* launches returns straight to `/night/play`, not back through the wheel |

## Player alternation

`alternatePlayer(state)` toggles off `lastPrimaryPlayerId` (defaults to
`player1` for round 1) — the Director never always picks the same player.

## Final Game Night

- `computeNightWinner(wallets)` compares cumulative `love_points` across
  both wallets — a tie renders `"تعادل ❤️"`, never an invented tiebreaker.
- `FinalNightResult` shows the scoreboard, tokens collected per player, and
  (winner-only, non-tie) an optional final prize reusing existing engines —
  Scratch (if the winner holds a token), "👑 اختيار الفائز" → Dare Battle's
  existing Command Mode, a Position Card (if the manifest has cards), or one
  last Lucky spin. No separate prize engine was created.
- The prize is optional — "إنهاء الليلة" ends the night with no forced
  extra play.
- `GameSession.status` is only set to `"completed"` (and
  `winner_player_id` only set) once every configured round is done **and**
  the final screen is reached — via `finishSession()` in `night.play.tsx`,
  called from `FinalNightResult`'s end-night button. This is the only place
  Director mode ever calls the store's `completeSession()`/`setWinner()`.

## Exit / resume (#52–54)

Exiting the Director hub itself (`DirectorHeader`'s exit button) just
navigates to `/night` — it never marks the in-flight round complete or
cancels it. Returning to `/night/play` with an `active` (not `completed`)
current round renders `UnfinishedRound`: "الجولة لم تكتمل" with
"استكمال الجولة" (re-navigates into the same persisted game/player, no
reselection) or "إلغاء هذه الجولة" (confirm-gated; `cancelActiveRound()`
drops that record and decrements `currentRound` so a fresh round is
selected next).

## Known technical debt

- Director-launched Know Me/Dare/Scratch still compute their own
  answering/target player via their existing standalone alternation, rather
  than using the Director's `playerId` for that round. Lucky is the one
  exception (its `player` search param is honored). Low-risk follow-up.
- Fire Tokens' optional "spend 1 to double the round's reward" (spec #43)
  was left out of this phase — it would need a reward-multiplier contract
  threaded through every mini-game's payout path, which is more than a
  low-risk addition; deferred to Phase 7 as the spec allows.
- Interactive (click-through) browser QA for the full Director round-robin
  (8-round Long Night, unlimited extra rounds, exit/resume at every stage)
  was not run against a live browser in this environment — only SSR route
  availability and a manual code trace were done. Flagged as real
  technical debt to close out with `/loop`-style browser QA in Phase 7.
