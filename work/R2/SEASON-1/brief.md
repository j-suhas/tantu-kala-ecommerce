# Task brief: SEASON-1, season switch by data

- Requirement IDs: CMP-1..3 (assumption: the backlog maps no dedicated requirement; a "season switch" requirement should be written, see the hand-back gaps)
- Decisions: D-120 (Rakhi default; one data change switches), D-110, D-132, D-50 (sold-out last), D-114 (`[OWNER]` markers)
- Role: frontend + data   Release: R2   Risk: medium (home page and listing order)   Size: M
- Branch: `task/SEASON-1-season-switch`
- Depends on: L2-1 (campaign config and `campaign.ts`)

## Why

Rakhi is only the default. When the first non-Rakhi season is picked, the owner changes one value and the home page and shop follow. Pieces that do not fit the season need an honest state.

## What to produce

1. One setting, `activeSeason` (an occasion slug from `taxonomy.mjs`), in a config file the plan names (assumption: `src/config/campaigns.mjs` from L2-1). Default `raksha-bandhan`. An unknown slug fails the build.
2. A pure function in `src/lib/season.ts` giving a product's season state: `in-season`, `year-round`, `out-of-season`, derived from the existing occasion tags in `products.json`. No new product field unless the lead approves a contract change (own task, `types.ts`).
3. Home page: hero, featured grid and collection tiles follow the active season. `/shop/`: in-season pieces first, then year-round, then out-of-season; sold-out stays last (D-50). Counts come from data.
4. Out-of-season state: a plain-wording note on the card and product page that the piece is not for this festival. Still viewable (assumption: it informs, never blocks).
5. Changing `activeSeason` to another occasion that has products switches home and ordering; proven by a test using a fixture value.
6. A season with no products shows a fallback (everyday pieces), never an empty grid.

## Files

- Create: `src/lib/season.ts` (+ test), `e2e/season-1.spec.mjs`, `work/R2/SEASON-1/{plan.md,handoff.md}`
- Change: `src/pages/index.astro`, `src/components/home/*`, `src/pages/shop/index.astro`, `src/components/ProductCard.astro` (state note), the config file above
- Not to touch: `products.json`, `types.ts`, internals of `catalog.ts`/`filters.ts` (call them; a missing function goes back to the lead), `package.json`, `apps-script/*`

## Done means

- [ ] Standard checks pass (`build`, `test`, `check:*`, `check-pii`, `check-deps`); the spec passes on `android-small` and `iphone`.
- [ ] Default build: home and shop have the same content and order as R1 (Rakhi first), proven by a snapshot test.
- [ ] With `activeSeason` set to another valid occasion in a test build, home and listing order change and the out-of-season note appears on Rakhi-only pieces. One line changed, no other file.
- [ ] A season with 0 products shows the fallback, not an empty page.
- [ ] No horizontal scroll 320 to 768; tap targets >= 44 px; no hype words; no JavaScript added.

## Needs from the owner

- The first non-Rakhi season with its products, photos and copy: none exist (BACKLOG CONTENT-1 is blocked on OWN-VIDEO; D-120 says picked later). R2 proves the switch with a fixture and ships on Rakhi.
- Approval of the out-of-season wording, and whether out-of-season pieces stay orderable (assumption above).

## Estimate

Tokens (estimate, not measured): about 220k. Effort: medium. Reason: several pages touched but the logic is small and pure; the risk is regressions in home and listing order.
