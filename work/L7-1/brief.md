# Task brief: L7-1, social previews, sitemap, structured data, UTM capture

- Requirement IDs: RCH-3, RCH-4, NFR-7, SEO-4 (BACKLOG row), LLD-01 tracking-parameter rules
- Decisions: D-110 (moved from R1 to R2), D-132, D-107 (AI-background wording is a policy-page matter, never on an image)
- Role: frontend   Release: R2   Risk: medium (public search and share surface; money shown as price in markup)   Size: M
- Branch: `task/L7-1-seo-wiring`
- Depends on: F-4 (merged). Starting state: `src/components/Seo.astro` and `src/pages/robots.txt.ts` exist; `src/scripts/site.ts` already holds first-touch code (v1 behaviour). Read what they do before changing anything; I did not verify what is already complete.

## Why

A shared product link must show the product's photo, name and price in WhatsApp and Instagram. Search engines need a sitemap and structured data. Every visit must record where it came from, for the video links (VIDEO-1).

## What to produce

1. Open Graph and Twitter tags on every page; product pages carry image (1200x630), title, and price in INR from the pricing data (never typed by hand). Images are made at build time from the existing product photos (no new dependency without an ADR: if that needs one, stop and report).
2. Sitemap: `@astrojs/sitemap` already builds `/sitemap-index.xml`, and `robots.txt` and `BaseLayout.astro` already point to it. Keep that one and do not add a second. It must list built, indexable pages only (no hidden products, no filter variants); if it does not, filter it in `astro.config.mjs`.
3. JSON-LD: Product/Offer (INR, availability from stock state; the page says "Made to order", so check Google's current documentation for the matching value), BreadcrumbList on type and occasion pages, Organization on home, ItemList on landing pages (SEO-4). Validated by a build test (JSON parses, required fields present, price equals pricing output).
4. First-touch capture: `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, external referrer host and landing path go into `sessionStorage` once, as in v1; tracking parameters (`utm_*`, `igsh`, `fbclid`) never alter canonicals. Capture is stored only; nothing is sent anywhere in R2 (orders that carry it are R3).
5. A check that no page's canonical contains a query string.

## Files

- Create: `src/lib/seo-jsonld.ts` (+ test), `e2e/l7-1-seo.spec.mjs`, `work/R2/L7-1/{plan.md,handoff.md}`
- Change: `src/components/Seo.astro`, `src/layouts/BaseLayout.astro`, `src/scripts/site.ts` (capture only), `astro.config.mjs` (sitemap filter only, if needed), `scripts/ci/seo-lint.mjs` (the existing `check:seo`)
- Not to touch: `products.json`, `types.ts`, `pricing.ts`, `package.json`, `apps-script/*`, `public/_headers`, `.claude/`, `.github/`

## Done means

- [ ] Standard checks pass, including a stronger `check:seo`; the spec passes on `android-small` and `iphone`.
- [ ] Every built page has exactly one canonical (no query) and OG title, description and image; product OG image is 1200x630 (dimensions measured and pasted).
- [ ] Sitemap URLs equal the built indexable pages (count compared against the build output, number pasted).
- [ ] JSON-LD price and availability equal the visible price and stock state for all 26 products.
- [ ] A visit with UTM parameters stores the values once; a second visit URL does not overwrite them.
- [ ] The Rich Results Test and each app's preview check need a public URL: record them as "owner or preview step", not claimed as done.

## Needs from the owner

- Seeing a real WhatsApp and Instagram preview needs the preview URL on a phone (Suhas, at release test). No invented shipping or return facts: shipping/return markup uses only wording already approved in `shipping-returns.astro`; anything else stays out until the last-step facts collection (D-132).
- The public site URL / domain for canonicals if not already in `site.mjs` (assumption: it is).

## Estimate

Tokens (estimate, not measured): about 300k. Effort: medium. Reason: several small pieces in shared layout files with exact-value checks; limited design work.

## Lead's corrections, 23 Dec (these win over the text above)

- PR base: `release/launch`. Depends on DEP-1 (sitemap package) being merged or dropped first.
- `src/lib/seo-jsonld.ts` is in tk-data's scope and `astro.config.mjs` in tk-architect's, so the lead splits the work: tk-data writes the library and its tests first, then tk-frontend wires it. `scripts/ci/seo-lint.mjs` changes come from tk-qa or the lead.
- Capture stays compatible: `tk_entry` keeps `ref`, `utm` and `landing`, and gains `source`, `medium`, `campaign` and `content`. Each value is cut to 80 characters and limited to letters, digits, spaces, `.`, `_`, `-` and `/`, because it ends up in the Sheet (SECURITY T5).
- `og:price:amount` and `og:price:currency` on product pages. Hidden and sold-out rules as on the page.
- The product count is what the data says on the day; do not hard-code 26.
- Availability: made to order and orderable maps to the value Google documents today for that case; quote the page and date in the handoff.
