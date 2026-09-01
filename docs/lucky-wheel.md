# Lucky Wheel

Standalone route: `/night/lucky` (`src/routes/night.lucky.tsx`).
Domain: `src/lib/game/luckyWheel.ts` (outcomes, weighting, eligibility, RNG) +
`src/lib/game/luckyRound.ts` (round state machine + persistence).
UI: `src/components/afterhours/lucky.tsx` (wheel SVG, player picker, result panel).

## Outcomes and weights

Ten fixed sectors, defined once in `LUCKY_OUTCOMES` (`luckyWheel.ts`) and drawn
in that exact order on the wheel:

| id | reward | weight |
| --- | --- | --- |
| `love_points` | +30 Love Points | 20 |
| `scratch_token` | +1 Scratch Token | 12 |
| `fire_token` | +1 Fire Token | 12 |
| `command_token` | +1 Command Token | 8 |
| `know_me` | launches Know Me | 10 |
| `dare` | launches Dare Battle | 10 |
| `position_card` | launches Position Cards | 10 |
| `scratch_night` | launches Scratch Night | 6 |
| `mystery` | random reward from an internal pool | 8 |
| `spin_again` | one free extra spin | 4 |

Selection is a single weighted draw (`pickWeightedOutcome`) over whatever
subset of `LUCKY_OUTCOMES` passes eligibility — never equal probability, and
never hard-coded inside the SVG/JSX (the wheel component only renders
`LUCKY_OUTCOMES` and never branches on outcome logic itself).

## Eligibility filtering

`isOutcomeEligible` / `eligibleOutcomes` (`luckyWheel.ts`) filter out any
outcome that could not actually be completed right now:

- `scratch_night` — only if the spinning player holds ≥1 Scratch Token *and*
  the position-card manifest has active cards.
- `dare` — only if `selectDare()` (from `dares.ts`) returns a card for the
  session's level/mutual preferences/used-dare history.
- `know_me` — only if `selectQuestion()` (from `questions.ts`) returns a
  question for the session's level/used-question history.
- `position_card` — only if the position manifest has active cards.
- `spin_again` — excluded from the pool on the one extra spin it grants
  (`excludeSpinAgain`), so it can never chain.

If eligibility later becomes empty mid-round (e.g. the wallet changed under
us before a second spin), the Spin button stays disabled and
`lucky_no_eligible` is shown — the wheel never lands on something it can't
deliver.

## Wheel rendering & animation

`LuckyWheel` (`lucky.tsx`) is a plain inline SVG: 10 sectors as `<path>` arcs
around a fixed 0°-at-top pointer, a central hub button, dark burgundy/rose-
gold styling. No external wheel library. Rotation is a single CSS
`transform: rotate(...)` on the `<svg>`, animated via a `transition` (2.5–4s,
`cubic-bezier` ease-out) — no per-frame re-renders, no canvas.

### Deterministic result architecture

1. The route selects the outcome **first**: `selectLuckyOutcome(ctx)` (a pure
   weighted pick over eligible outcomes).
2. `beginSpin(round, outcome.id)` commits that outcome into round state
   (`luckyRound.ts`) *before* any animation starts.
3. `computeFinalRotation(outcomeId, fromRotation, extraTurns)`
   (`lucky.tsx`) then computes the CSS rotation that lands the wheel's
   fixed sector for that outcome under the pointer, continuing forward from
   the current rotation (so a "Spin Again" second spin keeps turning
   instead of snapping back).
4. The animation is purely visual. The result is never inferred from the
   final `transform` value.

Reduced motion (`prefers-reduced-motion` or the app's animation setting):
the wheel still snaps to the same deterministic rotation, just over ~450ms
instead of ~3.2s. The outcome is identical either way.

A `role="status" aria-live="polite"` region and the result panel's plain
text (`LuckyOutcomeLabel`) mean the spin's outcome is always available as
text — the animation is never the only way to learn the result.

### Double-spin protection

A synchronous `actionLockRef` (mirroring the pattern in Scratch/Dare) guards
the Spin button against double-click/rapid-tap; it unlocks once the
resulting round state has actually committed. The Spin button is also
`disabled` while `round.status !== "ready"`.

## Round state & persistence

`LuckyRoundState` (`luckyRound.ts`), persisted to
`after-hours:lucky-round:v1` in LocalStorage. Statuses:
`intro → ready → spinning → result → launching → completed`.

- **Reward commitment** — `outcomeCommitted` guards the one-time wallet
  mutation for `love_points` / `scratch_token` / `fire_token` /
  `command_token` / `mystery`. A refresh on the result screen never
  re-triggers `addPoints`/`grantCurrency`.
- **Mystery** — resolved once via `pickMysteryReward()` and its key
  persisted (`mysteryKey`); a refresh redisplays the same resolved reward,
  never rerolls.
- **Spin Again** — `extraSpinUsed` allows exactly one extra spin per round;
  `applySpinAgain` refuses a second call. The extra spin's eligibility
  context excludes `spin_again` itself.
- **Mini-game outcomes** (`know_me`/`dare`/`position_card`/`scratch_night`)
  — the result panel shows "العجلة اختارت…" then a single "ابدأ" CTA. That
  CTA marks the Lucky round `completed` (its job — picking and launching —
  is done) and navigates straight to the mini-game's route with
  `source=standalone&returnTo=<lucky's own returnTo>`, so the mini-game
  returns directly to wherever the Lucky round itself was launched from
  (`/night` for standalone, `/night/play` for a Director-launched Lucky
  round) rather than bouncing back through the wheel a second time.

## Source / return contract

Search params (`night.lucky.tsx`'s `validateSearch`) are a **typed, closed
set** — never an arbitrary URL:

- `source`: `"standalone" | "director"`
- `returnTo`: `"/night" | "/night/play"`
- `player`: `"player1" | "player2" | null` — lets the Director preselect who
  spins (its own player-alternation), skipping the "من سيدير العجلة؟"
  screen when set.

## Known technical debt

- Mini-games launched from Lucky always start their own standalone
  round-selection logic (e.g. Dare's own target-player alternation); they
  don't currently read Lucky's spinning player as their target/answerer.
  Low-risk to wire up in a follow-up phase.
- The Board's own simple "🎰 lucky" tile (in `board.ts`'s `LUCKY_OUTCOMES`)
  is intentionally left untouched per spec #47 — it is a separate, much
  simpler effect table and does not use this wheel. A future phase could
  replace it with a compact variant of the full wheel.
