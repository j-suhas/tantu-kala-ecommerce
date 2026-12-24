# Handoff, SEASON-1 part A (data and logic)

## Branch: read this first

The guard refused `git switch -c task/SEASON-1-a-data release/launch`, so the commits are on `worktree-agent-a503abf65edfe5ed9`. That branch also holds the unmerged PB-1 commits (up to `a8d661c`). Do not merge it as it is: cherry-pick the SEASON-1 commits (everything after `a8d661c`) onto a branch from `release/launch`.

A dry run of the part A commit on `release/launch` (7e3cf21) conflicts in two files, because their surroundings come from PB-1. Both changes are pure additions:

- `scripts/validate-content.mjs`: put the two lines `const { seasonErrors } ...` and `errors = errors.concat(await seasonErrors(...))` just above `const failures = ...`.
- `tests/unit/content-build.test.ts`: put the two new lines just above `writeFileSync(at('src/config/campaigns.mjs'), campaigns);`.

If PB-1 merges into `release/launch` first, the cherry-pick should apply as it is. The test results below are from this branch, with PB-1 in it.

Results: build exit 0; vitest 80 files, 3439 passed, 1 todo; test:uat 88 passed, 0 failed, 12 todo; check:urls, csp, seo, deps, pii, content, scope, ui all exit 0.

## Order rule

"Featured": sold-out pieces last of the whole list. Above them: in season, then year-round, then out of season. Inside each group, the order in the product file. Price and newest sorting are unchanged.

In season: tagged `occasion:<activeSeason>`. Year-round: tagged `occasion:any`, or no occasion tag. Out of season: everything else.

## What part B uses

Config: `activeSeason`, `SEASON_HOMES` from `src/config/seasons.mjs`. Logic: `src/lib/season.ts`.

| Function | Example (made-up products) |
|---|---|
| `homeChoices(catalog, activeSeason, SEASON_HOMES)` | `{ hero: { slug: 'blue-thing', alt: 'A blue thing' }, featured: ['red-thing'] }`, or `{ hero: null, featured: [] }` |
| `withSeasonRank(catalog, activeSeason)` | adds `seasonRank` 0, 1 or 2; then `applyFilters(ranked, emptyBase)` is already in season order |
| `seasonOrder(catalog, activeSeason)` | the whole list in "Featured" order |
| `seasonNote(product, activeSeason, taxonomy.occasions)` | `'Made for Diwali'` for an out-of-season piece, otherwise `null` |
| `seasonStanding(product, activeSeason)` | `'in-season'`, `'year-round'` or `'out-of-season'` |

For part B:

- Test that the page and the browser filter give the same order through `slim`, with made-up products of three standings. No test of part A proves it (review, point 4).
- `slim` in `src/components/shop/shopData.ts` picks its fields by name: add `seasonRank`, or the filter script re-sorts into data order. `ShopList` is shared by shop, type and occasion pages, so give each page and its island the same ranking.
- `FeaturedGrid` has the heading "Rakhis" and the link "See all rakhis" written in. `Hero` needs a case for `hero: null`.
- Tiles: `tiles.ts` prefers two named photos, so passing it the season order changes little.

## With today's data

`npx vite-node work/SEASON-1/parity.mjs`: shop order and tiles are as today. All 26 visible pieces are Rakhi-only, so for Ganesh Chaturthi, Navratri or Diwali the home page shows the first four orderable pieces, the shop order does not change and all 26 carry the note. The acceptance line "changing only `activeSeason` changes home and shop order" (for the shop) can be shown with fixtures, not with this catalogue.

## Season and festivals

They are separate. The festival banner follows the dates in `campaigns.mjs`; the home page and shop order follow `activeSeason`. No check compares them: with a Diwali festival running and `activeSeason = 'raksha-bandhan'`, the banner says Diwali while Rakhis lead the page (and, after part B, a Diwali-only piece would carry "Made for Diwali" during Diwali).

## For docs/v2/guides/ADD-CONTENT.md

To change the season customers land on, open `src/config/seasons.mjs` and change `activeSeason` to `raksha-bandhan`, `ganesh-chaturthi`, `navratri` or `diwali`. To choose the home page photo and pieces yourself, add an entry for that season in `SEASON_HOMES`; without one the shop picks them. Before you hide a product, remove it from `SEASON_HOMES`, or the check stops the publish and names it.

## Later

- A build notice when a running festival and `activeSeason` differ.

## Lesson for the lead

- Concept: keep the season as a separate rank next to the data position. Overwriting the position would also have changed how equal prices sort.
- Check: before a worker starts, look at what commit its worktree is on. This one was not on `release/launch`.
- Mistake: my first setup command chained the branch switch with the install, so the refusal stopped the install too.
