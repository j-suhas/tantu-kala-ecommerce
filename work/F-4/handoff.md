# Handoff: F-4 header, menu, footer

## What changed
- New: `src/components/layout/SiteHeader.astro`, `SiteFooter.astro`, `Breadcrumbs.astro`, `src/layouts/StoreLayout.astro` (BaseLayout plus a `crumbs` prop).
- `Header.astro` and `Footer.astro` are now thin wrappers (Header keeps the existing CutoffBanner above the new header), so all 32 built pages have the new parts with no page edits.
- Cart badge script moved into SiteHeader; ids `#cart-link`, `#cart-count` and the aria-label text are unchanged. It now only toggles the `hidden` attribute.
- Extra files: `work/F-4/measure.mjs`, `overflow.mjs`, `shots/`, `design-gates.md`.

## Numbers
- 32 pages: 1 `<header>` and 1 `<footer>` each (Grep over `dist`).
- 320/360/412/768, JS off, 7 pages: no sideways scroll, menu opens, 0 targets under 44 px, header 64 px.
- 200% (CSS zoom 2): logo not cut, no overlap, one row, no overflow.
- Checks: build ok; vitest 318 passed; test:uat 39 pass, 0 fail, 2 todo (existing); seo-lint 0 errors, 1 warning (title 61 chars, existing); check-pii and check-deps OK; `core-order.spec.mjs` android-small passed; DEV-1, DEV-10..13, LOOK-4 passed.

## Unexpected
- `e2e/fix1-device.spec.mjs` DEV-3 for `/` and a product page is marked `test.fail` with the reason "header nav and cart link wider". It still fails, but the overflow now comes from page bodies (product card and Add button, measured), not the header. Outside my files; the page tasks should fix it, then remove the `test.fail`.
- Menu is a `<details>` at every width (no inline desktop nav), as in the mockup. Menu links: Shop (`/`), About, Contact. Shipping & Returns is in the footer only.
- Escape does not close the menu (needs JavaScript).

## Not seen
Real phone, screen reader, hover states, the menu on a desktop-wide window.

## Lesson for the lead
Concept: a zero-JS menu has limits (no Escape, no outside tap), so decide up front what to accept. What to check: "200% text" can be emulated two ways (root font size, or zoom); only zoom moved the px-sized header, so test both and name which one you used. Mistake caught: an old `test.fail` can hide a different cause; after fixing the header I measured which element still overflowed instead of assuming it was fixed.
