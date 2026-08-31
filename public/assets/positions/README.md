# Position card artwork

Drop `.webp` files directly in this folder to add cards to the Position
Cards deck (`/night/positions`). Nothing else is required — the manifest
that powers the app is regenerated automatically on the next `dev` or
`build` run (see `scripts/generate-position-manifest.mjs` and
`docs/position-images.md` at the repo root).

## Naming convention

Only `.webp` files are expected, named as a **positive integer** with no
leading zeros, no prefix, and no suffix.

**Valid:**

- `1.webp`
- `2.webp`
- `150.webp`

**Invalid** (ignored by the generator, safely):

- `01-final.webp` — no leading zeros, no suffixes
- `position1.webp` — no prefix text
- `abc.webp` — must be numeric
- `0.webp` — must be a positive integer (starts at 1)

## Notes

- This folder may be empty — the app builds and runs fine with zero cards
  and shows a proper empty state instead of a broken image.
- Any non-matching file (`README.md`, `.DS_Store`, etc.) is ignored.
- Deleting a file removes that card from the deck on the next generated
  build/dev run.
- Do **not** add sample or placeholder intimate images to this repository.
  The project owner adds the real artwork directly.
