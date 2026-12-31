# Task brief: L3-1, the new cart and checkout, up to "Place order"

- Requirements: CHK-1 to CHK-6, CHK-10 to CHK-13, CAT-5, CX-5, CX-10, NFR-3
- Role: part A tk-data (Opus), part B tk-frontend (Opus)   Release: launch   Risk: high (money, customer data)   Size: L
- Branches: `task/L3-1-a-logic`, then `task/L3-1-b-pages` · PR base: `release/launch`
- Design: LLD-04 (all), LLD-05 §2 to §6. Mockup (part B): `docs/design/mockups/cart-checkout.html`, `states.html`
- Uses: `computeTotals` (F-5), `src/lib/api.ts` and `whatsapp.ts` (API-1, read `work/API-1/handoff.md`), `src/config/settings.mjs`
- L3-3 then adds the screens after the order is saved: placed, pay, payment claimed, expired, cancelled

## Decisions quoted

> D-06: 89 rupees delivery for each order. D-10: gift wrap about 30 rupees for each order, a setting. Both come from `settings.mjs`.
> D-49, D-64 K-3: discounts never add up; order offers count full-price pieces only.
> D-64 K-1: wait for the server to confirm before any pay screen. K-5: free delivery is measured after the offer. K-6: form details stay in the tab only.
> D-08: full payment in advance; no refund once making has started.
> D-114: no day count for making or delivery until the shop gives one.

## How the switch works

`SITE.ordering` in `src/config/site.mjs` has three values:
- `'old'`: today's cart page and script, unchanged. The default until L3-3 is merged.
- `'site'`: the new checkout. L3-3 makes it the default and removes the old code.
- `'whatsapp'`: the bag and the totals work, but "Send this order on WhatsApp" replaces the form (T14, R-16). One value to change.

## Part A: logic without a page (new files only)

1. `src/lib/bag.ts`: lines `{ slug, qty, personalisation? }` in `tk_cart_v2`. No name and no price in storage. Two lines of one piece with different choices stay apart; the same choices add up. Quantity rules as in `cart.ts` (whole, 1 to 1000). The v1 bag is moved over once. Storage that is blocked, full or holds rubbish never throws. Another tab's change is announced as today.
2. `src/lib/checkout-machine.ts`: the states and arrows of LLD-04 §2 as a pure function (state, event) → state. An event that does not fit leaves the state as it is. `placing` ignores a second "Place order".
3. `src/lib/form-checks.ts`: the one place for the field rules of LLD-05 §4a: name, phone, address, pincode, city, state, note, gift message, personalisation, offer code. It cleans as the contract says and gives, per field, either the clean value or a plain message that says what to write. L4-1, L4-2 and L5-2 use it too. The limits equal `tests/contracts/contract.json`: a test compares them, so they cannot drift apart.
4. `src/lib/checkout-store.ts`: what the browser keeps (LLD-04 §6). In `sessionStorage`: the draft, the key, the exact payload that was sent, the first send time. In `localStorage`: `tk_last_order_v2` with ref, total, server time, first send time and claim token, 7 days, nothing personal. One function clears the draft, key and payload when an order is saved. The age rules of LLD-04 §4a are pure functions that take the time: open, closed after 72 hours, closed when the clock was set back more than an hour.
5. `src/lib/checkout-order.ts`: builds the `order.create` payload from bag, form and totals, and says what the page does with each result (LLD-04 §5, API-1 handoff steps 4 to 7): saved with which status; a message at a field; new prices to look at; pieces gone; quote needed; Retry and WhatsApp; WhatsApp only. **Retry sends the stored payload.** The bag line `choices` text for WhatsApp is one text, never a phone or an address.

"Add ₹X more for free delivery" is a function in part A too. X must be true after the offer: work it out with `computeTotals`, do not guess. A bag of 500 rupees full price can say ₹199 and then get 20% off and miss the line. Show nothing when no amount can be promised, and nothing for a quote.

## Part B: the pages (after part A)

6. One Preact island for the bag, offer code, free-delivery line, bulk suggestion, quote-only notice, gift message and wrap, delivery details, summary, place order, placing and failure. States, words and sizes from the mockup.
7. Submit starts disabled and the script enables it; `method="post"`; without script the page shows the WhatsApp way (R-25).
8. The offer label says that it counts full-price pieces. No struck delivery charge that nobody was charged. No day counts (the old `DeliveryEstimate` stays out).
9. At 200% text the delivery line stays on the screen (F-5 finding J4).
10. The product page and the header count use the new bag when the switch is on `'site'` or `'whatsapp'`.
11. The delivery sentence on the shipping page follows `settings.mjs` when the switch is not `'old'`.
12. `/cart/`: `noindex`, no analytics, not in the sitemap (R-24).

## Threats, each with a test

R-12 (double tap, two tabs, retry: one key, one payload), R-15 and R-16 (refused or switched off leads to WhatsApp with the order filled in), R-24, R-25, R-26 (after an order no storage holds name, phone, address, note or engraved text), R-34 (server texts and labels are shown as text).

## Acceptance

Part A
- [ ] Every arrow of LLD-04 §2 and every impossible event has a test.
- [ ] Every limit: the last value that passes, the first that fails, on both sides of `contract.json`.
- [ ] Every example reply of `order.create` in `tests/contracts/` leads to the right action, and no error ever leads to payment.
- [ ] The payload passes the contract's own checker for a small bag, a bag with choices, gift wrap and an offer code.
- [ ] Retry gives the same bytes after the form, the bag and the prices changed.
- [ ] "Add X more": for at least 200 made-up bags, adding exactly X of full-price goods gives free delivery and X minus 1 does not. If the rule cannot hold for a bag, nothing is shown.
- [ ] The built site is the same as before, file for file: nothing uses part A yet.

Part B: the edge cases of LLD-04 §7, mockup parity at 360 and 1280 px, `design-gates`, 320 px, 200% text, keyboard, screen reader names; with `'old'` the built site does not change.

## Not to touch

`src/data/products.json`, `src/lib/pricing.ts`, `src/lib/types.ts`, `src/lib/api*.ts`, `apps-script/`. Part A also leaves `src/lib/cart.ts`, `src/pages/` and `src/scripts/` alone.

## Review

Part A: tk-security and tk-reviewer (Opus), tk-test-breaker (Opus). Part B: the same and all five testers.
