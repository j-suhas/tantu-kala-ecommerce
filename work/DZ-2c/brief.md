# Task brief: DZ-2c, redraw the catalog, about, contact and 404 mockups

- Requirement IDs: CAT-2, CAT-2a, CAT-2b (filter chips, counts, dimmed chips, empty state), PG-1, NFR-2, NFR-9
- Decisions: D-90, D-105, D-110, D-112 (one look tester), D-114, the 16 px / 12 px text rule in `work/DZ-2b-lite/verify.md`
- Role: design (tk-design)   Release: R1   Risk: low (mockup files only)   Size: M
- Branch: `task/DZ-2c-redraw` (created by the lead; first command `git switch task/DZ-2c-redraw`)
- Files to change: `docs/design/mockups/catalog-nav.html` (becomes the shop listing; keep the file name so links in docs still resolve, rename it only if you update every reference you find with Grep), `about.html`, `contact.html`, `404.html`; `docs/design/mockups/patterns.html` ONLY to fix the shared header faults below and add the patterns the four pages need
- Files to create: `work/DZ-2c/design-gates.md`, `work/DZ-2c/handoff.md`, `work/DZ-2c/measure.mjs` (reuse `work/DZ-2b-lite/measure.mjs`)
- Files NOT to touch: `src/`, `docs/design/mockups/homepage.html`, `product-detail.html` (done), everything else
- Read first: `docs/truth/DESIGN.md`, `docs/truth/VOICE.md`, `docs/design/mockups/patterns.html`, `homepage.html` and `product-detail.html` (the approved style), `work/DZ-2b-lite/tests/look.md`, `work/DZ-2b-lite/design-gates.md`, `docs/v2/architecture/lld/LLD-03-FILTERS.md` section 3 and 4, the four current mockups, `src/pages/about.astro`, `contact.astro`, `404.astro` for real wording, `src/data/products.json` for real names, prices, images

## What to produce

1. **Shop listing** (`catalog-nav.html`): header, page title, filter bar (type chips and occasion chips with counts; a dimmed zero-count chip with its reason; a sort control; "Showing 26 pieces" live line), the card grid (real products and photos, sold-out last), the empty state (CAT-2b: message, one button per active filter, clear all, custom order link), the "Also good for" group. Chips are plain links first (they work without JavaScript). Only real types and occasions from `src/config/taxonomy.mjs`; the three labels not yet approved by the owner show an `[OWNER]` marker.
2. **About**: story, the three crafts (crochet, macramé, pipe cleaner), made-to-order process, one making photo. Use only facts present in the current About page, `docs/truth/PRODUCT.md` and the decisions log; everything else is an `[OWNER]` marker. No invented founder story, years, numbers, awards.
3. **Contact**: the contact methods exactly as `src/config/site.mjs` has them (no new handles or numbers), a response-time line only if config has one, a custom-order link.
4. **404**: short, kind, three links (Shop, Custom order, Home). No joke that blames the visitor.
5. **Fix the shared header in `patterns.html`**: at 200% text the logo is cut and the menu button overlaps it (let the header wrap or scale by token), breadcrumb separator never sits alone on a line at 360 px; then use that header on all four pages.

## Rules

- Mobile first (320, 360, 412, 768). Body text and inputs 16 px or more, labels 12 px or more. Tap targets at least 44 px. Real photos only, from `public/images/`; if a page needs a photo that does not exist, draw a clearly marked empty frame and say so, never an AI picture or a stock photo.
- No invented facts, reviews, numbers. Banned phrases list: `docs/v2/product/briefs/DZ-2b.md`.
- Run `design-gates` (Floor, Reflex, Finish) with measured evidence; measure at 320, 360, 412, 768 and with all text doubled (emulate 200%); read your own screenshots.
- No `src/` change. If a hook blocks you, stop and quote it.

## Acceptance criteria

- [ ] Four mockups open from disk and look like one family with homepage and product-detail.
- [ ] No horizontal scroll at 320 to 768, 0 tap targets under 44 px, 0 broken images (numbers pasted).
- [ ] Header at 200% text: nothing cut, nothing overlapping (screenshot path).
- [ ] Every `[OWNER]` marker is listed in `handoff.md`; every fact is traceable to a file.
- [ ] `design-gates.md` complete; `prose-lint` 0 errors on all written text.
