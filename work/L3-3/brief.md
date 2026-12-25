# Task brief: L3-3, order placed and UPI payment

- Requirements: CHK-7, CHK-8, CHK-11, CX-5, CX-10
- Role: tk-frontend (Opus)   Release: launch   Risk: high (money)   Size: M + M
- Branches: part A `task/L3-3-a-pay`, then part B `task/L3-3-b-switch` · PR base: `release/launch`
- Depends on: L3-1 part B and L3-2, both merged
- Design: LLD-04 §2, §4 rows Placed, Pay, Payment claimed, and **all of §4a**; LLD-05 §2 and `order.claimPaid`; mockup `docs/design/mockups/order-placed.html` states 1, 3, 4, 5 and 9 with its build notes. Where the mockup and §4a differ, §4a wins
- Read first: `work/L3-1/handoff-a.md` points 5 to 12, `handoff-b.md`, `work/L3-2/handoff.md`, `work/API-1/handoff.md`

## Decisions quoted

> D-64 K-1: the pay screen shows only after the server confirmed the order. K-7: unpaid orders expire after 3 days.
> CX-5: the customer pays the exact amount once. Hard rule 5: the total never changes after recording.
> CX-10: the payee name customers see is embox's, not "Tantu Kala". Checkout must say so plainly.
> CHK-9: no automatic payment confirmation. The owner checks each payment.

## Part A: the screens (switch stays `'old'`; tests set it to `'site'` like L3-1 part B did)

1. **Placed and pay** replaces `Placed.tsx` for the state `placed`: order number with copy, pieces, amounts, total, "It is not paid yet", the CHK-11 line. Everything comes from the order the server confirmed, never from the bag.
2. **Pay.** Phone: "Pay ₹X with a UPI app", then "Pay from another phone (QR)". Desktop: QR first, no app button. Copy rows for UPI ID, amount and payment note. `isMobile()` only chooses what comes first: both ways are always reachable, also when the guess is wrong (iPad, in-app browser). The QR is made on the page; nothing about the order goes to another site.
3. The link and the QR come from `upiLink()` with exactly `order.total` and `order.ref`. The payee comes only from `SITE.upi`. Nothing in the address of the page, in storage or in a reply can change payee or name. A total or reference in storage that does not fit the contract rules gives the WhatsApp screen, not a pay button.
4. The payee sentence names the payee of `SITE.upi`; no second place holds the name. Missing UPI ID: no pay button, WhatsApp only.
5. **Before every way to pay** (screen restored, tab visible again, page back from the UPI app or from the back-forward cache, tap on the button, QR opened, copy) the page asks `orderEvent(order, Date.now())` again. More than 72 hours, or a clock set back: the closed screen, with no UPI button, QR, UPI ID or amount left on the page.
6. **"I've paid"** calls `order.claimPaid` with reference and claim token, once, also after a double tap. The page shows by the table of §4a what the server answered. "We could not save this just now" keeps the number, Retry and WhatsApp. Then `saveStatus`. The words never say that the payment is confirmed.
7. The claim must arrive when the customer closes the page or goes to another app right after the tap: `keepalive`, or hold the page. Test with a claim slower than 0.7 seconds.
8. **Payment claimed**: thank you, what happens next (we check, we make, you get tracking), no number of days (nobody confirmed one), WhatsApp. A link to the order status page only when L5-1 has built it. Sharing the shop is optional: leave it out if it needs a new design.
9. No clipboard (in-app browser, blocked): the text is selected and the page says so. No UPI app: after the tap the copy rows and the QR are in view.
10. Focus goes to the heading when the screen changes; one polite live region says "Copied". Works at 200% text and 320 px.
11. **Error log (CHK-8):** `logEvent` for a failed claim, a blocked copy and a closed screen, with the fields the contract lists. No reference, amount or name in an event.

### From the reviews of L3-1 part B (required, each with a test)

- a. "Your order is placed" only on a page that got the order itself. After a load, `firstStep` can show an order of another tab: then "An order from this phone is not paid yet", with number and total, and "If you just tried to place another order, that one is not confirmed."
- b. An open order screen never changes to another order by itself when another tab saves one (`CheckoutApp.tsx` near line 167). Else she pays X and taps "I've paid" on Y.
- c. A listener for `tk_last_order_v2`, so that an open page follows a new status of the **same** order. The 72-hour check also while the page stays open.
- d. The build stops when the switch says `'site'` and `PUBLIC_API_URL` is missing.
- e. The pay screen and the QR maker load only when an order is placed. The checkout's own script was 17.7 KB at the end of L3-1 part B and does not grow; cuts in `src/lib` (reply rules of other actions, unused event queue) come as a patch in the handoff.
- f. The patches for CutoffBanner and ProductCard from `work/L3-1/handoff-b.md`: part B.
- g. Real-phone tries for the owner's list: double tap, the 700 ms pause after a change, autofill of the hidden field.

### From the design check (`work/L3-1/tests/look-b.md`), part A

- h. M1: 12 px between heading and notice on the failure screens. M2: after "too many orders" WhatsApp is the solid first button, "Try again" second. N4: "Sold out" instead of "Not available". N5: no sentence that repeats the heading. N6: titles of notices without a full stop, everywhere the same. N9: the logo stays where it is on the shop at 1280 px. N10: the order number on one line at 360 px, no word broken in the middle.
- i. Part B: M3, `/contact/` and `/privacy/` tell the truth in each switch position. N8: one word, "bag" or "cart", on the whole site; take "cart" unless DESIGN.md or VOICE.md says otherwise.
- j. The parity table has one row for **every** state of the mockup.

## Part B: switch on, old cart out

12. `ordering: 'site'` becomes the default. `'whatsapp'` keeps working. `OldCartPage.astro`, `src/scripts/checkout.ts`, `src/lib/{cart,order,coupon}.ts` go as far as nothing uses them. The local site and the browser tests use the new fake endpoints.
13. The old browser tests: for each file of `e2e/` that opens the old cart, one line in `work/L3-3/old-tests.md`: what it proved, and which new test proves it now, or why it no longer applies. Only then remove it. A behaviour without a new test gets one first. Delete whole files or tests; do not rewrite expected values in bulk (auto mode refused that on 24 Dec, and it stays refused).
14. `privacy.astro` tells the truth about what the browser keeps. `promo.ts` takes its words from `SETTINGS`. The guide and the README say how to go back to WhatsApp only with one word.
15. `site.mjs` loses the old offer, delivery and coupon values only if `/pricing.json` for the live v1 script stays exactly as it is (R-59). If in doubt they stay.

## Threats, each with a test

R-05 (hash of the UPI ID; another payee and amount in the address, in storage and in a reply), R-06 (claim without a token or with a wrong one), R-26 (after an order no name, phone, address, note or engraving in any storage), R-27 (no customer text in events or the console).

## Acceptance

- [ ] The amount is the same in five places: total on the screen, button, link, QR (decoded in the test), and the Sheet of the fake.
- [ ] Every status × "Place order" again × "I've paid": the right screen, in one table of tests.
- [ ] No pay button on any path without `ok: true` and status `Placed`.
- [ ] Phone clock 10 minutes slow and 10 minutes fast: pay shows. 71 and 73 hours old, clock set back 2 hours, tab left open over the limit: as in §4a.
- [ ] Reload, Back, a second tab, and a new order after the first: never the pay screen of another order without saying so.
- [ ] Double tap on "I've paid", offline, slow, `NOT_FOUND`, `RATE_LIMITED`: no false "thank you".
- [ ] Part A changes nothing in an `'old'` build. Part B: the whole browser suite is green, and `dist/` holds no old cart code.
- [ ] `design-gates` and mockup parity recorded; 320 to 1280 px without sideways scroll; targets at least 44 px.

## Not to touch

`apps-script/`, contracts, `SITE.upi`, product data, `.github/`. No `/pay/` page (L6-1), no order status page (L5-1).

## Review

All five testers and tk-qa; tk-security, tk-reviewer and tk-test-breaker on Opus. Part B: tk-reviewer, tk-test-journey, tk-test-device.
