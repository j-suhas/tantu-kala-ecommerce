# Handoff: L1-2 product page

Built: StoreLayout + Breadcrumbs, Gallery, ProductChips, TweakOrCustom, NotifyMe, restyled PriceTag, StockBadge, DeliveryEstimate, RelatedProducts, ProductCard (shared: tokens, rem sizes, status under price, no short description, no hover lift, 44 px Add), product.ts (stepper; share and sticky bar removed).

Checks: build OK; `npm test` vitest 355 pass; `test:uat` 1 failure in `fix1-data.test.mjs:109` that also fails with my changes stashed (apostrophe test, not mine); check:pii OK; check:deps OK; core-order android-small pass; spec 10/10 on android-small and iphone; seo-lint 61 errors, all "no built page for /shop/rakhis/ or /occasions/raksha-bandhan/" (chip and breadcrumb links the brief requires; they resolve when the catalog task L1-1 builds those pages), 0 others.

Not seen: a real phone; 3-image product on a built product (no data; proven with a temporary fixture page: 3 slides, 3 thumbnail links, focusable strip, no "Photo n of" text; fixture deleted); WebKit visual; the wa.me link opened.

Hook block: writing `e2e/l1-2-product.spec.mjs` -> "Blocked by Tantu Kala guardrails: e2e/l1-2-product.spec.mjs is outside tk-frontend's write scope". Spec is at work/L1-2/l1-2-product.spec.mjs, run through work/L1-2/pw.config.mjs. Also blocked: editing src/data/products.json (outside scope).

## Lesson for the lead
Concept: a shared component (card, price, badge) is a contract with other pages; restyling it for one page changes home and catalog too, so list the changes. What to check: run seo-lint after adding links to pages another task builds; the dead-link errors are expected, not a bug, but the lead must know. Mistakes made: first spec counted the related cards' Add buttons as "on the product"; sold-out page showed "Sold out" twice, found only by reading the screenshot.
