# Task brief: F-4, shared header, mobile menu and footer

- Requirement IDs: PG-1 (every page), NFR-2 (accessibility), NFR-9 (mobile quality bar)
- Decisions: D-60 ("Handmade in Delhi & Pune"), D-63 (mobile first), D-90, D-91 (one header on every page), D-105, D-112 (2 testers), D-114 (wordmark logo as an `[OWNER]` marker)
- Role: frontend (tk-frontend)   Release: R1   Risk: low   Size: M
- Branch: `task/F-4-header-footer` (created by the lead on top of the F-3 branch `task/F-3-lead`, which is in testing; first command `git switch task/F-4-header-footer`; F-3 is then merged first, so do not edit F-3 files: `tokens.css`, `fonts.css`, `BaseLayout.astro`, `tailwind.config.mjs`)
- Depends on: F-3 (on your branch: `tokens.css`, `fonts.css`, `BaseLayout.astro`, Tailwind names pointing at tokens)
- Files to create: `src/components/layout/SiteHeader.astro`, `SiteFooter.astro`, `Breadcrumbs.astro`, `src/layouts/StoreLayout.astro`, `work/F-4/*`
- Files to change: the v1 `src/components/Header.astro` and `Footer.astro` (turn them into thin wrappers around the new components so every existing page gets the new header and footer without editing the pages), `src/styles/global.css` only if a rule is needed
- Files NOT to touch: `src/pages/*` (unless a page imports Header or Footer directly in a way the wrapper cannot cover; then report first), `src/lib/*`, `apps-script/*`, `package.json` and the lockfile, `public/_headers`, `.claude/`, `.github/`
- Read only: `docs/design/mockups/patterns.html` (header, mobile menu, footer, breadcrumb patterns), `docs/design/mockups/homepage.html` (header and footer as drawn), `work/DZ-2b-lite/tests/look.md` (header and breadcrumb findings), `docs/v2/architecture/lld/LLD-02-COMPONENTS.md` sections 2 and 3, `src/config/site.mjs`, the current `Header.astro`, `Footer.astro`, and the cart badge script they use

## Why

D-91: one header on every page. Today the site has the V1 header. The page tasks (catalog, product, home) need the new header, menu and footer first, and the look tester found faults in the sheet's header that every page would copy.

## What to produce

1. `SiteHeader`: wordmark in Fraunces (marked `[OWNER]` in a code comment, not on the page, D-114), links Shop, About, Contact, cart link with the existing count badge. The mobile menu works with JavaScript off (a `<details>` element or equivalent), is keyboard operable, closes with Escape if it can without new JavaScript, and has a 44 px target for the button and every link. Header height 64 px.
2. Fix the faults the look tester found in the sheet's header: at 200% text the logo is cut to "Tantu" and the Menu button overlaps it (let the header wrap onto a second row or shrink the logo size by token, no overlap); the breadcrumb's separator must not sit alone on a new line at 360 px.
3. `SiteFooter`: "Handmade in Delhi & Pune" (D-60), contact links exactly as `site.mjs` has them today (nothing new), links only to pages that exist in the build, the payee note link only if its page exists.
4. `Breadcrumbs.astro` from the pattern.
5. `StoreLayout.astro`: BaseLayout plus SiteHeader, Breadcrumbs slot, `<main>`, SiteFooter (LLD-02 section 3). Do not switch pages to it yet unless that is free; the wrappers cover V1 pages.
6. `work/F-4/handoff.md` (what changed, counts, anything unexpected, "Lesson for the lead").

## Rules

- Zero new JavaScript beyond the existing cart badge script; respect reduced motion; focus ring visible (token).
- No invented facts or contact details. If something is missing, show nothing rather than a guess.
- Tokens only, no raw pixel leftovers from the sheet.
- If a hook blocks you, stop and quote the block.

## Acceptance criteria

- [ ] Every built page has exactly one header and one footer from the new components (a Grep over `dist` proves it).
- [ ] At 360 px with JavaScript off the menu opens and every link is reachable; tap targets at least 44 px; no horizontal scroll at 320, 360, 412, 768 (measure and give numbers).
- [ ] At 200% text the logo is not cut and nothing overlaps (give the check you ran).
- [ ] Cart badge still updates: the existing end-to-end order test passes.
- [ ] `npm run build`, `npm test`, `npm run test:uat`, `node scripts/ci/seo-lint.mjs`, `check-pii`, `check-deps` pass; no new dependency.
- [ ] Design gates (Floor, Reflex, Finish) answered in `work/F-4/design-gates.md` with the measured evidence.

## Out of scope

Page bodies, product cards, the logo file (a Fraunces wordmark stands in), search, announcement bar, any new page.
