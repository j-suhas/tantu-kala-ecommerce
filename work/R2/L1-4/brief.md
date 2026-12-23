# Task brief: L1-4, collections

- Requirement IDs: CAT-8 (collections are saved tag queries in config; 2 to 3 at launch; adding a product never edits collections); LLD-01 R-4 (material served by collection pages such as `/collections/macrame/`)
- Decisions: D-110 (moved from R1 to R2), D-54, D-50 (sold-out last)
- Role: data + frontend   Release: R2   Risk: low   Size: S
- Branch: `task/L1-4-collections`
- Depends on: F-2 (merged in R1), L1-1a (`catalog.ts`, `filters.ts`)

## Why

Material searches ("macrame gifts") need a page, and the owner wants curated groups without editing products one by one.

## What to produce

1. `src/config/collections.mjs`: each collection is `{ slug, label, intro, query }` where `query` uses existing tag fields only (type, occasion, material tag if one exists in the data; verify which tags exist in `products.json` before choosing). Validated at build: unique slugs, query matches at least 1 visible product, labels from the config (no invented labels).
2. `/collections/<slug>/` pages (from `urls.ts` helpers; if a helper is missing, stop and report) listing matches, sold-out last, canonical to itself, in the sitemap (via L7-1 if merged first).
3. Home `CollectionTiles.astro` reads this config instead of any hard-coded list (check what it does today).
4. A test that adding a product with matching tags makes it appear with no config edit (fixture), and that a collection with zero matches fails the build.
5. Open question to settle in the plan, not guess: which materials get a page. LLD-01 R-4 left it open (macramé only, or crochet and pipe cleaner too).

## Files

- Create: `src/config/collections.mjs`, `src/pages/collections/[slug].astro`, `e2e/l1-4-collections.spec.mjs`, `work/R2/L1-4/{plan.md,handoff.md}`
- Change: `src/components/home/CollectionTiles.astro`, `src/lib/urls.ts` only if the lead approves
- Not to touch: `products.json`, `types.ts`, `package.json`, `apps-script/*`, `.claude/`, `.github/`

## Done means

- [ ] Standard checks pass (`build`, `test`, `check:urls`, `check:seo`, `check:content`, `check-pii`, `check-deps`); the spec passes on `android-small` and `iphone`.
- [ ] Each collection page lists exactly the products its query matches, count taken from data (numbers pasted).
- [ ] No horizontal scroll 320 to 768; tap targets >= 44 px; page works with JavaScript off and ships no JavaScript.
- [ ] Collection names are only ones the owner approved; others carry `[OWNER]` markers or are not built.

## Needs from the owner

- Which 2 to 3 collections and their names (none approved; "macrame" is only the example in LLD-01 R-4), and a one-line intro for each. If none arrive, the task ships the mechanism with the data-supported collections marked `[OWNER]` (D-114), assumption.
- Photos: none needed; uses existing product photos.

## Estimate

Tokens (estimate, not measured): about 130k. Effort: low. Reason: reuses `catalog.ts` and the shop page pattern; the config is small.
