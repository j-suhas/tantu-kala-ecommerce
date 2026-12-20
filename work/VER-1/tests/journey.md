# journey — VER-1 (2026-12-20) · model Sonnet 5.5 · seed VER-1 · slot 1 · branch worktree-agent-a03e8f51fb404aad5 (from release/r1 6bbaa94)
Rounds: core, flows (main), explorer (main), wildcard 1 = data.md (first-time Instagram buyer, Android Chrome 360x800 dark + reduced motion, offline after submit), wildcard 2 = perf.md (returning customer with an old cart, iPhone WebKit, fake backend delayed 5 s)

## Path map (what I walked)
Entry: home, /shop/, /shop/rakhis/, /shop/gifts-combos/, /shop/jewellery/, a product page by Instagram-style link with UTM, product without trailing slash, /about, /contact, /shipping-returns, /nothing-here (404), old-style URLs (/shop/rakhi/, /products/, /occasions/).
Then product, Add, header cart count, /cart/, form, pay screen, "I've paid", thank-you, "Start a new order".
Variants: refresh and a second tab at the cart, back button from the pay screen, empty cart, sold-out product, stale cart lines, odd quantities, pincode lookup down, Marathi name and address, double-tap on Place order, 6 products x 5 pieces.

## Covered
- Core (2 pieces + 1 piece, two products): site total Rs 440 = pay screen Rs 440 = UPI link am=440.00 = sheet `To Pay (client)` 440 = `Verified Total` 440, `Match?` YES, status NEW then CLAIMED PAID, 1 row, 1 email, subject carries the ref. Second tap on "I've paid": still 1 row, 1 email. Hand check: unit price is ceil(price x 0.9) (162 + 225), subtotal 549, 20 % coupon ceil(549 x 0.8) = 440, shipping 0. Same on Pixel 7 small and iPhone.
- Crawl of 49 internal URLs on a 360 px phone (Chromium) plus the same on iPhone WebKit: all 200 except the intended 404; no sideways scroll on any page; only tap target under 44 px is the "WhatsApp" link on the old Shipping & Returns page (68x17, old page, not restyled on purpose). Console errors: dev toolbar noise only.
- Images load on home, shop, product, about after scrolling. Header cart link says "Cart" and "Cart, 1 item"; the count moves on Add.
- Double-tap on Place order: 1 row. Reload on the pay screen: pay screen comes back with the same amount, still 1 row. Back goes to the product page.
- Quantities typed 0, -3, 2.5, empty, 31, 1000, 1001: field, subtotal, pay screen and sheet always agree (0, -3, empty become 1; 2.5 becomes 2; 1001 becomes 1000; 31 pieces = Rs 2,902 with coupon, `Match?` YES).
- 6 products x 5 pieces: subtotal Rs 4,905 equals the hand sum; coupon -Rs 981, total Rs 3,924.
- Stale cart (old price, product gone, sold out): the cart says plainly what changed ("now costs Rs 117 each (it was Rs 100)", "no longer available, so it was taken out"), total recomputed.
- 5 s slow backend: pay screen after 0.6 s, "I've paid" tapped before the order landed, row ends CLAIMED PAID once, 1 email, amount 234 everywhere.
- Marathi name and one long address line accepted and stored intact; pincode lookup down shows "Couldn't reach the lookup — please type your city & state" and City stays editable; empty submit lists every missing field and moves focus to Name.
- Dark mode and reduced motion at 360 px: cart reads fine (the site has no dark theme, so it stays light). Name with an apostrophe, quotes, "&" and "<b>" in the note arrive unchanged in sheet and email (no markup executed on the page).
- 404 page: three clear ways back (Shop, WhatsApp, Home), all 44 px or more. Menu opens, links 44 px.

## Not covered
- Real phone and real Android Chrome/Samsung Internet (only Playwright emulation). 200 % text size and screen-reader walk-through (a11y tester's job). Slow 3G timing numbers (perf tester). The test Google Sheet (not in my brief). UPI app hand-off from a real phone. Visible keyboard focus on every control (not walked one by one).
- Known and deferred, so not findings: an order that never reached the sheet still shows the pay screen, and "I've paid" tapped offline shows the thank-you while the row stays NEW (I saw both; FIX-1 brief line 81 and rulings line 49, R2, D-30). Delivery line wording, [OWNER] markers, hidden tiles, checkout redesign.
- Probe scripts used for exploring (crawl, peek, flows, explorer) were throwaway and are not committed; the four kept specs are listed below.

| # | Sev | Finding | Steps | Expected (source) | Actual | Proof | Test added |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Minor | Cart shows a crossed-out shipping price of Rs 79 next to "FREE" although shipping never cost anything | Add any item, open /cart/ | UAT.md check 14: "no wording that sounds untrue"; hard rule 8 (never invent facts); `src/config/site.mjs:38-40` sets `flat: 0, freeAbove: 0, strikethroughFrom: 79` on purpose, no decision in `docs/v2` that I could find (Grep) | "Shipping  Free shipping badge  ~~Rs 79~~ FREE" on every cart; the Rs 79 was never a charge. Screen readers hear "Rs 79FREE" in text order. Needs the owner's yes or no, not a code bug | pricing.json `shipping:{flat:0,freeAbove:0,strikethroughFrom:79}`; cart screenshot in my session (dark-cart); crawl text | none (Minor) |
| 2 | Minor | Sold-out product has no price on its shop card and its page says "Price soon" | Open /shop/, last card; open /products/pastel-flower-rakhi-blue/ | UAT.md check 3: each product has "a photo, a name and a price" | Card shows "Sold out" only; page "Price soon / Sold out / Tell me when it is back". Dev log: `missing/invalid price -> marked sold out`, so the data entry has no price | peek text of /shop/ and product page; dev server warning | none |
| 3 | Nit | After "Add" on a product page the page scrolls so the heading slides under the sticky header | Product page on 360 px, tap Add to cart | Pattern polish | Title half hidden behind header, toast shows at bottom | screenshot pdp.png (scratch) | none |
| 4 | Nit | Cart quantity field shows what was just typed (0, -3, 2.5) until you leave it; total already uses 1 or 2 | Type 2.5 in quantity, look before tapping elsewhere | Hard rule 5 intent: what you see is what is charged | Settles on blur; the order and pay screen are always right | qty spec output above | e2e/ver1-journey-qty.spec.mjs (passes, guards it) |

Result: 0 Blocker, 0 Major, 2 Minor, 2 Nit

Tests kept (all pass on slot 1): `e2e/ver1-journey-core.spec.mjs` (2 units + 1, hand-computed total across site, pay, sheet), `e2e/ver1-journey-qty.spec.mjs` (7 odd quantities, shown = charged = recorded), `e2e/ver1-journey-wild1.spec.mjs` (every field once and right, dark + reduced motion, offline claim), `e2e/ver1-journey-wild2.spec.mjs` (stale cart, 5 s backend, claim before the order lands).
Moments of doubt as a customer: after "Place order" nothing says whether the order was saved (known R2); the strikethrough shipping makes me ask what it was before.
