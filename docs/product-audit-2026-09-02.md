# AFTER HOURS — End-to-End Product Audit

Date: 2026-09-02
Baseline main SHA: `2074dc0375fbf94bd509fc7c6c6c7beed8e088cd`

## Audit scope

This review covers the current local same-phone product, the remote-play foundation, game taxonomy, consent model, rewards/economy, persistence, routing, core screens, design-system source, and CI/build setup.

The visual review in this document is a **source-level UI/UX audit** of the implemented components and design tokens. It is not a claim that every screen has been visually rendered and inspected at 320/375/430 px. Runtime browser QA remains a separate release gate.

## Executive decision

The app already has a strong core. The next stage should **consolidate and simplify**, not add more standalone game surfaces.

### Keep as core product

1. Local same-phone mode without authentication.
2. Private mutual-preference flow before a night starts.
3. Game Night Director as the main automatic experience.
4. Couple Board as a core competitive game.
5. Know Me as a core partner-knowledge game.
6. Dare as a core challenge game, after consent cleanup.
7. Position cards and partner-authored command cards.
8. Position Night timer, ratings, favorite/repeat feedback, and history.
9. Command Night alternating selection, filters, favorite/repeat feedback, and history.
10. Scratch interaction as a reveal/reward mechanic.
11. Lucky Wheel as a surprise selector/pacing mechanic.
12. Fire as an optional reward multiplier/power mechanic once its semantics are completed.
13. Optional remote foundation and Remote Know Me, after routing/live-environment verification.
14. Current warm ivory/plum/coral/berry no-gradient design system.

### Consolidate

1. **Position Night + Command Night** into one user-facing **Card Night / ليلة الكروت** entry with:
   - وضعيات
   - أحكام
   - مكس
   Existing routes/engines may remain internally for compatibility.
2. Board winner rewards and Director final rewards into one shared reward vocabulary:
   - بطاقات الوضعيات
   - بطاقات الأحكام
   - حكم خاص
3. Scratch and Lucky should move from equal top-level game status toward **surprise/reward mechanics** used by Board/Director/Card Night.
4. Private Deck and Command Deck should remain distinct concepts but use clearer tabs/sections rather than one long mixed management page.
5. Local history should become the source for meaningful Home insights instead of placeholder gamification.

### Retire or hide after migration

1. **Command Tokens** — now redundant with partner-authored Command Cards and direct winner commands.
2. Legacy token-based **Command Mode inside Dare** — duplicated by Command Night and winner custom commands.
3. Negative Love Points penalty for passing a Dare. Opting out should never be punished in a consent-first game.
4. Placeholder/synthetic Home gamification until backed by real behavior:
   - achievements placeholder strip
   - simplistic streak display
   - couple level
   - misleading “last game” value that currently stores intensity rather than the actual game
5. Duplicate standalone Position/Command entries once the unified Card Night entry is ready.
6. Presenting Remote Play as a complete mode before migrations/OAuth/two-phone realtime flow are verified live. Keep it available as experimental/beta instead.

## Critical functional findings

### P0 — Remote child route blocker

`/night/remote/know-me` is a child route of `/night/remote`, but the current intermediate remote route renders the lobby directly and does not render an `<Outlet />`. The nested Remote Know Me route can therefore be shadowed by the parent lobby. This must be fixed before adding more remote games.

### P0 — Consent: Dare pass penalty

The current Dare flow deducts Love Points when a player passes. This conflicts with the product’s consent-first principle. Passing should be consequence-free. Positive rewards can remain for completing a challenge.

### P1 — Private Deck mutual approval is not actually private

The Deck screen currently exposes approval controls for both partners on the same screen. Whoever holds the phone can set both approvals. Mutual approval should use a pass-phone/private-review flow or another reviewer-specific interaction.

### P1 — Director final reward model is legacy

The Director still uses `scratch | command | position | lucky` as final prize choices, and the command prize launches the legacy Dare command flow. This conflicts with the newer Board winner reward model.

### P1 — Board position reward history is incomplete

Board winner Position reward includes a timer and visible rating buttons, but the selected rating/duration is not currently written into the durable Position History used by Position Night. Board rewards should feed the same history pipeline.

### P1 — Privacy copy contradicts Remote Play

The profile currently says everything stays on the device and there are no accounts, while the same page can expose Google authentication and Supabase-backed remote play. Privacy copy must distinguish local mode from optional remote mode.

### P1 — Preference completion ambiguity

The preference screen lets a player continue after answering only one visible preference. Unanswered items are safely excluded, but the UX implies a full private preference pass. Either require an answer for every visible item or explicitly communicate that unanswered means “not tonight”.

### P1 — Home/Hub wallet asymmetry

Home and Night Hub primarily show Player 1’s wallet, which makes a two-player economy look one-sided. Either show both compactly or move personal wallet details into player-specific contexts.

### P2 — Welcome continue CTA is misleading

The Welcome screen is shown when no players exist, yet its secondary “continue previous session” CTA routes to setup. It should be removed or replaced with a meaningful restore/import action only when one exists.

## Product taxonomy recommendation

### Primary visible experiences

1. **ليلتنا** — automatic Director mode; main CTA.
2. **لعبة السهرة** — Board.
3. **اعرفني** — Know Me.
4. **تحديات** — Dare.
5. **ليلة الكروت** — Position / Commands / Mixed.

### Supporting mechanics, not equal top-level games

- الخدش — reward reveal mechanic.
- عجلة الحظ — surprise selector.
- النار — multiplier/power.
- reward pickers — shared reward engine.

This reduces the current Hub overload and gives each visible mode a clear mental model.

## Visual audit

### Keep

- IBM Plex Sans Arabic / IBM Plex Sans.
- Warm ivory background and deep plum primary surfaces.
- Coral/copper accent and berry secondary accent.
- Solid-color identity with no gradients.
- Large rounded cards and large mobile touch targets.
- Lucide as the primary icon language.
- Light default and warm dark theme.
- Multiple card layouts instead of forcing one presentation everywhere.
- Larger Board pieces, player yards, prominent dice, and active-turn state.

### Change

1. Reduce emoji as the primary UI language. Use Lucide for navigation/status; keep emoji only as occasional flavor.
2. Remove `uppercase`/wide letter-spacing patterns from Arabic headings. They are visually unnatural for Arabic typography.
3. Reduce repeated backdrop blur/glow treatments. The brand is strongest when it uses solid surfaces, borders, and shadows.
4. Replace English game labels in Arabic mode:
   - Couple Board → لعبة السهرة
   - Know Me → اعرفني
   - Dare Battle → تحديات
   - Lucky Night → عجلة الحظ
   - Scratch Night → كارت الخدش / الخدش
   - Game Night → ليلة اللعب / ليلتنا depending on context
5. Replace formal/Modern Standard Arabic copy with consistent natural Egyptian Arabic across setup, consent, Hub, games, error states, and profile.
6. Reduce Dashboard-style metadata on Home. The product should feel intimate and focused, not like a generic gamification dashboard.
7. Board needs actual runtime mobile QA. Although its visual layer is much stronger, it is still structurally a 6×6 snake grid and may still read as a decorated spreadsheet at small widths.

## Code/architecture audit

### Strong foundations to keep

- Game engines are mostly separated from React views.
- Local state is session-bound in the newer Position/Command flows.
- Position and command selected-card cycle logic implements long-cycle no-repeat behavior.
- Offered-card history prevents same-night reappearance.
- Director has explicit round persistence/resume behavior.
- Board state supports legacy normalization.
- Remote session uses optimistic revision checks rather than blind overwrite.
- Supabase remote mode is optional; missing env vars do not block local play.

### Technical debt to address

1. CI is still named `Phase 9 QA`; rename it to a generic app QA workflow.
2. CI uses `npm install --package-lock=false`, so dependency resolution is not deterministic.
3. Repository contains both `bun.lock` and `package-lock.json`; choose one package-manager contract.
4. No unit/integration test runner is wired into package scripts or CI.
5. Lint is intentionally non-blocking due repository-wide formatting debt. Create a separate formatting cleanup, then make lint blocking again.
6. Route generation is fragile: adding `/night/commands` required generated route-tree synchronization before TypeScript could pass. The CI/dev sequence should generate routes predictably before typechecking.
7. TanStack Router/Start/plugin versions are not aligned to the same minor version. Upgrade only in a dedicated dependency PR with build verification.
8. The dependency list is broad for the product surface. Run a usage audit before deleting anything.
9. Local history is fragmented across several storage keys. Introduce a small typed history facade before adding analytics/reporting screens.
10. Legacy compatibility fields (`WinnerRewardType`, command-token paths, old reward labels) should be migrated, not carried indefinitely.

## Remote Play status

Keep the architecture, but treat Remote as **experimental** until all of the following pass in a real Supabase environment:

- migrations applied in order
- Google OAuth redirect/login
- invitation/couple linking
- two real accounts/two phones
- realtime reconnect
- stale revision conflict handling
- Remote Know Me start/answer/guess/reveal/play-again
- RLS negative tests
- cancel/complete permissions

Do not expand Remote Board/Dare/Card Night before the local product consolidation is stable.

## Phase plan approved by this audit

### Phase 10A — Product Consolidation & Critical Fixes

1. Fix nested Remote route rendering.
2. Egyptian-Arabic core terminology and navigation pass.
3. Consent cleanup: remove Dare pass penalty.
4. Fix privacy copy for local vs remote.
5. Simplify Home/Hub and remove misleading placeholder gamification from the primary surface.
6. Unify Director final reward vocabulary with Board.
7. Feed Board Position rewards into Position History.
8. Make Private Deck approvals genuinely partner/private.

### Phase 10B — Unified Card Night

Create one user-facing Card Night entry with Position / Commands / Mixed while reusing the already-tested Phase 9C and 9D engines.

### Phase 10C — Reward & Economy Consolidation

1. Retire Command Tokens through a compatibility migration.
2. Finish Fire semantics.
3. Turn Scratch into a generic reveal mechanic.
4. Turn Lucky into a reusable surprise/reward selector.
5. Replace synthetic Home gamification with real history/insights.

### Phase 10D — QA Hardening

1. Runtime visual QA: 320 / 375 / 430 px, RTL + LTR, light + dark.
2. Core engine tests.
3. Route/navigation smoke tests.
4. Formatting debt cleanup and blocking lint.
5. Deterministic dependency install.

### Phase 11 — Remote Expansion

Only after live Supabase verification and Phase 10 consolidation.

## Release decision from this audit

Current local app: **PASS WITH CONDITIONS**.

The app has enough mature gameplay to stop adding isolated features. The highest-value work is consolidation, consent consistency, language consistency, shared rewards/history, and QA hardening.

Remote Play: **BLOCKED FOR PRODUCTION** until the nested route bug and live Supabase/two-device verification are completed.
