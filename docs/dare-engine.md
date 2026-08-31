# Dare Battle & Command System

`/night/dare` — two related mini-games sharing one round module:
standalone **Dare Battle** (draw → accept/pass) and **Command Mode**
(spend a 👑 Command Token to make your partner the target of a
library-drawn or custom challenge).

## Content & filtering

`src/lib/game/dares.ts` holds the 48-card library (15 intensity 1, 15
intensity 2, 15 intensity 3, plus 3 dedicated `command`-category cards
spanning all three intensities) — no challenge text lives in JSX.

- **Intensity** is gated by the session's `game_level` exactly like Know Me:
  Romantic → 1 only, Hot → 1–2, After Hours → 1–2–3.
- **Mutual preferences**: `DARE_CATEGORY_PREFERENCE_MAP` maps each
  `DareCategory` (romance/fun/connection/surprise/private/command) to the
  Phase‑1 mutual-preference item id(s) that must appear in
  `session.mutual_preference_ids` for that category to be selectable —
  `light_dares` / `bold_dares` represent the couple's baseline "we're doing
  challenges tonight" agreement and gate every category; `surprise_round`,
  `private_rewards`, and `winner_command` additionally gate their matching
  categories. Only the final mutual result is ever read — nothing about who
  rejected what is exposed. If nothing is eligible (wrong level, or the
  category isn't mutually agreed), `selectDare()` returns `null` and the
  route shows the "لا توجد تحديات مناسبة لهذه الليلة" empty state rather
  than crashing or silently bypassing preferences.
- **No immediate repeat**: `usedDareIds` is tracked per Game Night
  (`after-hours:dare-session:v1`, keyed to the session id like Know Me's
  question tracking) and excluded first; once the eligible pool is
  exhausted the exclusion resets so play continues.

## Scoring & the pass rule

`DARE_REWARD_BY_INTENSITY = { 1: 15, 2: 25, 3: 40 }` — centralized constants,
never hardcoded in a component. Completing a dare awards the mapped points
once (`rewardCommitted` guard). Passing a **regular dare** applies
`-DARE_PASS_PENALTY` (10) through the store's `addPoints()`, which now
clamps both the wallet's `love_points` and the session score at a floor of
`0` — points can never go negative. Passing is always available, never
locks the player in, and uses neutral copy ("تم تخطي التحدي") — no shaming
language.

**Command Mode passes are never penalized** — the token already paid for
the *chance* to give the command; the target's consent isn't purchased by
it (see Consent below), so declining costs nothing extra.

## Redraw

One redraw per round (`redrawDare()` in `dareRound.ts`), available only
before acceptance and only for a library-drawn challenge (a submitted
custom command has no redraw — there's nothing to redraw *from*). No
penalty, persists through refresh via `redrawUsed`.

## Command Tokens

- Reuses `store.spendCurrency()` from Phase 4 — exactly 1 Command Token,
  spent only at the explicit "استخدام Command Token" confirmation, never on
  route open. Guarded by `round.tokenCommitted` plus the same synchronous
  `actionLockRef` pattern used (and proven necessary) in Scratch Night, so a
  same-tick double-click can't spend twice.
- A player with 0 tokens is shown disabled with their balance still visible
  (`CommandModeCard` shows both players' counts) — the mode itself is never
  hidden, only that player's ability to issue.
- After the token is spent, the issuer picks **either** a library-drawn
  command-category challenge **or** a one-off custom command
  (`submitCustomCommand()`) — the custom text is round-local only, never
  added to the permanent library, matching the future "custom couple
  commands" architecture note below.

### Consent

The target always sees Accept or Pass — a Command Token buys the issuer
the *opportunity* to propose, never the target's compliance. There is no
forced-completion path anywhere in `dareRound.ts`.

### Command result

On completion, the result screen shows "👑 Command Complete" with whatever
love-point reward the underlying dare card carries (0 for a custom
command, since it has no library entry) — **no extra Command Token** is
ever granted, so there is no token-earning loop.

## Board integration

`board.ts`'s `MiniGameType` already included `"dare"` (added alongside
`"know_me"` in Phase 3's forward-looking contract) — this phase only
changes what landing on the Dare tile *does*: instead of the old flat
`+10 love_points` placeholder, `movePiece()` now sets
`requiresMiniGame = "dare"`, pausing the board exactly like the Question
tile (dice hidden, turn handover deferred, `pendingMiniGame` persisted).
`night.board.tsx`'s CTA panel is now type-aware — `know_me` and `dare`
each render their own icon/copy/route, reusing the identical
`PendingMiniGame` / `resumeBoardAfterMiniGame()` contract; no parallel
integration mechanism was created.

The board's triggering player becomes the dare's `targetPlayerId`
automatically (`source=board` skips the mode-choice and player-announce
screens entirely). On completion or pass, the route resumes the board
(`resumeBoardAfterMiniGame`) and clears the round before navigating back —
the turn advances exactly once, and a refresh anywhere in the loop cannot
re-trigger the reward (guarded the same way as Know Me: `rewardCommitted`
/ `passPenaltyCommitted` flags persisted alongside the round, and
`resumeBoardAfterMiniGame` is idempotent once `pendingMiniGame` is `null`).

## Refresh / persistence

Two keys, ids and flags only:

- `after-hours:dare-session:v1` — `usedDareIds`, `standaloneRoundNumber`.
- `after-hours:dare-round:v1` — the current round.

Every status (`intro`, `revealed`, `accepted`, `passed`, `completed`) —
including mid-setup states like "issuer chosen, token not yet spent" or
"token spent, choosing library vs. custom" — is a field on the same
persisted round object, so a refresh at any of those points restores
exactly where the player left off. No duplicate reward, penalty, or token
spend is possible on reload.

## Standalone alternation

Round 1 targets player1, round 2 targets player2, and so on —
`standaloneRoundNumber` persists in the dare session and increments each
"جولة جديدة", the same parity rule Know Me uses for its answering player.

## Architecture separation (and what's intentionally not built yet)

- `dares.ts` (content + selection) and `dareRound.ts` (round lifecycle) are
  separate from the UI (`components/afterhours/dare.tsx`) and from Board —
  mirroring Know Me / Scratch's split so a future engine can reuse either
  layer independently.
- **Private Deck integration (future, not built)**: an approved
  `PrivateDeckCard` (from the existing private-deck feature) could later be
  converted into a `DareCard`-shaped object at selection time — same
  `textAr`/`textEn`/`category`/`intensity` shape — and merged into
  `selectDare()`'s candidate pool. It's kept as a *separate* library
  (`DARES` vs. the private deck's own storage) rather than merged into one
  array, so private cards remain couple-authored/approved data with their
  own moderation flow, never accidentally exposed as built-in content.
- **Fire Tokens (future, not built)**: `🔥` stays untouched by this phase.
  A future "boostedByFireToken" flag on `DareRoundState` could unlock a
  higher-intensity pool or a bonus multiplier without changing the
  selection/round contract — no UI or logic for it exists yet.
- **Board-direct winner → Dare** and a **Custom-Command permanent library**
  are both explicitly out of scope for this phase, per the brief.
