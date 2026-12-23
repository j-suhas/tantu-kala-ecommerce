# journey — SD-1 (17 Dec 2026) · model Sonnet 5.5 · seed SD-1 · slot 3

Rounds: core, flows, explorer, wildcard 1 (visual; returning customer with an old cart; desktop
1366x768; fake backend delayed 5 s), wildcard 2 (data; impatient buyer; iPhone WebKit 390x844;
Slow 3G, **not applied**, see "Not covered"). Local fake only. Offline pincode lookup.

## Path map

Entry: home (also with Instagram UTM), product deep link, `/cart/` cold, 404.
Forward: home → product → Add → `/cart/` → form → pay screen → "I've completed the payment" → placed.
Back and sideways: refresh on the form (fields empty, cart kept); refresh and back/forward on the pay
screen (pay screen restored); second tab; reload after claiming paid; return with a new item while an
older order is unpaid; old cart in storage; backend unreachable.
Links: 31 internal links from home, cart, about, contact, shipping-returns and the sold-out product
page all returned 200. `/products/gone-rakhi/` returned 404 with the 404 page.

## Core check (iPhone WebKit): passed

| Unit | Qty | Subtotal | Coupon | Shipping | Total shown | UPI `am` | Sheet To Pay / Verified | Match |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ₹288 | 2 | ₹576 | -₹115 | free | ₹461 | 461.00 | 461 / 461 | YES |

Hand check: ceil(319 × 0.9) = 288; 576; ceil(576 × 0.8) = 461; shipping 0.
Row: `TK-1712-6E50`, `2x Bhaiya Bhabhi Rakhi Set @288`, phone 9000000001 (with country code),
address with city and state, two-line note intact, status `CLAIMED PAID`. One row and one email
after double taps on Place order and on "I've completed the payment". Subject:
`New order #TK-1712-6E50 — UAT Tester ⚠ (1 flag)` (flag: PIN not verified, expected offline).
UTM from an Instagram landing reached the email (`utm: instagram/reel`).
`e2e/core-order.spec.mjs` also passed on `android` and `iphone` (unchanged).

## Findings

| # | Sev | Finding | Steps | Expected (source) | Actual | Proof | Test added |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Blocker | Customer is told "Order placed" and asked to pay when nothing was recorded. **Already tracked** (D-30, K-1) but live today | Add item, fill form, block the backend, tap Place order | CLAUDE.md hard rule 5: "final total shown → order recorded → customer pays"; LLD-04: failure → `placeFailed` | Pay screen with a new order ref and amount, cart cleared, no new row. With a 5 s delay the pay screen also appears with 0 rows. Cause: `checkout.ts:410` does not await `recordOrder`; `order.ts:99` is `no-cors` | J1 fails on android and iphone: `#pay-section` visible, 0 rows | J1 |
| 2 | Blocker | The amount charged can differ from the amount shown | Cart open with 1 item and form filled; in a second tab add another product; return to tab 1 and tap Place order | Hard rule 5: the customer pays the total they were shown | Tab 1 shows ₹225 and one line; pay screen and sheet say ₹411 for two lines, `Match? YES`. Submit reads storage again and the cart page does not listen for changes from other tabs | J3: expected 225, received 411 (both phones) | J3 |
| 3 | Blocker | An old cart is never re-checked: a sold-out item can be ordered, at whatever price the phone stored | Put `pastel-flower-rakhi-blue` at ₹100 in `tk_cart_v1` (stands for an item added before it sold out), open `/cart/`, order | LLD-04 §7: "item sold out or hidden after it was added … prices changed"; LLD-04 §3: `PRICE_CHANGED` | Order recorded, status NEW, To Pay 100, Verified Total 0, `MISMATCH`; customer is asked to pay ₹100. A stale price on an available item does the same (200 stored, 225 now: paid at the old price, only the owner is told of the mismatch) | J2 row output; probe row: To Pay 300, Verified 225 | J2 |
| 4 | Major | Product page: changing quantity 1 to 3 adds **13** | Product page, tap the qty box, backspace, type 3, Add to cart | Customer gets the quantity typed (flows charter: same item, any quantity); `checkout.ts:202-228` already fixed this on the cart page | Backspace snaps the box back to "1", so typing 3 gives "13"; cart holds qty 13. `product.ts:11-14`. The cart shows 13 before payment, hence Major | J4: expected 3, received 13 (Pixel 7 and iPhone 14) | J4 |
| 5 | Major | After "I've completed the payment", coming back asks to pay again | Order, tap "I've completed the payment", reload or reopen `/cart/` (works for 24 h) | Flows charter: state survives a refresh or fails honestly. A paid customer must not be asked again | "Order placed · Pay ₹461 via UPI" with QR, UPI ID and the claim button again. Claimed state is not stored (`checkout.ts:418-443`) | J6: `#ive-paid` visible after reload (both phones); sheet already `CLAIMED PAID` | J6 |
| 6 | Major | Claim (e) **confirmed**: `sold-out` and `hidden` become `available` and can be bought; `made-to-order` is relabelled "Available". Latent: no current product is affected | Unit test with a mocked `products.json` | ARCHITECTURE.md: "`status`: `available \| made-to-order \| sold-out \| hidden`" | `VALID_STATUS` (`products.ts:20`) holds only `available`, `made_to_order`, `sold_out`. No spelling of `hidden` works, including LLD-03's. The warning is dev-only, so a production build says nothing. The README spellings (with `_`) do work, except `hidden` | `npx vitest run tests/sd1-journey-status.test.mjs`: 3 fail, control passes | `tests/sd1-journey-status.test.mjs` |
| 7 | Minor | Cart quantity accepts fractions | Cart qty box, type `.5` after `1`, leave the box | Whole pieces only | Field 1.5, total ₹337.5, stored `"qty":1.5`; nothing rounds it before submit (`clampQty`) | Probe output `DECIMAL field 1.5 total ₹337.5` | none |
| 8 | Minor | Pasting a mobile number with a space or country code is rejected | Paste `90000 00001`, or `+91` followed by 9000000001, into Phone | `normPhone` (`checkout.ts:276`) is written to accept these | `maxlength="10"` cuts the text first; "Enter a valid 10-digit Indian mobile number." | Probe output: field length 10, error shown, both forms | none |

Result: 3 Blocker, 3 Major, 2 Minor, 0 Nit

## What a customer sees for `pastel-flower-rakhi-blue`

- Home: greyed card at the end, "Sold out" badge, "Price soon", no Add button.
- Product page: "Sold out", "Price soon", "This design is currently sold out. Message us on WhatsApp
  to ask about a restock." No qty box, Add button or sticky bar. It still shows "Delivery in ~5–9
  days across India".
- WhatsApp link has no pre-filled product name (CAT-7 wants one; not built yet).
- Structured data publishes `"price":0` with `OutOfStock` (not filed: 8-finding cap; fix with 6).
- So the real item cannot be added today. It can only be ordered through finding 3.
- The **production build prints no warning** for it. `products.ts:61` logs only when
  `import.meta.env.DEV`, so the message shows in the dev server and browser console only.

## Failing tests added (expected to fail until fixed)

- `e2e/sd1-journey.spec.mjs`: J1, J2, J3, J4, J6. Run with
  `TK_UAT_SLOT=3 npx playwright test e2e/sd1-journey.spec.mjs --project=android --project=iphone`:
  10 failed (5 tests × 2 phones), each on its own assertion.
- `tests/sd1-journey-status.test.mjs`: 3 failed, 1 passed. Note: `npm test` is
  `vitest run && npm run test:uat`, so while these fail the fake-backend tests do not run.

## Not covered

- Test Google Sheet, real Apps Script latency and cold start, real email.
- Slow 3G throttling: not applied (only the 5 s backend delay, on desktop).
- Whether a quick "I've paid" can overtake a slow order write on real Apps Script.
- Real phones, UPI app hand-off, QR scan (QR was seen, not decoded), Instagram in-app browser.
- `android-small` and `desktop` projects for my spec; screen reader and keyboard focus.
- Mixed macramé or pipe-cleaner carts (only rakhis exist); 30-item cart; filters (none on v1).
- Mockup comparison for the visual wildcard: desktop screenshots of home, cart and pay were looked
  at only for overflow and broken layout (none seen).
- Types claims, scanner claims and the formula hypothesis: other testers.
