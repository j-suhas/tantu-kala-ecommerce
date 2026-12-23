# Task brief: L1-2, product page in the new design

- Requirement IDs: CAT-3 (gallery, tags, price, delivery estimate; works with one image), CAT-4 (combo contents), CAT-6 (small tweak vs full custom order), CAT-7 (notify me on WhatsApp when sold out), NFR-2, NFR-9; hard rule 5 (the total is shown before ordering)
- Decisions: D-60, D-90, D-105, D-110 (R1 preview, V1 cart stays), D-112 (2 testers: device and look), D-114 (`[OWNER]` markers for unknown facts), the 16 px / 12 px rule from `work/DZ-2b-lite/verify.md`
- Role: frontend (tk-frontend)   Release: R1   Risk: low   Size: L
- Branch: `task/L1-2-product-page` (created by the lead after F-4 merges; first command `git switch task/L1-2-product-page`)
- Depends on: F-3 and F-4 (merged), PREACT-1 (merged, only if you need an island), L1-1a is NOT needed
- Files to change: `src/pages/products/[slug].astro`, `src/components/PriceTag.astro`, `StockBadge.astro`, `DeliveryEstimate.astro`, `RelatedProducts.astro`, `ProductCard.astro` (the card is shared with the catalog: change it only in ways the catalog task will also want, and list them), `src/scripts/product.ts` (the existing add-to-cart script; keep the cart behaviour exactly)
- Files to create: `src/components/product/Gallery.astro`, `ProductChips.astro`, `TweakOrCustom.astro`, `NotifyMe.astro`, `work/L1-2/*`, and `e2e/l1-2-product.spec.mjs`
- Files NOT to touch: `src/data/products.json`, `src/lib/*`, `src/config/*`, `apps-script/*`, `package.json`, `public/_headers`, `.claude/`, `.github/`, the cart and checkout pages
- Read first: `docs/design/mockups/product-detail.html` (the approved redraw), `docs/design/mockups/patterns.html`, `work/DZ-2b-lite/tests/look.md` (the findings you must fix), `work/DZ-2b-lite/design-gates.md`, `docs/v2/architecture/lld/LLD-02-COMPONENTS.md`, `src/config/site.mjs`, the current `[slug].astro` and `src/scripts/product.ts`

## What to produce

1. The product page as drawn in `product-detail.html`, built from real data: swipe gallery (CSS scroll-snap, works with JavaScript off; shows "Photo 1 of N" text only if it can stay correct without JavaScript, otherwise dots that need no state; with one image it shows one image and no hint), name, price (with the existing discount logic), type and occasion chips from the tags (labels from `src/config/taxonomy.mjs`, links from `src/lib/urls.ts` `typePage` and `occasionPage`), status, delivery estimate from config, short and full description, personalisation fields exactly as the V1 page does, quantity stepper and Add to cart (V1 behaviour unchanged), the line that the final total is shown before ordering (16 px), tweak-or-custom switch (CAT-6) linking to the existing request page, sold-out state with a WhatsApp notify link whose message names the product (CAT-7; the number comes from `site.mjs`; no number there means no button, never a guess), combo contents with links (CAT-4), four related products.
2. Fix what the look tester found: the four body-text lines are 16 px; the one-image case; no stale "Photo 1 of 2"; breadcrumb with no lone slash at 360 px; hero gutter does not apply here. Labels and chips may be 12 px or more.
3. Missing facts show as visible `[OWNER]` markers on the page only if the owner asked for them to show in preview (D-114): size, weight and "no metal" are NOT shown at all (no data). Delivery wording comes from config only.
4. One Playwright spec at 360 and 412 px: page renders with JavaScript off, gallery has N images, one-image product shows no hint, sold-out product shows notify and no Add to cart, add to cart still puts the right line in the cart, no horizontal scroll, every tap target at least 44 px.
5. `work/L1-2/design-gates.md` (Floor, Reflex, Finish with measured evidence) and `work/L1-2/handoff.md`.

## Rules

- Tokens and Tailwind names from F-3 only; no raw colour values. Zero new JavaScript except what the existing add-to-cart script needs; no Preact island unless you prove a need and say why.
- No invented facts: reviews, ratings, stock counts, "only 2 left", material claims, delivery promises not in config.
- Photos are real; do not add AI-looking decoration.
- Take real screenshots at 360 px and READ them before you hand back.
- If a hook blocks you, stop and quote it.

## Acceptance criteria

- [ ] Every built product page (26) has the new layout; `npm run build`, `npm test`, `npm run test:uat`, `seo-lint`, `check-pii`, `check-deps` pass; the new spec passes on `android-small` and `iphone` (WebKit) projects.
- [ ] A one-image product, a three-image product (build one in a test fixture, not in `products.json`), a sold-out product and a combo each render correctly.
- [ ] No horizontal scroll at 320, 360, 412, 768; tap targets at least 44 px; measured numbers pasted.
- [ ] Structured data and canonical on the product page unchanged (seo-lint passes).
- [ ] Design gates written with evidence.
