# journey — FIX-1 (17 Dec 2026) · model Sonnet 5.5 · seed FIX-1 · slot 3
Rounds: core (via J5/J9/J17/J19 and `fix1-checkout.spec.mjs` re-run: 10/10 pass), flows, explorer,
wildcard 1 = `perf.md` (older relative, Marathi name and one-line address, Samsung Internet UA 360x780, slow/offline),
wildcard 2 = `owner-ops.md` (careful buyer, Android 360x800, dark mode + reduced motion).
Covered: product page and listing add, cart, form, pay screen, "I've paid", thank-you, reload at each step,
back/forward, two tabs, old bag (sold-out and price change), return after 23 h and 25 h, WhatsApp text,
names (Tamil, ZWJ Marathi, curly and straight apostrophe, comma), symbols at the start of address/note/phone,
double tap on Place order and "I've paid" with the fake slowed 4 s and 5 s, a 260-character Devanagari address.
Tests: `e2e/fix1-journey.spec.mjs` (26 tests, android-small only). Probe for tap timing: `work/FIX-1/tests/probe-doubletap.spec.mjs`
(copy into `e2e/` to run). Screenshot: `work/FIX-1/tests/shots/j19-dark-thankyou.png`.
Not covered: a real phone (all runs are Playwright Chromium emulation, bfcache off by default); WebKit/iPhone and
desktop projects; the test Google Sheet (not in scope); real Google Sheets handling of a leading apostrophe
(assumed to match the fake); stock caps (no product in `products.json` has a stock number, so the
"Only N left" note cannot be reached); the offline and never-recorded cases (already known, R2).

| # | Sev | Finding | Steps | Expected (source) | Actual | Proof | Test added |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Major | A fast second tap on "Place order" lands on "I've completed the payment": the customer is shown "Thank you! Your order is in" with nothing paid, the pay screen and UPI details are replaced, and the "claimed paid" flag is saved (a reload keeps the thank-you). | Cart with 1 item, form filled. Double-click `#submit-btn` (two clicks at the same point). The pay screen replaces the form in the same instant, so the second click hits whatever is now under the finger. | Hard rule 5 (order, then customer pays the exact amount, owner verifies); CHK-6. A second tap on one button must not act on a different one. | `#placed` visible, `#pay-active` hidden, `localStorage.tk_last_order_v1` = `{"ref":"TK-1712-888B","payable":72,...,"claimed":true}`; the claim POST is also sent so the sheet row would read CLAIMED PAID. Caveat: with real touch taps 20 to 500 ms apart the second tap landed on text, not a button (7 runs, see probe), so on a phone this depends on timing and scroll position. The mouse double-click case is deterministic. | Run output of J15 (above); probe `probe-doubletap.spec.mjs` | `e2e/fix1-journey.spec.mjs` J15 (fails now) |
| 2 | Major | Back to a product page restores the typed number in the Qty box, but "Add to cart" adds 1. | Product page, type 4 in Qty, tap "Go to cart & checkout", press Back. Box shows 4. Tap Add to cart. | FIX-1 AC7 (typing a quantity on the product page), brief Part B. What the box shows is what is added. | Box shows 4, cart gets 1 (`box shows 4, cart got 1`). Cause: the Add buttons carry `data-qty`, filled only on an `input` event; a restored form value fires none. Plain reload is fine (J1b passes). Caveat: Playwright Chromium has bfcache off, so a phone that keeps the page in memory would keep the script state and not show this. | J1 failure output | J1 (fails now) |
| 3 | Minor | Header shows an orange "0" next to Cart when the bag is empty (including on the thank-you page). | Empty bag, open `/cart/` or press "Place another order". | The code sets `hidden` on the badge when the count is 0. | Badge is visible: the `inline-flex` class overrides `hidden`. Present on `release/r1` too (the badge lines are unchanged in this diff); FIX-1 added the label next to it. | Screenshot in `test-results/fix1-journey-J3-*/test-failed-1.png` | J3 (`test.fail`) |
| 4 | Minor | The note about a changed or removed item shows once. Reload and it is gone while the bag stays changed (price silently different). | Old bag with a price that differs from today's; open `/cart/`: note shows; reload: no note. | AC9: "a note appears" (customer should know why the bag differs). | `#cart-note` empty after reload (`reconcileCart` saves the tidy bag, so there is nothing left to report). | J11 | J11 (`test.fail`) |
| 5 | Minor | Same note is thrown away when the bag ends up empty and an order from the last 24 h exists: the pay screen of the old order appears and the bag is gone with no explanation. | Seed the bag with one sold-out item and `tk_last_order_v1` 1 h old; open `/cart/`. | AC9. | `#cart-note` empty; pay screen of an older order shown (code path `if (getCart().length === 0 && last) restoreOrder(last)` skips `showCartNote`). Narrow case. | J12 | J12 (`test.fail`) |
| 6 | Minor | A customer who placed an order, did not pay, then added a different item sees only the new bag. Nothing says an earlier order is waiting for payment. | Place order (pay screen), go to another product, Add, open `/cart/`. | CHK-6 flow; "returning" persona. | Only the new bag. The first order stays NEW in the sheet and the customer cannot get back to its UPI details. | J7 | J7 (`test.fail`) |
| 7 | Minor | After 24 h the pay screen is gone and the page says only "Your cart is empty." A customer who ordered yesterday and paid late gets no pointer (WhatsApp, order ref). | Place order, set `ts` 25 h back, reload `/cart/`. | Voice: plain next step. | `#empty` text is "Your cart is empty. Browse rakhis". | J8 | J8 (`test.fail`) |
| 8 | Minor | A name with a comma ("Jaybhaye, Suhas", surname first) is refused with "Enter your name (2–50 letters)." The customer typed only letters. | Type the name, tab out. | Message names the real problem. | Message blames the letters; the comma is not allowed by `NAME_RE`. | J13b | J13b (`test.fail`) |
| 9 | Minor | Keyboard focus falls to the page top after "Remove" (the button is rebuilt). | Two items, focus first Remove, press Enter. | AC14 covers focus after Place order only; a keyboard user still needs somewhere to be. | `document.activeElement` is `BODY`. | J16 | J16 (`test.fail`) |
| 10 | Nit | A note or address that starts with a straight apostrophe loses it ("'Pastel pink' if possible" is recorded as "Pastel pink' if possible"). | Place order with that note. | "Stored as that literal text" (AC3). | The leading apostrophe is eaten by the fake (and, I believe, by real Sheets, which uses a leading apostrophe as the text marker; not checked on a real Sheet). | J14b | J14b (`test.fail`) |

Passed on purpose (so the lead knows what was tried): same item from listing and product page is one line with qty 3 and
"Cart, 3 items" (J2); bag changed in another tab updates qty and total (J4); order placed in another tab leaves the first
tab on the empty state, one row (J4b); reload on the pay screen, after "I've paid", and after "Place another order" (J5);
Back and forward around the pay screen, one row (J6); WhatsApp text has ref, Devanagari name and exact total, fresh and after
reload (J9); sold-out item named in the note and removed, price note too (J10); Tamil, ZWJ Marathi, curly and straight
apostrophe names recorded exactly (J13); address `+ 12 Test Lane` and note `- no plastic...` recorded as typed, phone
`+919000000001` (J14); 260-character Devanagari address whole in sheet and email, `Match?` YES (J17); slow 5 s record plus
reload plus "I've paid" ends as one CLAIMED PAID row (J18); dark mode and reduced motion: no confetti, the three pay-screen
amounts equal the cart total, thank-you readable (J19); the builder's `fix1-checkout.spec.mjs` 10/10.

Doubt moments (explorer): after "Place order" the customer cannot tell a recorded order from an unrecorded one (known, R2);
"I've completed the payment" is the only way to tell the owner, and a double tap can press it by accident (finding 1).

Result: 0 Blocker, 2 Major, 7 Minor, 1 Nit
