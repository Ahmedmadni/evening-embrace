# Position card images

A permanent, scalable image-card library for `/night/positions`. This is
plain static hosting plus a generated manifest — no admin UI, no database,
no runtime uploads.

## Adding images (project owner)

1. Put `.webp` files directly in:

   ```text
   public/assets/positions/
   ```

2. Name them as a **positive integer**, nothing else:

   ```text
   1.webp
   2.webp
   3.webp
   ...
   150.webp
   ```

   Invalid names (`01.webp`, `position1.webp`, `abc.webp`) are ignored
   safely by the generator — see `public/assets/positions/README.md`.

3. Run the normal dev/build commands (`bun run dev`, `bun run build`, or
   whatever this project's CI already runs). That's it.

**No TypeScript edit is required.** No admin upload flow exists or is
needed. The files are ordinary static assets — they ship with the build
like any other file under `public/`, and are served/cached the same way
any static asset is by your host or CDN.

## How the manifest works

`scripts/generate-position-manifest.mjs` scans `public/assets/positions/`
for files matching `^[1-9][0-9]*\.webp$`, sorts the ids **numerically**
(`1, 2, 10, 100` — never `1, 10, 100, 2`), and writes:

```ts
// src/generated/position-manifest.ts (auto-generated, do not hand-edit)
export const POSITION_IMAGE_IDS: readonly number[] = [1, 2, 3, 4] as const;
export const POSITION_IMAGE_COUNT = POSITION_IMAGE_IDS.length;
```

It runs automatically via `predev` / `prebuild` in `package.json` — it is
not a manual step, and it never fails the build:

- An empty (or missing) folder produces `POSITION_IMAGE_IDS = []`, and the
  app shows a proper empty state instead of a broken image.
- Unrelated files (`README.md`, `.DS_Store`) are ignored.
- Malformed `.webp` names are ignored with a console warning, not a build
  failure.

`getPositionImageUrl(id)` (in `src/lib/game/positionDeck.ts`) is the single
place that builds `/assets/positions/{id}.webp` — nothing else in the app
constructs that path.

## Deck behaviour (shuffle bag, no repeats)

`src/lib/game/positionDeck.ts` implements a crypto-backed Fisher–Yates
shuffle bag (`PositionDeckState`): all active ids are shuffled once, drawn
one at a time with no repeats, and reshuffled into a new `cycle` once
exhausted. The reshuffle avoids an immediate cross-cycle repeat: if the new
cycle's first card matches the previous cycle's last drawn card (and more
than one card exists), it's swapped with another card in the new shuffle.

State persists in `localStorage` under `after-hours:position-deck:v1` —
**ids only**, never image bytes — and survives across Game Nights (it is
not reset just because a new session starts). A `resetPositionDeckState()`
helper exists for a future settings screen; it isn't wired into any UI yet.

### New images added after a session already exists

`normalizePositionDeckState()` reconciles the persisted deck against the
*current* manifest on every load:

- ids no longer in the manifest (deleted file, or added to
  `DISABLED_POSITION_IDS`) are dropped from both the remaining and drawn
  pools;
- ids the manifest has gained since the state was saved are shuffled into
  the remaining pool (not appended at the end), so a session that already
  played through ids 1–100 immediately recognises newly-deployed 101–150
  without requiring a reset;
- if every active id vanished from both pools (e.g. the whole library was
  swapped out), the deck starts a fresh cycle rather than sitting empty.

### Candidate hand vs. consumption

The face-down 6-card hand (`peekCandidateHand`) only **peeks** at the next
up-to-6 ids in the current shuffle cycle — it does not remove them from the
deck. A card is only actually consumed the moment the player reveals it
(selects a face-down position, or draws a redraw replacement). That keeps
the "no repeats until exhaustion" guarantee scoped to cards players have
actually *seen*, while a single round never permanently burns six deck
entries for one reveal. See the doc comment at the top of
`src/lib/game/positionDeck.ts` for the exact rule.

The hand size is `min(6, active library size, cards left in the current
shuffle cycle)` — it never repeats an image to pad out to six, and it never
peeks past the current cycle's boundary into the next shuffle.

## Round state (`/night/positions`)

`src/lib/game/positionRound.ts` is a separate, small state machine
(`choosing → revealed → accepted`) intentionally decoupled from both the
deck engine and the face-down UI, so a future Scratch Engine can call
`drawNextPositionCard()` directly and use `card.imageUrl` under a scratch
layer without any dependency on this flip/redraw flow.

- One redraw is allowed per round. Choosing "اختيار جديد" consumes the
  currently revealed card (it was already removed from the deck on
  reveal) and draws its replacement — it never returns an already-shown
  card to the pool.
- Refreshing mid-round does not reshuffle or redraw: the persisted round
  (`after-hours:position-round:v1`) is restored as-is at whichever status
  it was left in (`choosing`, `revealed`, or `accepted`), and the redraw
  allowance is preserved.
- Selecting a card is guarded against double-click / rapid-tap / re-render
  by checking `round.status === "choosing"` before consuming — a second
  click on an already-resolved round is a no-op, not a second draw.

## Optional future metadata / exclusions

`src/lib/game/positionMetadata.ts` documents (but does not implement) a
future per-card metadata shape (intensity, tags, category, enabled). Today
every valid image file is enabled automatically — the owner never
registers a card by hand. `DISABLED_POSITION_IDS` (empty by default) lets
the owner temporarily hide a specific problem image without deleting the
file; the generator still discovers it.
