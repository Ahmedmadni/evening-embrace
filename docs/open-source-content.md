# Open-source content pack — sources & licences

Added 2026-12-17 in `src/lib/game/openSourcePack.ts` (50 dare/position/role/
prop/touch/aftercare cards + 18 truth questions, Arabic + English), wired into
`allDares()` and `allTruthQuestions()` so the existing games pick them up.

## Sources actually used

| Source | Licence | What was taken |
| --- | --- | --- |
| [Chrisbetheking/couple-stark](https://github.com/Chrisbetheking/couple-stark) — "Couple Spark", Copyright (c) 2026 Couple Spark Contributors | MIT (verified in repo `LICENSE`) | Card ideas for pose, role-play, props, aftercare, kiss/touch and truth prompts, translated into Egyptian Arabic and adapted to AFTER HOURS card shapes. |
| [davenport22/deep-talk-couples](https://github.com/davenport22/deep-talk-couples), Copyright (c) 2026 David Davenport + contributors | MIT (verified in repo `LICENSE`) | Deep-talk truth-question themes, translated and adapted. |

Named position challenges (classic, spooning, riding, from behind, chair,
side scissors, …) are original Arabic guidance written for this app around
generic position names.

## Sources checked and deliberately NOT used for images

| Source | Licence | Why not used |
| --- | --- | --- |
| [raminr77/random-sex-position](https://github.com/raminr77/random-sex-position) | MIT code | Its 515 position images/data are scraped from sexpositions.club (`originalSrc` URLs in `data/data.json`); the artwork licence could not be verified, so no images or descriptions were copied. |
| [NXConner/ex-pose-positions](https://github.com/NXConner/ex-pose-positions) | MIT code (same Ramin copyright) | Same scraped image set as above; not copied. |
| [alexanushko/PositionGenerator](https://github.com/alexanushko/PositionGenerator) | No licence file | No reuse permission; nothing taken. |

The app already ships 311 position images under `public/assets/positions/`;
no third-party images were added in this change.
