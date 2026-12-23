# L8-1 handoff: home, about, contact, 404

## Changed
- `src/pages/index.astro`, `about.astro`, `contact.astro`, `404.astro` now use `StoreLayout` (header, footer, breadcrumbs from F-4). Titles, descriptions, canonical, Open Graph and the home Organization JSON-LD are unchanged (spec checks them).
- New `src/components/home/`: `Hero`, `CollectionTiles`, `FeaturedGrid` (uses `ProductCard` untouched), `StoryBand`.
- `src/scripts/contact.ts`: the Copy button starts `hidden` and shows only when script and clipboard exist (no dead button without JS).
- Spec: `work/L8-1/l8-1-pages.spec.mjs` plus `playwright.l8-1.config.mjs` (the hook blocks `e2e/`; lead moves the spec to `e2e/` and drops the config). Helpers `measure.mjs`, `overflow.mjs`; screenshots in `work/L8-1/shots/`.

## Measured (computed, real pages, JavaScript off in the spec)
- Overflow 0 px on all four pages at 320, 360, 412, 768 and at 200% text. 200% is emulated by `html{font-size:200%}` at 360 px (all sizes are rem). Contact had 4 px overflow at 200% (email address); fixed.
- One h1 on every page. Smallest text 12 px (home, a ProductCard badge), 14 px elsewhere.
- Worst text contrast 4.68:1 (terracotta text on sand, About "Shop the pieces"); all others 5.48:1 or better. Focus ring is umber (ivory on the umber story band via the global `.on-dark` rule).
- Tap targets in main: no target under 44 px except ProductCard (below). Buttons 48 px.
- Left edges at 768 and 360: h1 16 px = footer 16 px on About, Contact, 404 (page column).
- Spec: 15 of 15 pass on `android-small` and `iphone`. `core-order` on android-small passes. Build, vitest (355) pass; `check:pii`, `check:deps` OK.

## Not mine, for the lead
- `check:seo` reports 2 errors: links to `/shop/` (home, about); expected until L1-1b. Spec lists `/shop/` as PENDING.
- ProductCard (L1-2): "Add" button 36 px high, product-name link 23 px high at 768 (spec skips `.add-to-cart`). Add also needs JS.
- `npm run test:uat` has 1 failing test, `tests/uat/fix1-data.test` ("Pastel' colours please" quote handling), in code I did not touch; not checked on `release/r1` itself.

## `[OWNER]` markers (D-114), one flag `SHOW_OWNER_MARKERS` in `index.astro`
1. Homepage shape (IN-34) and tagline wording (hero). 2. Collection names and which lead. 3. Which four products lead. 4. The story in her own words (story band).
Left out, no marker (not in D-114, no source): who makes the pieces, macramé, pipe cleaner, making time. About says only what the old page, footer and order rules say; "one knot at a time" is limited to crochet.

## Missing photos
- Jewellery and home decor tiles hidden (no photos, no products). Gifts & combos tile uses the Vitthal set photo (a real gifts-combos product). About "hands at work" photo: not shown.
- Missing pages: custom-order page does not exist, so custom CTAs go to WhatsApp; all collection tiles and "Shop" links go to `/shop/` until the type pages exist (then use `typePage()`).

## Rulings
- Used `StoreLayout` + scoped styles with own button classes (global `.btn` is Tailwind rounded-full).
- Contact/404/About side padding fixed at 16 px to match the footer; homepage sections use the global `.wrap` (24 px at 768).
- Dropped HowItWorks and the trust strip from home (not in the mockup).

## Lesson for the lead
Concept: a page that reuses shared parts is only as good as those parts, so measure the whole page, not just your sections. Check: the 768 left edge of header, content and footer, and 200% text on the longest unbroken string (an email). Mistakes made: the first spec failed on the card's Add button (not mine); my first screenshot showed blank images because lazy images had not loaded, so scroll before a full-page capture; the hook also blocks `e2e/` and redirects in shell commands.
