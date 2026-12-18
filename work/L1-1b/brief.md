# Task brief: L1-1b, shop pages and the filter island

- Requirement IDs: CAT-2, CAT-2a, CAT-2b, CX-4 (the six cases), NFR-2, NFR-9
- Decisions: D-50 (sold-out last), D-54, D-105, D-110, D-111 (Preact), D-112 (2 testers: device, look); LLD-03 owner choices F-1, F-2, F-3, F-5 deferred (no dead-end event in R1), F-6
- Role: frontend (tk-frontend)   Release: R1   Risk: low   Size: L
- Branch: `task/L1-1b-shop-pages` (created by the lead after L1-1a, F-4 and DZ-2c merge; first command `git switch task/L1-1b-shop-pages`)
- Depends on: L1-1a (`src/lib/catalog.ts`, `filters.ts`, merged), F-3, F-4, PREACT-1, DZ-2c (the shop mockup `docs/design/mockups/catalog-nav.html`)
- Files to create: `src/pages/shop/index.astro`, `src/pages/shop/[type].astro`, `src/pages/occasions/[occasion].astro`, `src/components/shop/FilterBar.tsx` (the Preact island), `src/components/shop/ChipLink.astro`, `src/components/shop/EmptyState.astro`, `e2e/l1-1b-shop.spec.mjs`, `work/L1-1b/*`
- Files to change: `src/components/ProductCard.astro` (data attributes from LLD-03 section 4 item 2, new look from the mockup), `src/config/redirects.mjs` only if `check:urls` demands it
- Files NOT to touch: `src/lib/catalog.ts`, `filters.ts`, `urls.ts` (read and use them; a bug in them goes back to the lead), `src/data/products.json`, `package.json`, `apps-script/*`, `public/_headers`, `.claude/`, `.github/`
- Read first: `docs/design/mockups/catalog-nav.html`, `LLD-03-FILTERS.md` sections 3 to 5 and 8, `LLD-01-ROUTES.md` section 5 (URLs), `src/lib/urls.ts`, `work/ADR-007` handoff and `docs/v2/architecture/adr/ADR-007-preact-islands.md` (hydration rule `client:idle`), `work/L1-1a/handoff.md`

## What to produce

1. `/shop/` lists every visible product (hidden excluded, sold-out last) as HTML in featured order, filter chips as plain links to the landing pages so it works with JavaScript off; `/shop/<type>/` for each type with at least one visible product; `/occasions/<occasion>/` for each occasion, with the "Also good for" group. Pages and canonical URLs from `urls.ts`; only types and occasions from `taxonomy.mjs`.
2. `FilterBar` Preact island with `client:idle`: reads the cards' data attributes, calls the L1-1a functions, hides cards with the `hidden` attribute, re-orders real DOM nodes for sorting, announces "12 pieces" in a polite live region, reads and writes the URL through `urls.ts` (`shop()`, `parseShopQuery()`) so back and forward work, dimmed zero-count chips with a short reason on tap, empty state per CAT-2b. A choice outside the page's scope navigates to the right URL (LLD-03 section 4 item 5).
3. Every one of the six CX-4 cases must hold in the built pages: add a Playwright check for each against the real 26 products (counts: rakhis 26, jewellery 6, gifts-combos 3, raksha-bandhan 26).
4. Island JavaScript size: report the gzip size of the built island chunk plus Preact; budget 15 KB gzip for the island and 4 KB for Preact (assumption: stay under these; report the real numbers and flag if over).
5. `work/L1-1b/design-gates.md` and `handoff.md`; screenshots at 360 read by you.

## Rules

- Zero JavaScript on pages that have no island; only `/shop/` and the type and occasion pages carry `FilterBar`. Respect reduced motion. Chips at least 44 px tall.
- No filtering logic in the island: call the L1-1a functions only. If one is missing or wrong, stop and report.
- Tokens only. Real photos only. No invented counts: counts come from data.
- If a hook blocks you, stop and quote it.

## Acceptance criteria

- [ ] `npm run build`, `npm test`, `npm run test:uat`, `check:urls`, `check:seo`, `check:content`, `check-pii`, `check-deps` pass; the new spec passes on `android-small` and `iphone`.
- [ ] With JavaScript off all pages list the right products and chips are working links.
- [ ] With JavaScript on: chips filter, counts update, URL changes, Back restores, live region says the count, a dimmed chip explains itself, empty state appears for an old URL with an impossible combination.
- [ ] No horizontal scroll at 320 to 768; tap targets at least 44 px (numbers pasted); island size reported.

## Carried from the DZ-2c look test (lead ruling, 18 Dec)

- Header, menu and footer come from the built `StoreLayout`; never copy them from a mockup. Use `Breadcrumbs.astro` and check the breadcrumb at 360 px on the real page.
- Do not copy the mockup's sample-state markup: no duplicate ids (`ft`, `fo`, `sort` appeared three times), no jump from h1 to h3, and no button that removes a filter and gives 0 pieces (show only removal buttons with a count above 0).
- No link to a type with no visible piece (`home-decor`, `car-decor`, `office-decor` have none today) in chips that lead nowhere: the type chips follow the data (a chip with 0 pieces is dimmed with its reason, as the mockup shows; no landing page is built for a type without pieces).
- Type labels other than Rakhis, Jewellery and Gifts & combos and the four occasion labels are unapproved: show them only where the data has pieces, and keep an `[OWNER]` marker only if the owner asked for markers in preview (D-114).
- "Newest" sort is offered only when some product has `addedOn` (none has today); use `canSortNew` from `filters.ts`.
- Alt text from `products.json` descriptions uses no hype words (six descriptions are being reworded, ticket 66): write plain alt text from the product name and type.
- Real production fonts differ from the fallback fonts the mockup was measured with: re-measure widths on the built page.
