# Task brief: L1-1a, catalog and filter logic (pure functions)

- Requirement IDs: CAT-2, CAT-2a, CAT-2b, CX-4 (the six "disappearing product" cases), CAT-1 (tags)
- Decisions: D-50 (sold-out last in every sort), D-54, D-58, D-112; LLD-03 owner choices F-1, F-2, F-3, F-6 (recommendations accepted by the owner)
- Role: data (tk-data)   Release: R1   Risk: low (no money, no customer data)   Size: M
- Branch: `task/L1-1a-catalog-filters` (created by the lead; run only `git switch task/L1-1a-catalog-filters`)
- Part of L1-1 (catalog page with filters). L1-1b (pages and the Preact island) uses these functions and starts after this merges.
- Files to create: `src/lib/catalog.ts`, `src/lib/filters.ts`, `tests/unit/catalog.test.ts`, `tests/unit/filters.test.ts`, `tests/fixtures/catalog-fixture.json` (or the folder the existing unit tests use for fixtures; look first), `work/L1-1a/handoff.md`
- Files NOT to touch: `src/pages/*`, `src/components/*`, `src/data/products.json`, `src/config/*`, `src/lib/urls.ts` and `content.ts` (read them; reuse their types and helpers, do not change them), `package.json`, `apps-script/*`, `.claude/`, `.github/`
- Read first: `docs/v2/architecture/lld/LLD-03-FILTERS.md` sections 1 to 3 and 8, `src/lib/urls.ts` (`ShopState`, `Sort`, `SiteIndex`, `shop`, `parseShopQuery`), `src/lib/types.ts` (`Product`), `src/lib/pricing.ts`, `src/config/taxonomy.mjs`

## What to build

1. `src/lib/catalog.ts`: `buildCatalog(products, taxonomy)` returns the visible set as `ProductSummary[]` exactly as LLD-03 section 2 lists (slug, name, image, price, payable via `pricing.ts`, `types[]` with the first as primary, `occasions[]`, `anyOccasion`, `materials[]`, `status`, `featured` position, `addedOn`). Hidden products are excluded; sold-out ones stay (CX-4 case 5). Accept the legacy statuses `made_to_order` and `sold_out` the same way the existing code does (read `types.ts`).
2. `src/lib/filters.ts`, pure functions, no DOM: `matchProduct(p, state)`, `applyFilters(catalog, state)` (match, then sort), `chipCounts(catalog, state)` (type and occasion counts exactly as LLD-03 section 3), `sortProducts(list, sort)` (featured, price-asc by `payable`, price-desc, new; the `new` option is offered only when some product has a date; sold-out last in every sort; stable; ties keep featured order), `groupForOccasion(results, state)` (occasion-tagged first, then the "also good for" group of `occasion:any` pieces), `emptyState(state, catalog)` (one suggestion per active filter with the count you would get by removing it, plus "clear all" and a custom-order flag), and `isChipDisabled`. Use `ShopState` from `urls.ts` as the state type.
3. Unit tests (Vitest) on a fixture catalog with at least: a product tagged Diwali and Navratri; an `occasion:any` product; a sold-out product; a hidden product; a product with no occasion tag; two types and two occasions. Assert each CX-4 case 1 to 5, the counts, sort order with sold-out last in all four sorts, the empty state, URL round trips through `shop()` and `parseShopQuery()`, and one test on the REAL `products.json` (26 products: type `rakhis` count 26, `jewellery` 6, `gifts-combos` 3, occasion `raksha-bandhan` 26).

## Rules

- TDD: write each test first and watch it fail (the `tdd` skill). No new dependency. TypeScript strict.
- Pure functions only; the island will call them in the browser, so no Node-only imports in these two files.
- If LLD-03 and `urls.ts` disagree, follow `urls.ts` (merged, tested) and write the difference into `work/L1-1a/handoff.md`.
- If a hook blocks you, stop and quote the block.

## Acceptance criteria

- [ ] `npm test` passes with the new tests; each test was seen failing before the code existed (say how).
- [ ] The six CX-4 cases each have a named test.
- [ ] Real-data test passes with the counts above.
- [ ] `npm run build`, `check-deps`, `check-pii`, `check-scope` pass; no new dependency; no file outside the list changed (`git diff --stat`).
- [ ] `work/L1-1a/handoff.md` with what was built, counts, disagreements found, "Lesson for the lead".
