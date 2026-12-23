# Handoff: L1-1a, catalog and filter logic

Branch `task/L1-1a-catalog-filters`. Not pushed, no PR.

## What was built

- `src/lib/catalog.ts`: `buildCatalog(products, taxonomy)` returns `ProductSummary[]`. It drops hidden products and keeps sold-out ones. It reads `type:`, `occasion:` and `material:` tags, sets `anyOccasion` for `occasion:any`, computes `payable` through `pricing.ts`, and sets `featured` to the position in the file.
- `src/lib/filters.ts`: `matchProduct`, `applyFilters`, `sortProducts`, `canSortNew`, `chipCounts` (optional third argument lists the taxonomy slugs so empty chips get a 0), `isChipDisabled`, `groupForOccasion`, `emptyState`. Only types are imported, so the island pulls in nothing extra.
- Tests: `tests/unit/catalog.test.ts` (10), `tests/unit/filters.test.ts` (27), fixture `tests/fixtures/catalog-fixture.json` (8 products: Diwali plus Navratri, `occasion:any`, sold-out, hidden, no occasion, 3 types, 3 occasions). The folder `tests/fixtures/` did not exist; I created it.

## Checks (real output)

- `npx vitest run tests/unit`: 6 files, 114 tests pass. Full `npm test`: 18 files, 355 tests pass; UAT 41 tests (39 pass, 2 todo that already existed).
- `npm run build` passes (32 pages). `check:deps`, `check:pii`, `check:scope` pass. `tsc --strict` on the two new files shows no error in them (its only error is `import.meta.env` in the existing `products.ts`, because I ran tsc outside Astro).
- Test-first: `catalog.test.ts` and `filters.test.ts` were each run before the source file existed and failed with "Failed to load url ../../src/lib/catalog" and "...filters". Both then passed on the first run after the code was written.
- CX-4 cases 1 to 6 each have a named test ("case 1" to "case 6" in `filters.test.ts`). Real data: rakhis 26, jewellery 6, gifts-combos 3, raksha-bandhan 26.

## Disagreements and rulings

- LLD-03 section 2 lists statuses as `made_to_order` and `sold_out`; `types.ts` (v2) uses `made-to-order` and `sold-out`. Ruling: `ProductSummary.status` uses the hyphen form. Both spellings are accepted on input. Cost if wrong: one rename in the island.
- LLD-03 and `urls.ts` do not disagree on `ShopState`, `Sort` or the query form. The URL round trip test passes for four states.
- `ProductSummary.types` and `occasions` keep only slugs in the taxonomy. LLD-03 says an unknown tag fails the build; that is the validation task (F-2), not this one. A product with a wrong type tag stays in the unfiltered list.
- A missing or non-positive price makes the product sold-out at price 0, like `products.ts`.
- CX-4 case 6 (published but not visible) is mostly a publish-step feature; the test proves the part this code owns, that a new entry appears with no other change.

## Hook blocks

- First `git switch` failed once with "already used by worktree ... r1-verify"; that was a git message, not a hook, and the same command worked on retry.
- One Bash call with `2>/dev/null` was blocked by guard-bash ("shell commands may not change protected files"); I reran without a redirect.

## Lesson for the lead

Concept: counting for chips uses the other group's filter only (what you would get if you tapped it), not the full result. Check: the counts test with a type chosen and an occasion chosen, as the numbers differ from the result size. Mistake to avoid: one filter group combining with AND, which made products "disappear" in the old site. Also note: in a fresh worktree, a branch can look locked by another worktree; retry before escalating.
