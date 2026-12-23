# Plan: L7-1 — previews, sitemap, structured data, UTM
Brief: `work/L7-1/brief.md`   Agents: tk-data (step 1), tk-frontend (steps 2 to 4)   Model: default

## Step 1 — structured data as pure functions (tk-data)
Files: `src/lib/seo-jsonld.ts`, `tests/unit/seo-jsonld.test.ts` (create)
Change: `productLd`, `breadcrumbLd`, `organizationLd`, `itemListLd`. Inputs are plain values and a site URL, no config import. Price comes from `payablePrice`. A product without a price gets no offer. Test each required field, escaping of `</script>`, and that price equals `payablePrice` for every product in the data.
Verify: `npx vitest run tests/unit/seo-jsonld.test.ts`

## Step 2 — wire the pages (tk-frontend)
Files: `src/components/Seo.astro`, `src/layouts/{BaseLayout,StoreLayout}.astro`, `src/pages/index.astro`, `src/pages/products/[slug].astro`, `src/pages/shop/index.astro`, `src/pages/shop/[type].astro`, `src/pages/occasions/[occasion].astro` (edit)
Change: replace hand-built JSON-LD with the functions; add price tags on product pages; `og:type` product there. The canonical never has a query string.
Verify: `npm run build && npm run check:seo`

## Step 3 — first-touch capture (tk-frontend)
Files: `src/lib/entry.ts` belongs to tk-data: if a helper is needed, keep it inside `src/scripts/site.ts` as a small function
Change: store the extra fields once per session with the limits in the brief.
Verify: the browser test in step 4.

## Step 4 — tests (tk-frontend writes under `tests/`, the lead or tk-qa adds the e2e file)
Files: `tests/unit/built-seo.test.ts` (create; skips with a clear message when `dist/` is missing), `e2e/l7-1-seo.spec.mjs`
Change: every built page has one canonical without a query, and a title, description and image. Every product image for previews is 1200 × 630, measured with sharp. Sitemap addresses equal the indexable built pages. A second visit does not overwrite the first UTM values, and hostile values are cleaned.
Verify: `npm run build && npm test`, then the e2e file on android-small and iphone.

Approved: lead, 23 Dec 2026
