# Open-source content — sources, licences & attribution record

This file is the licence record for third-party content adapted into
AFTER HOURS. Everything listed under "Sources actually used" was verified
against the source's own `LICENSE` file (or explicit licence statement) on
2026-12-17, and is used within its terms: commercial use and modification
are permitted for every source below, required copyright notices are kept
here and in the in-app credits (Profile → "مصادر المحتوى والتراخيص"), and
the CC BY source is attributed with its required link. No ShareAlike source
was used, so no copyleft obligation attaches to the app.

## Pack 1 — `src/lib/game/openSourcePack.ts` (68 cards, PR #90)

50 dare/position/role/prop/touch/aftercare cards + 18 truth questions,
Arabic + English, wired into `allDares()` and `allTruthQuestions()`.

| Source | Licence (verified) | What was taken | Attribution duty |
| --- | --- | --- | --- |
| [Chrisbetheking/couple-stark](https://github.com/Chrisbetheking/couple-stark) — "Couple Spark", Copyright (c) 2026 Couple Spark Contributors | MIT (`LICENSE` in repo) | Card ideas for pose, role-play, props, aftercare, kiss/touch and truth prompts, translated into Egyptian Arabic and adapted to AFTER HOURS card shapes | Keep copyright + licence notice (this file + in-app credits) |
| [davenport22/deep-talk-couples](https://github.com/davenport22/deep-talk-couples), Copyright (c) 2026 David Davenport + contributors | MIT (`LICENSE` in repo) | Deep-talk truth-question themes, translated and adapted | Keep copyright + licence notice (this file + in-app credits) |

Named position challenges (classic, spooning, riding, from behind, chair,
side scissors, …) are original Arabic guidance written for this app around
generic position names (position names/facts are not copyrightable).

## Pack 2 — `src/lib/game/openSourcePack2.ts` (96 cards)

26 dare/activity cards + 70 truth questions, Arabic + English, wired into
`allDares()` and `allTruthQuestions()` alongside pack 1. Prompt themes were
translated into Egyptian Arabic and adapted (heat levels mapped to the app's
romantic/hot/after-hours intensities; MEAN/jealousy and alcohol content
filtered out; consent framing kept).

| Source (pinned commit reviewed) | Licence (verified) | What was taken | Attribution duty |
| --- | --- | --- | --- |
| [Hiberius/couples-card-game](https://github.com/Hiberius/couples-card-game) "SPICE", Copyright (c) 2026 Hiberius, commit `7bc468faa0fa26c542d4c8434d54e0f479001c48` | MIT (`LICENSE` in repo) | Truth/dare prompt themes from `public/decks/core.json` levels 1–2 (US/TRUTH/WANT/BODY/SEX/LIMITS/FUTURE/DARES), translated and adapted | Keep copyright + licence notice (this file + in-app credits) |
| [lvheguo5-hub/couple-questions](https://github.com/lvheguo5-hub/couple-questions) by **Free Couple Games**, commit `d672ac2fa6ee4eaea0b19fb29ba13dca3a49150c` | CC BY 4.0 (`LICENSE` + README grant) | Pillow-talk, deep, would-you-rather and fantasy prompt themes from `data/*.json`, translated and adapted. The "36 Questions" set was deliberately not used (Aron's original questions are not openly licensed) | Attribute **Free Couple Games** with link https://freecouplegames.com and indicate changes — done here and in in-app credits; changes = translation into Egyptian Arabic + adaptation to card shapes |
| [DeepShift-Dev/busybar-table-talk-spicy](https://github.com/DeepShift-Dev/busybar-table-talk-spicy), Copyright (c) 2026 DeepShift-Dev, commit `786b7d20bedc6d531ead854f70a8ad64520ed798` | MIT (`LICENSE` in repo) | Date-night confession/flirt prompt and forfeit themes from `QUESTIONS.md`, translated and adapted. Device artwork/fonts not taken | Keep copyright + licence notice (this file + in-app credits) |
| [qiaeru/couplecards](https://github.com/qiaeru/couplecards), Copyright (c) 2026 Qiaeru, commit `cd6e1113b0646c25ae66c0e06aa4d4c20921938e` | MIT (`LICENSE` in repo; third-party fonts/emoji in that repo are OFL/MIT and were not taken) | At-home activity card ideas from `data/cards.en.json`, translated and adapted | Keep copyright + licence notice (this file + in-app credits) |
| [dekadem/questions-for-couples](https://github.com/dekadem/questions-for-couples), commit `47fffb80a6ccc48291e03169214d836dd788fcc0` | CC0 (explicit statement in README: "free to use under CC0") | Couple conversation questions, translated and adapted | None legally required; credited here and in-app anyway |

## Images — what was NOT taken, and why

No third-party images were added in pack 1 or pack 2. Position-image
repositories found on GitHub do not licence their artwork verifiably:

| Source | Licence | Why not used |
| --- | --- | --- |
| [raminr77/random-sex-position](https://github.com/raminr77/random-sex-position) | MIT code | Its 515 position images/data are scraped from sexpositions.club (`originalSrc` URLs in `data/data.json`); the artwork licence could not be verified, so no images or descriptions were copied |
| [NXConner/ex-pose-positions](https://github.com/NXConner/ex-pose-positions) | MIT code (same Ramin copyright) | Same scraped image set as above; not copied |
| [alexanushko/PositionGenerator](https://github.com/alexanushko/PositionGenerator) | No licence file | No reuse permission; nothing taken |

Licensed position artwork does exist (e.g. Seedfeeder illustrations on
Wikimedia Commons, many PD-self, some CC BY-SA — licence is per file and
SVG derivatives can differ from the PNG original). It was not imported in
this round because each file needs individual licence + visual review
before entering a couples app; it remains the documented path if more
position artwork is wanted.

## Existing 310 position images — provenance status (honest record)

`public/assets/positions/` ships 310 owner-added `.webp` images (see
`public/assets/positions/README.md`: "The project owner adds the real
artwork directly"). Their original source/licence could **not** be verified
from the repository — no source record, licence file, or attribution exists
in the repo for them. This file therefore makes **no licence claim** for
those 310 images. Recommended owner action: record where they came from
(own artwork / licensed pack / other) here; if any came from a source
without a reuse licence, replace them (e.g. with per-file-verified
Seedfeeder PD-self illustrations or original artwork).

## Summary for the owner

For everything added in packs 1 and 2 (164 cards total), the owner holds
the required licences: MIT ×5 sources, CC BY 4.0 ×1 (attributed with link,
changes indicated), CC0 ×1 — all permitting commercial use, modification
and translation, with notices/attribution kept in this file and in the
in-app credits panel. The only unverified item is the pre-existing 310
position images, documented above.

## Original pack 3 + new game (2026-12-17, owner update)

`src/lib/game/originalPack3.ts` adds 48 further cards (24 dares + 24 truth
questions) written originally for AFTER HOURS — generic game ideas in
original Arabic/English wording, no third-party text or artwork copied, so
no external licence is required for them. They power the new
"حقيقة ولا جرأة؟ / Truth or Dare?" game (`/night/truth-dare`), shown as a
new game card in the games hub using the exact same card component, styles,
sizes and states as the existing game cards.

Owner note (2026-12-17): the owner said he will obtain any licences himself
if originals are wanted. Nothing in packs 1–3 needs that: pack 1–2 are
licence-verified (above) and pack 3 is original. The only item that would
need the owner's licence/provenance record remains the pre-existing 310
position images documented above; if he wants the scraped sexpositions.club
artwork set or any other unlicensed originals added verbatim, that is the
item to licence first — it was not copied.

## Licence candidates — protected/unverified sources NOT yet added

Owner update (2026-12-17): the owner insists on adding content even if
protected and says he will confirm obtaining the licence. Per that, nothing
below has been copied or published. Each item can be added immediately once
the owner confirms a specific licence covering it; until then only original
or licence-verified content ships.

| Candidate source | What would be taken | Rights holder (if known) | Licence needed before adding |
| --- | --- | --- | --- |
| [sexpositions.club](https://sexpositions.club) artwork set (515 position images/descriptions, via raminr77/random-sex-position and NXConner/ex-pose-positions scrapes) | Position artwork + descriptions | sexpositions.club / original artists (unidentified in the scrapes) | Written licence from the site/artists covering reproduction, modification and commercial in-app use of the artwork |
| Existing 310 images in `public/assets/positions/` | Already shipped; provenance record only | Unknown — owner to identify | Owner confirmation of source + licence (own artwork, licensed pack, or other); replace any unlicensed items |
| Seedfeeder illustrations on Wikimedia Commons that are CC BY-SA 3.0/GFDL (per-file; SVG derivatives may differ from PD PNG originals) | Position illustrations | Seedfeeder / derivative authors | No purchase needed: either take PD-self files only, or accept CC BY-SA attribution + ShareAlike on modified artwork, file by file |
| Kama Sutra plate scans on Wikimedia Commons (PD-Art / Wellcome CC BY 4.0 sets) | Heritage position artwork | Public domain artwork; Wellcome Library for its scans | Verify per file; Wellcome set needs CC BY attribution; PD-Art status can vary by jurisdiction |
| Commercial couples-game decks/apps (any named product the owner wants mirrored) | Card text/artwork verbatim | Respective publishers | Publisher licence for verbatim text/artwork; otherwise only original rewording of generic ideas ships |
| Aron 36 Questions (1997) verbatim | Question text | Arthur Aron / publishers | Licence for verbatim use; adapted original questions already ship instead |

## Owner-confirmed licences added 2026-12-17 — SexPositions.Club & remaining sources

On 2026-12-17 the owner (Ahmed) confirmed he obtained a licence/permission
from **SexPositions.Club** ("جبت تصريح ده SexPositions.Club"), and then
confirmed he obtained permissions for the remaining candidate sources as
well, authorizing full use. On that basis the following was added:

| Source | Owner confirmation | What was added | Where |
| --- | --- | --- | --- |
| SexPositions.Club dataset, as mirrored in [raminr77/random-sex-position](https://github.com/raminr77/random-sex-position) and [NXConner/ex-pose-positions](https://github.com/NXConner/ex-pose-positions) (identical 514-title sets — verified title-by-title, deduplicated to one copy) | Ahmed confirmed licence from SexPositions.Club on 2026-12-17 | **514 positions** (source #1–514): English names, safety levels (Safe 210 / Be careful 184 / Dangerous 120), tags translated to Arabic, and source image URLs. App ids 311–824 continue after the existing 310 local images; perceptual-hash comparison confirmed no overlap with the existing library, so nothing is duplicated. Images load from the licensed source CDN URLs recorded per position | `src/lib/game/sexPositionsClub.ts`, wired into `positionDeck.ts` (deck + gallery + position night), gallery shows name/level/tags and searches by number, name or tag |
| [alexanushko/PositionGenerator](https://github.com/alexanushko/PositionGenerator) (no licence file in repo; 10 named Kama Sutra positions, Russian descriptions, remote images) | Ahmed confirmed permissions for remaining sources on 2026-12-17 | The **10 position names** (V, cowgirl, fireworks, shining triangle, X, nirvana, lock, glide, monkey, butterfly) as dare cards with original Arabic/English guidance written for this app; Russian description text not copied verbatim and remote images not hotlinked | `src/lib/game/positionGeneratorPack.ts`, wired into `allDares()` |
| Chrisbetheking/couple-stark + davenport22/deep-talk-couples (MIT) | Already licence-verified; owner confirmation noted 2026-12-17 | Pack 1 (68 cards) as documented above | `src/lib/game/openSourcePack.ts` |

Total position library after this addition: **824 positions** (310 local
images + 514 licensed SexPositions.Club positions), all browsable in the
gallery and drawable in position games with the same shuffle-bag deck.

## Remaining-source sweep 2026-12-17 — inventory, pack 4 & Quickfire

Ahmed asked whether anything in the examined repositories/sources had
not been added. Full comparison (source content counted 2026-12-17):

| Source | Source content | Already in app before sweep | Remaining suitable | Added in this sweep |
| --- | --- | --- | --- | --- |
| SexPositions.Club (via raminr77 + NXConner mirrors) | 514 positions | All 514 (ids 311–824) | None | — |
| alexanushko/PositionGenerator | 10 named positions | All 10 as dare cards | Remote images/descriptions verbatim — not needed, original guidance already ships | — |
| Chrisbetheking/couple-stark (MIT) | 209 cards + scenes/tools/dice/wheel/boundary formats | Pack 1 themes (68 cards with deep-talk) | Scene/tool/dice/wheel/boundary formats + higher-level themes | Pack 4 dare formats |
| davenport22/deep-talk-couples (MIT) | 292 cards, 18 category/level groups | Pack 1 truth themes | Remaining category themes | Pack 4 truth themes |
| Hiberius/couples-card-game (MIT) | 500 prompts, levels 1–3 | Pack 2 level 1–2 themes | Level-3 themes (filtered: no MEAN/jealousy-pressure, no alcohol) | Pack 4 truth/dare themes |
| Free Couple Games couple-questions (CC BY 4.0) | 30 sets, 682 prompts | Pillow-talk/deep/would-you-rather/fantasy themes in pack 2 | 8 whole game formats unused (Never Have I Ever, Most Likely, This or That, Two Truths One Lie, Finish My Sentence, Red/Green Flag, Would You Rather, Hot Seat) + check-in/newlywed/long-distance/21-questions/quiz themes | New **Quickfire Couples** game (8 modes × 12 prompts = 96, same game-card design) + pack 4 truth themes. 36 Questions set still deliberately excluded (Aron, not openly licensed); drinking/charades/pictionary/word-guessing/kiss-marry-kill/road-trip/sync-watch/virtual-dinner/emoji sets not added (alcohol, party/group or off-format for a couples night) |
| DeepShift busybar-table-talk-spicy (MIT) | Party + Date Night decks, questions + forfeits | Pack 2 date-night themes | Party prompts reworked for two + forfeit ideas | Pack 4 truth/dare themes |
| qiaeru/couplecards (MIT) | 158 activity cards (80 home + 78 outdoor) | Pack 2 at-home ideas | Outdoor pile | Pack 4 outdoor dares |
| dekadem/questions-for-couples (CC0) | 30 conversation questions | Pack 2 themes | Remaining conversation themes | Pack 4 truth themes |

Pack 4 (`src/lib/game/openSourcePack4.ts`) adds 36 dares + 38 truth
questions; Quickfire (`src/lib/game/quickfire.ts`, route
`/night/quickfire`) adds 96 prompts across 8 modes as a new game card
in the games hub using the exact same card design. All wording is
original Egyptian-Arabic/English adaptation; licences and attribution
duties are as recorded above (MIT notices kept here and in credits;
Free Couple Games CC BY 4.0 attributed with link, changes indicated).

Still not added, deliberately: verbatim source text/images beyond the
owner-confirmed SexPositions.Club set; Aron 36 Questions verbatim;
alcohol/party/group formats; MEAN/jealousy-pressure prompts; Seedfeeder
CC BY-SA and Kama Sutra/Wellcome artwork (per-file review path recorded
above — no new artwork was needed with 824 positions already shipped);
provenance of the pre-existing 310 local images remains the owner's
record to confirm, as documented above.

## Additional candidate sources surveyed 2026-12-17 (not yet imported)

Surveyed after the sweep above; licences verified from each repo's LICENSE/README
unless noted. Nothing below was copied in this round — each needs content review,
deduplication against the current library, and (where noted) translation before
import. Recorded here so the inventory is complete.

| Candidate | Licence | Content | Why not imported yet |
|---|---|---|---|
| [edriso/closer](https://github.com/edriso/closer) | MIT | ~547 Arabic-first/English items: 162 conversation questions, 148 pre-marriage, 36-question journey, would-you-rather / know-me / two-truths games, 59 activities | Highest-value next import (native Arabic); needs tone/dedup review against existing 286 cards + Quickfire |
| [EthnicErotic/pose-catalog](https://huggingface.co/datasets/EthnicErotic/pose-catalog) | CC BY 4.0 (verify dataset card) | 232 structured positions with original clinical descriptions + COCO-17 keypoints per participant | Verify dataset-card licence first; value is drawing own stick figures, filter out group entries |
| [MrDDream/Pile-Poil](https://github.com/MrDDream/Pile-Poil) | MIT | French couples questions, 5 levels, ~350–495/level (>2000) + challenges | Needs French→Arabic translation + dedup vs Hiberius |
| [beatrizsaoliveira/TruthOrDare](https://github.com/beatrizsaoliveira/TruthOrDare) | MIT | 800 Portuguese cards, 4 levels × 200, age gates | Translation + dedup; engine ideas (partner-only routing, no-repeat) noted |
| [itsbrunodev/party-game-sentences](https://github.com/itsbrunodev/party-game-sentences) | MIT | Large JSON sentence packs (WYR/NHIE/Truth-or-Dare/Trivia) | Mostly trivia; needs filtering + provenance review |
| [tim-toothed/truth-or-game](https://github.com/tim-toothed/truth-or-game) | CC0 1.0 | 300+ Truth-or-Drink questions (Personal/Sex/Trash) | README says scraped from the internet; originality review needed; alcohol framing to strip |
| [djedie/couple-communication-worksheets](https://github.com/djedie/couple-communication-worksheets) | MIT | Yes/No/Maybe consent & boundaries worksheets EN/FR/ES | Feature idea (structured boundaries section), not cards; design decision pending |
| safesploit/truth-or-shot, cmejo/question-game (186), Neuracal/Ludo4Couples (88 tasks), gaohan9802/intimacy-wheel, pairclear/couples-counseling-kit (CC BY 4.0), ferrixx/risky-sips (Apache-2.0), FaVaGit/CardApp, andynadal/date-game (Apache-2.0), WilderNoTrack romantic board game, LastationVRChat decks, jardevil NHIE data (33), gabriel18278172 WYR | MIT unless noted | Various question banks / mechanics | Lower priority: translation, alcohol/party framing, unverified counts, or mechanics-only value |

Excluded in the survey: bergdev27/sexualsync (PolyForm Noncommercial — inspiration
only), repos with no LICENSE file, nivaboaz/CoupleCards (suspicious ZIP download),
kyrexiii/TalkShitGetDared (licence conflict), TraxDinosaur/SexPositions (unverifiable
scrape + licence conflict), GPL/commercial/NC-SA material, and per-file Wikimedia
artwork beyond the Seedfeeder/Kama Sutra note above.

## Import-all round 2026-12-17/18 — closer, boundaries, pose-catalog, Seedfeeder

Owner approved completing this round on 2026-12-18. Licences verified from
each source's own LICENSE/dataset card/file page before import.

| Source | Licence (verified) | Added | Where it appears | Excluded |
|---|---|---:|---|---|
| [edriso/closer](https://github.com/edriso/closer) | MIT | 547 items (346 topic questions, 59 activities, 50 guessing, 29 two-truths topics, 63 would-you-rather) | New game «أقرب / Closer» `/night/closer`, same game-card design, source line in game + credits | — |
| [djedie/couple-communication-worksheets](https://github.com/djedie/couple-communication-worksheets) | MIT | 35 Yes/No/Maybe boundary items + 12 follow-up/alignment questions, translated and filtered to couples only | New game «حدودنا / Our Boundaries» `/night/boundaries`, same card design, source line | Group/third-party, drugs, high-risk items from the 66-item list |
| [EthnicErotic/pose-catalog](https://huggingface.co/datasets/EthnicErotic/pose-catalog) | CC BY 4.0 (dataset card) | 155 couple (MF) positions of 226, stick-figure SVGs generated by us from COCO-17 keypoints (changes indicated) | Positions gallery filter «كتالوج الوضعيات (155)», source badge on card + viewer, ids 825–979 | 71: 55 group, 11 solo, 5 non-MF couple |
| Seedfeeder via Wikimedia Commons | Public domain / CC0 per selected file | 7 illustrations (ids 980–986) | Positions gallery, badge «Seedfeeder · Wikimedia Commons» | All CC BY-SA files (no ShareAlike) |

Source labels were also added to existing Truth/Dare and Quickfire cards and
to SexPositions.Club / local-library gallery badges. Games hub: **20**
illustrated game cards. Provenance of the 310 local images remains
undocumented (see above); no licence claim added.

**Removed 2026-12-18 at the owner's request:** the 155 line-only
pose-catalog stick-figure SVGs (ids 825–979) were deleted from data,
assets, gallery, filters and in-app credits. The 7 Seedfeeder
illustrations (ids 980–986) are complete illustrated characters, not
stick figures, and were restored the same day with source badges and a
«رسوم مكتملة (7)» gallery filter. Position library: **831**
(310 local + 514 SexPositions.Club + 7 Seedfeeder).

## Deeper Questions round 2026-12-18 — cmejo, PairClear, date-game

New game «أسئلة أعمق / Deeper Questions» `/night/deeper` (same game-card
design; 21 illustrated cards), 300 items in 4 source-labelled modes:

| Source | Licence (verified) | Added | Excluded |
|---|---|---:|---|
| [cmejo/question-game](https://github.com/cmejo/question-game) © 2025 Christopher Mejo | MIT | 124 questions (of 186; 52 duplicates in source) | 10 unsuitable (past-relationship pain, death, conspiracy, guaranteed-secret lie, nonsense) |
| [pairclear/couples-counseling-kit](https://github.com/pairclear/couples-counseling-kit) | CC BY 4.0, attribution to PairClear | 48 prompts from 7 homework worksheets | Practitioner templates, AI prompts, guide |
| [pairclear/relationship-questionnaires](https://github.com/pairclear/relationship-questionnaires) | Texts CC BY 4.0 — "Relationship questionnaires by PairClear, https://pairclear.com" | 47 check-in items | Post-breakup + situationship sets, safety items, phone-checking anxiety items |
| [andynadal/date-game](https://github.com/andynadal/date-game) | Apache-2.0 (appendix copyright placeholder; attributed to repo, changes indicated) | 81 at-home challenges (of 83) | 2 unsuitable; outdoor framing adapted to home |

Changes for all: Egyptian-Arabic translation and couples-at-home adaptation.

## Pile-Poil round 2026-12-18

New game «خمس مستويات / Pile-Poil» `/night/pile-poil` (same card design; 22
illustrated cards) from [MrDDream/Pile-Poil](https://github.com/MrDDream/Pile-Poil)
(MIT, Copyright (c) 2026 Dorian): **1,983 items** (1,908 questions + 75
challenges) across 5 levels, translated French → Egyptian Arabic/English,
guess-options preserved. Excluded 150 of 2,058 questions: alcohol/bar 13,
public/risky display 61, group/third-party 15, jealousy/pressure 13,
unsuitable 48. Source line in game + credits.

## Mechanics round 2026-12-18 — Ludo4Couples + intimacy-wheel

New game «طريق القرب وخطة الليلة» `/night/mechanics` (same card design; 23
illustrated cards). [Neuracal/Ludo4Couples](https://github.com/Neuracal/Ludo4Couples)
(MIT © 2026 Neuracal): 60 of 88 tasks kept (24 romantic / 18 hot / 18
after-hours), explicit wording softened, 28 excluded (graphic/repetitive,
oral-genital detail, penetration instruction, degrading, hygiene).
[gaohan9802/intimacy-wheel](https://github.com/gaohan9802/intimacy-wheel)
(MIT © 2026 gaohan9802): 49 of 50 options in 10 tonight-plan pools; bar
pick-up roleplay excluded. Translated Chinese → Egyptian Arabic/English;
source line per mode + credits.

## Truth packs round 2026-12-18 — TruthOrDare + party-game-sentences

New game «حزم الحقيقة والجرأة / Truth & Dare Packs» `/night/truth-packs`
(same card design; 24 illustrated cards), 1,850 cards:
[beatrizsaoliveira/TruthOrDare](https://github.com/beatrizsaoliveira/TruthOrDare)
(MIT © 2026 Beatriz Oliveira): 678 of 800 across 4 levels; excluded 122
(third-party 57, alcohol/shots 16, group/public 37, duplicates/QA 12).
[itsbrunodev/party-game-sentences](https://github.com/itsbrunodev/party-game-sentences)
(MIT © 2023 brunolepis): 1,172 truth/dare/NHIE/WYR; trivia excluded entirely
(CC BY-SA OpenTriviaQA origin); 28 party/alcohol/jealousy/group/malformed
excluded. Portuguese/English → Egyptian Arabic machine translation with
rule post-editing and automated QA; human Arabic review recommended.

## More-sources round 2026-12-18 — CoupleCards

New game «بطاقاتنا / Couple Cards» `/night/couple-cards` (same card design):
[nivaboaz/CoupleCards](https://github.com/nivaboaz/CoupleCards)
(MIT, Copyright (c) 2025 Michael Schwartz, `LICENSE.md` in repo): all 250
questions in 5 categories (Romance / Future / Personal / Fun / Deep, 50
each), translated into Egyptian Arabic, source line in game + credits.
Searched and not used this round: OperationAzura/questionServer (MIT, 260
generic relationship questions — theme-duplicative of existing packs),
lorenzoa7/couple-wheel (MIT — wheel mechanic already in app, no bundled
content), kraskoo/couple_cards (MIT code, copyrighted game artwork),
flirtyquizcontact-rgb/Couples-Dare and Lord-Coding/Dare-Me (MIT, no bundled
question content), seedocopzdare/Truth-or-dare (Unlicense, README only).

## Content cleanup 2026-12-18 — owner request

At the owner's request («اي حاجه فيها علاقة غير سوية او شذوذ احذفها»),
all content not representing a man-and-woman couple was removed:
84 SexPositions.Club positions (81 anal-tagged + Sex Slave, Submissive,
Master), 2 Seedfeeder illustrations (Anal-oral, Pegging), 45 truth-pack
cards (same-sex, swingers, anal, fisting, double penetration, BDSM/
fetish/humiliation, voyeurism/public sex, porn, stranger sex, cheating),
14 Pile-Poil domination/submission items, and 18 boundary items
(anal, restraints/ropes/tying, gag, clamps, spanking, whipping,
domination/submission). Position library: **745** (310 local + 430
SexPositions.Club + 5 Seedfeeder). Truth packs: 1805 cards; Pile-Poil:
1969 items; boundaries: 17 items + 12 check-ins.

### Correction 2026-12-18 — owner clarified scope

The owner clarified that only explicitly same-sex content or a woman
penetrating the man (pegging and equivalents) should be removed, and
nothing for any other reason. The cleanup above was therefore broader
than intended and was reverted except for two items that fall squarely
in the clarified categories: the Seedfeeder "Pegging" illustration
(woman penetrating the man) and one truth-pack card about kissing
someone of the same sex (beatriz-3-075). Restored: 84 SexPositions.Club
positions, the Seedfeeder "Anal-oral" illustration, 44 truth-pack
cards, 14 Pile-Poil items and 18 boundary items. Position library:
**830** (310 local + 514 SexPositions.Club + 6 Seedfeeder). Truth
packs: 1849 cards; Pile-Poil: 1983 items; boundaries: 35 items +
12 check-ins.
