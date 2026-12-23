# R1-VERFIX: fix what the VER-1 verification found (ticket #53)

Source: `work/VER-1/tests/{journey,device,look,breaker,data}.md`. Totals: 0 Blocker; 3 Major (one cause is the production CSP; one is the status spelling; one is the banned words, which wait for the owner, see #66); Minors listed below.

## Part A (tk-data, medium): shipped-site safety
1. **C1 (Major): the shop filter island never starts in a production build.** `public/_headers` sets `script-src 'self' https://static.cloudflareinsights.com` with no inline allowance, but Astro writes one inline loader script on 8 pages (/shop/, /shop/rakhis/, /shop/jewellery/, /shop/gifts-combos/, four /occasions/ pages). Fix without weakening the policy to unsafe-inline: a post-build script `scripts/csp-hashes.mjs` that finds every inline `<script>` without `src` in `dist/**/*.html`, computes `sha256-...` hashes and adds them to the `script-src` of `dist/_headers` (keep `public/_headers` as the source); run it as part of `npm run build` (change the `build` script in package.json; no new dependency). Add `scripts/ci/check-csp.mjs` (and `npm run check:csp`) that fails if any inline script on any built page is not covered. Make `e2e/ver1-breaker-csp.spec.mjs` pass (read how it serves `dist/` with the headers).
2. **S1 (Major, latent): status spelling.** ARCHITECTURE section 3.1 spells the statuses `sold-out` and `hidden`; `src/data/products.ts` reads them as available. Make one status, one meaning everywhere (data, shop card, product page, cart, `/pricing.json`, order check) and make `tests/unit/ver1-breaker-status.test.ts` pass. An unknown status must fail the content check, not silently become available.
3. **Data Minor:** a price typed as text or 0 in `products.json` silently makes the piece sold out with no build error. Make `check:content` part of `npm run build` (or fail the build in the same way) and add a test.
Do not touch `apps-script/` (the breaker's B1 to B4 Minors there wait for R3 so the owner pushes the script once).

## Part B (tk-frontend, medium, runs after Part A merges or after the 5-hour reset): UI Minors
- Promo bar: "orders over Rs 500" becomes "Rs 500 or more" (the rule is `>=`); take the number from config where it already is; remove the gift emoji in the promo bar.
- Desktop: header and footer padding 32 px from 768 px up (mockup `homepage.html`).
- Two product pages scroll sideways at 320 px with 200% text: find them in `work/VER-1/tests/device.md` and fix with wrapping.
- Escape closes the open menu; the WhatsApp link on Shipping & Returns gets a 44 px tap target.
- Sold-out product page says "Price soon" with no source: remove that line (show "Sold out" only).
- Cart form: one spelling ("customisation", "colour") in label and placeholder.
Leave alone: fonts fetched twice on iPhone, `/shop/` weight on 3G, cart layout shift on Slow 3G, JS-off Add buttons (all go to R2 notes); product names and descriptions (CONTENT-2, owner approval).

Done means: `npm test` green (the 2 red status tests included), `npm run test:uat`, build, all `check:*` and the breaker CSP spec pass; `git diff release/r1 -- apps-script` empty; each Major's failing test now passes.
