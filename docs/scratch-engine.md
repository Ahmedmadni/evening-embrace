# Scratch Night engine

`/night/scratch` — a face-down card is selected the same way as
`/night/positions`, then revealed by physically scratching a metallic
overlay instead of an instant flip.

## Domain separation

- **`src/lib/game/positionDeck.ts`** (Phase 3.5, unchanged) — chooses which
  image comes up next. Scratch Night draws from this *same* shuffle bag as
  Position Cards, through the identical `peekCandidateHand` /
  `consumeCandidate` / `drawNextPositionCard` contract. There is no second
  image-selection engine: if image `#15` was revealed in Position Cards, it
  will not come up again in Scratch Night (or vice versa) until the shared
  deck's cycle resets.
- **`src/lib/game/scratchRound.ts`** — the round lifecycle (`intro →
  choosing → scratching → revealed → accepted`), the player, the token
  flag, and the logical scratch progress number. Knows nothing about
  canvases or pointers.
- **`src/components/afterhours/scratchCard.tsx`** (`ScratchCard`) — the
  scratch *gesture* only: canvas setup, pointer handling, brush, progress
  sampling. Takes an image URL and reports a 0–1 progress number upward; it
  has no idea what a token or a deck is.
- **Route (`src/routes/night.scratch.tsx`)** — orchestrates the three:
  loads/persists deck + round, spends the token, wires `ScratchCard`'s
  progress callback into `updateScratchProgress()`.

This split is what lets a future Board mini-game or a direct
"winner → scratch" flow reuse `drawNextPositionCard()` / the round module
without dragging the pointer-handling code along, exactly like Know Me's
`board.ts` separation.

## Scratch Token economy

- Cost: `SCRATCH_TOKEN_COST = 1` scratch token, exported from
  `scratchRound.ts`.
- **Deduction point:** exactly when the player taps **"ابدأ بطاقة
  الخدش"** (`startPaidRound` in `scratchRound.ts`, called from the route's
  `startPaid()`). Opening the route, refreshing, or viewing the intro/player
  picker never spends anything. A redraw within the same round never spends
  a second token — it only draws a replacement card.
- Deduction goes through the store's new `spendCurrency(slot, currency,
  amount)` helper (`src/lib/game/store.tsx`): it checks the current balance
  first and refuses (returns `false`, no mutation) if the player can't
  afford it, so a balance can never go negative. It's a general-purpose
  wallet helper, not Scratch-specific — safe to reuse for a future paid
  mini-game.
- **Idempotency:** the route only calls `spendCurrency` once, gated by
  `!round.tokenConsumed`, and `tokenConsumed` flips to `true` in the same
  state update that stores the peeked hand. A refresh after that point
  restores `tokenConsumed: true` from `localStorage` and never re-spends.
- **Which player pays:** a `"من سيفتح البطاقة؟"` selector (reusing
  `PlayerBadge`, no second identity model) picks `playerId`, persisted on
  the round. That player's wallet is what `startPaid()` reads and spends
  from. If the selected player has zero tokens, the UI shows the
  `"لا توجد لديك بطاقات خدش"` empty state and blocks starting a paid round
  — the other player can still be selected and play if they have tokens.
- **Dev-only bypass:** gated by `import.meta.env.DEV === true` (Vite's
  standard dev-server flag, `false` in any production build) — lets QA run
  a round with zero tokens locally without ever appearing in a shipped
  build. When the bypass fires, no wallet mutation happens at all (nothing
  to "refund" later), and it's clearly labeled `[DEV] ...` in the UI.

## Reveal threshold & progress

`SCRATCH_REVEAL_THRESHOLD = 0.6` (`scratchRound.ts`) — once
`updateScratchProgress()` sees a sampled ratio ≥ 60%, it snaps
`scratchProgress` to `1` and flips `status` to `"revealed"` in the same
update; progress is monotonic (a stale/late sample can't move it backward).

`ScratchCard` estimates progress cheaply: on `pointerup` and throttled to
once per ~150ms during `pointermove` (never on every move event), it draws
the live canvas down to a 32×32 offscreen canvas and counts transparent
pixels — no full-resolution `getImageData` calls during continuous
scratching, which is what keeps mobile scratching smooth. Strokes are
line-interpolated between pointer samples (not just erased at each event
point) so a fast swipe doesn't leave dotted gaps.

## Refresh / persistence behavior

Two independent `localStorage` keys, ids and logical state only — **never**
raw canvas pixels, bitmaps, or Base64:

- `after-hours:position-deck:v1` — the shared deck (unchanged from 3.5).
- `after-hours:scratch-round:v1` — the round.

| Refreshed during | Restored as |
|---|---|
| `intro` (before token spend) | same intro screen, player selection kept, **no token spent** |
| `choosing` | same peeked hand (token already spent, not spent again) |
| `scratching` | **same image**, status `scratching`, but the visual cover is fully repainted (a "أكمل الخدش / Finish scratching" hint is shown) — raw pixels can't be persisted, so a partial scratch doesn't survive a reload. The card itself, the token, and the deck consumption are untouched. |
| `revealed` | image shown immediately, no re-cover |
| `accepted` | the accepted result, unchanged |

## Redraw rule

One redraw per round (`redrawScratch()`): the currently revealed card was
already consumed from the shared deck at selection time, so a redraw only
draws its *replacement* — it never returns the discarded card to the pool,
and never spends a second token. After the redraw, `redrawUsed` is `true`
and the button is gone; this survives a refresh.

## Image load failure

If the selected `.webp` fails to load: no second token is charged, no
second image is silently consumed. If a redraw is still available, retry
uses it (draws one replacement). If the redraw was already used,
`returnToChoosing()` re-peeks a fresh face-down hand from the *same* paid
round (`tokenConsumed` stays `true`, no new redraw) so the player can pick
a different card — the broken card cannot cause an infinite loop.

## Fallback / accessibility

- If `canvas.getContext("2d")` returns null (unsupported), `ScratchCard`
  shows `"تعذر تشغيل الخدش على هذا الجهاز"` with a `"كشف البطاقة"` button
  that calls the same `forceReveal()` path as everything else — same
  card/deck/token state stays valid.
- The scratch surface is a focusable, `role="button"` element with an
  `aria-label`; pressing Enter/Space triggers the same fallback reveal for
  anyone who can't perform the pointer gesture.
- `touch-action: none` is scoped to the canvas element only (not the whole
  page), so scratching doesn't scroll the page but nothing else on the
  route loses normal scroll behavior.
- `prefers-reduced-motion` / the app's animations setting only removes the
  cosmetic fade-out transition on reveal — the scratch gesture and
  threshold logic are unaffected either way.

## Future integration points (not wired in this phase)

- **Board:** the route already accepts `?source=board` the same way Know Me
  does, architecture-ready for a future `pendingMiniGame.type === "scratch"`
  — Board itself is untouched this phase.
- **Winner → Scratch:** Couple Board's existing Scratch Token winner reward
  is immediately spendable here (same wallet, same currency key) — no Board
  change was needed to make that true.
