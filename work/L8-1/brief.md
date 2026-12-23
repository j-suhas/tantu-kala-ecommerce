# Task brief: L8-1, home, about, contact and 404 in the new design

- Requirement IDs: PG-1, NFR-2, NFR-9; hard rule 5 (final total shown before ordering is untouched here)
- Decisions: D-60, D-105, D-110, D-112 (2 testers), D-114 (3 collections: one large tile, one hero button, products second; Fraunces wordmark; `[OWNER]` markers), D-107 (AI-background wording lives in the policies, not here)
- Role: frontend (tk-frontend)   Release: R1   Risk: low   Size: L
- Branch: `task/L8-1-home-pages` (created by the lead after F-4 and DZ-2c merge; first command `git switch task/L8-1-home-pages`)
- Depends on: F-3, F-4, DZ-2c (about, contact, 404 mockups) and `docs/design/mockups/homepage.html`
- Files to change: `src/pages/index.astro`, `about.astro`, `contact.astro`, `404.astro`
- Files to create: `src/components/home/Hero.astro`, `CollectionTiles.astro`, `StoryBand.astro`, `FeaturedGrid.astro`, `e2e/l8-1-pages.spec.mjs`, `work/L8-1/*`
- Files NOT to touch: `src/data/products.json`, `src/lib/*`, `src/config/*` (read), `shipping-returns.astro` (policies are L8-2), cart pages, `package.json`, `.claude/`, `.github/`
- Read first: the four mockups, `docs/truth/VOICE.md`, `src/config/site.mjs`, `src/config/collections.mjs` if it exists, `src/lib/urls.ts`, the current four pages (keep their SEO tags and structured data), `work/DZ-2b-lite/tests/look.md`

## What to produce

1. Home as in `homepage.html`: hero (one real photo, one button to the shop), three collection tiles (one large) linking to the type pages when they exist; where no photo exists (jewellery, decor) hide the tile rather than show a blank, and list the gap in the handoff; featured products second; short story band; footer from F-4.
2. About, Contact, 404 as drawn. Facts only from the files named in the DZ-2c handoff; unknown facts as `[OWNER]` markers shown only if the owner approved them for preview (D-114).
3. Keep every `<title>`, meta description, canonical, Open Graph and JSON-LD tag the pages have today (the SEO lint must still pass); add nothing invented.
4. One Playwright spec at 360 and 412 px: each page renders with JavaScript off, one `h1`, no horizontal scroll, tap targets at least 44 px, links resolve (no 404 inside the site).

## Rules

- Tokens only; real photos only; no invented facts, reviews or numbers; text 16 px or more for body, 12 px or more for labels; no JavaScript added.
- Take real screenshots at 360 px and READ them before you hand back.
- If a hook blocks you, stop and quote it.

## Acceptance criteria

- [ ] `npm run build`, `npm test`, `npm run test:uat`, `check:seo`, `check-pii`, `check-deps` pass; the new spec passes on `android-small` and `iphone`.
- [ ] Measured numbers at 320, 360, 412, 768 pasted; design gates with evidence in `work/L8-1/design-gates.md`; `handoff.md` lists every `[OWNER]` marker and every missing photo.

## Carried from the DZ-2c look test (lead ruling, 18 Dec)

- Header, menu and footer come from the built `StoreLayout`; never copy them from a mockup. `homepage.html` still has the old clipped-logo header and lone-slash breadcrumb: ignore those parts.
- At 768 px Contact and 404 align to the page column (same left edge as the header and footer), not a centred narrow column.
- About wording stays inside its sources: "one knot at a time" is not true for every craft; no "made after payment"; who makes the pieces, macramé, pipe cleaner and making time stay `[OWNER]` markers only if the owner asked for markers in preview (D-114), otherwise omit the sentence.
- No menu or footer link to a type with no pieces; the menu has three links (Shop, About, Contact), as built.
- Alt text uses no hype words (ticket 66).
