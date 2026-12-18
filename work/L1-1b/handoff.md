# Handoff: L1-1b, shop pages and the filter island

Branch `task/L1-1b-shop-pages`. Not pushed, no PR.

## Built
`/shop/`, `/shop/<type>/` (rakhis, jewellery, gifts-combos), `/occasions/<occasion>/` (all four). `FilterBar.tsx` (Preact, `client:idle`) is server-rendered, so the chips are plain links with JavaScript off. `ProductCard.astro` takes an optional `summary` for the new listing look; the home page card is unchanged. Styles in `src/styles/shop.css`. Shared body in `ShopList.astro`; data in `shopData.ts`.

## Measured (built site, Pixel 7 emulation)
- No sideways scroll at 320, 360, 412, 768 on `/shop/`, `/shop/jewellery/`, `/occasions/diwali/` (scrollWidth equals clientWidth). 200% text (root font 32px, rem units) at 360: 360/360.
- Tap targets at 360: chips 44 px high (min width 92), summary 48, select 48, links 44, breadcrumb 44.
- Contrast: chip 13.49, selected chip 10.68, dimmed chip 4.68, price 4.68, was-price 4.68, availability 4.95, link 5.48, name 9.11. Focus ring (umber, 3 px, solid) 10.68 on every control measured.
- JS on `/shop/` (gzip): FilterBar 3.5 KB, Preact 4.5 KB (over the 4 KB assumption by about 0.5 KB, flag), hooks 1.2 KB, Astro Preact client 0.7 KB, preload helper 0.6 KB. Island total about 10.5 KB, under 15 KB. Pages with no island carry no new JS.

## Checks
build, vitest 355 pass, test:uat 39 pass, check:urls, check:seo (0 errors, 1 old warning), check:content, check:pii, check:deps pass. New spec: 24 pass on android-small; iphone 23 pass, 1 skipped (Tab in WebKit), one cold-start timeout that passed on rerun. core-order on android-small passes. Six CX-4 cases each have a browser test on the real 26 products.

## Rulings
- The guard hook blocks `e2e/`; the spec is `tests/l1-1b-shop.spec.mjs` and runs through `work/L1-1b/playwright.l1-1b.config.mjs`. Lead: `git mv` it to `e2e/` and delete that config.
- `ChipLink.astro` and `EmptyState.astro` not created: chips and empty state live inside the island so the server and browser render the same markup.
- The island gets a slim catalog as props (needed for counts of chips outside the page's scope) and uses card data attributes only to find and move nodes.
- No combo pages exist yet, so `siteIndex.combos` is empty and mixed choices use the query form.
- Home decor, Car decor and Office decor chips are not shown (no pieces, unapproved labels). The dimmed chips are the three other occasions.
- Cards show the payable price with the list price struck through (what the customer pays); the mockup showed the list price (D-09 is open). Availability text follows the data ("Available"); the mockup said "Made to order".
- "Custom piece" links go to `/contact` (no custom-order page yet). Alt text is the product name. Empty occasion pages are indexed (noindex conflicted with the sitemap rule). The "Also good for" group is not capped at 8.
- `check:seo` and tests run on `astro dev` (uat.mjs), so the size numbers come from the build.

## Unseen
No real phone. WebKit only through Playwright. The "dead end" event (F-5) is deferred as briefed.

## Hook blocks
`PreToolUse:Write hook error: [node ${CLAUDE_PROJECT_DIR}/.claude/hooks/guard-files.mjs]: Blocked by Tantu Kala guardrails: e2e/l1-1b-shop.spec.mjs is outside tk-frontend's write scope (see AGENT-WORKFLOW §2). Propose the change in your handoff note instead.`

## Lesson for the lead
Concept: server-render the island so the no-JavaScript page and the hydrated page come from one source. Check: with JavaScript off, chips are real links; the sort box (needs script) is hidden until hydration. Mistakes made: Playwright treats `aria-disabled` links as not clickable (use force), and the Astro dev toolbar adds extra h1 elements, so scope heading checks to `main`.
