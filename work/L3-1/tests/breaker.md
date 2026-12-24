# breaker: L3-1 part A (24 Dec 2026) · Opus · seed L3-1

Branch under test: `task/L3-1-a-logic` at `56327ad`. Tests: `tests/unit/l3-1-a-break.test.ts`.
Rounds: core (totals by hand: 269 and 1,279 agree), edge, attack, wildcard data (returning customer, old bag, other tab).
The second wildcard, visual, needs a page and was not done.

Covered: the five new modules, and api.ts, api-guards.ts, pricing.ts and whatsapp.ts through them. The replies come from a
faked `fetch`, or from a small model of the server rules in LLD-05 §2 and LLD-06 §2.
Not covered: a browser or phone, real storage limits, the real script, CORS, how part B will use this, speed on a phone.

Every known fault is an `it.fails` test with its number. Each one was also run as a normal `it`: it failed for the reason below.

| # | Sev | Finding | Steps | Expected (source) | Actual |
| --- | --- | --- | --- | --- | --- |
| F1 | Major | The record of the last order stays old when it cannot be written. `checkout-store.ts:86` and `:107` ignore the `false` of `set()` | A: order 1 (269) is Placed and unpaid. Storage is full. Order 2 (1,279) is Placed. Reload. B: writing fails at "I've paid". Reload | Payment only for the order just made; a claim is kept (ruling 4) | A: the pay screen shows order 1 with 269. B: the pay screen shows again, so she can pay twice |
| F2 | Major | The key lives in storage only. When storage is blocked or cleared while the page is open, `checkoutKey()` (`checkout-store.ts:49`) makes a new one | Place order, answer lost, storage blocked or cleared, then "Place order" again | One key per checkout (R-12) | Two orders. Retry sends nothing and says "We can't take this order on the site just now", though it may be saved |
| F3 | Major | A new tab, or a tab that cannot store its key, makes a second order. The bag is shared, the key is not | Answer lost in tab 1. Place the same bag in tab 2. Or: tab 2 places first, an hour later Retry in tab 1 | R-12. The handoff names only two presses "at the same moment" | Two orders. No timing is needed. LLD-04 §6 keeps the key in `sessionStorage`, so this is for the lead |
| F4 | Major | `orderSaved()` empties the whole bag, also pieces that are not in the order (`checkout-store.ts:88`) | Send bag A, no answer. Add piece B. Retry | The order has A (by design); B stays in the bag | Bag empty, B is in no order and nothing says so |
| F5 | Major | `saveStatus()` (`checkout-store.ts:105`) does not ask which order | Order 1 in tab 1, order 2 in tab 2, "I've paid" in tab 1 | Order 1 is claimed | Order 2 is stored as `Payment claimed`: the next visit thanks her for an order that is not paid |
| F6 | Minor | "Add X more for free delivery" shows when delivery costs 0 (`checkout-order.ts:195`). Major on the day the shop sets `standard: 0` | `shipping: { standard: 0, freeAbove: 599 }`, one piece of 250 | Nothing to promise | 498 |
| F7 | Minor | A pasted name with a no-break, narrow or thin space is refused (`form-checks.ts:50`) | Name `Asha<U+00A0>Sample` | Taken, or a message that helps | "Please write the name in letters ... Spaces, dots and hyphens are fine." She sees nothing wrong. The contract refuses it too, so the form should make it a normal space |
| F8 | Minor | An option with an outer space in the product file can never be chosen (`form-checks.ts:133`) | Options `"Red "`, `"Blue"`; choose `"Red "` | It can be ordered | "Please choose an option" every time. No content check looks at options today |
| F9 | Minor | A code that `settings.mjs` accepts but the contract does not blocks the order (`checkout-order.ts:78`). Ruling 6 covers only codes that are not applied | Code `NEW` or `RAKHI-10`, 10% off, applied | The order goes through, or the code is refused at once | The payload breaks the contract at `offerCode`; that reply leads to WhatsApp only |
| F10 | Minor | WhatsApp cuts the choices of a piece at 80 characters (`whatsapp.ts:68`, not in part A) | Two engraved texts of 60 | The whole text | The second text ends in "…" |
| F11 | Minor | `pending()` does not know that the answer was "WhatsApp only" | Hidden field filled, `SERVER` without retry, or `field: "key"`; then reload | No Retry (LLD-05 §2) | `pending()` gives the payload, so handoff step 3 shows Retry. Seen in a run, no test: the right repair is a choice |
| F12 | Minor | After `PRICE_CHANGED` the same press is refused for ever when the page only works its totals out again; the handoff does not say what to pass | Old page with 160, server has 180, press twice | The next press uses the new totals (LLD-04 §3) | Refused each time. `{ ...totals, ...step.detail.totals }` gets through. Part B must do that or load the page again |
| F13 | Nit | `addForFreeDelivery` with odd settings | Free-delivery code, 24, 49 and 200 lines | Quick | On this laptop 26 to 58 ms, 57 to 108 ms and 683 to 1,570 ms. With 599 and 24 lines: 10 to 24 ms |

Result: 0 Blocker, 5 Major, 7 Minor, 1 Nit

## The six outcomes

1. **Payment without a confirmed order: not reached** in 30 kinds of broken reply, 10 broken records, 5 clock jumps and every state with
   every event. **Payment for another amount than the order just made: reached** (F1). The amount was confirmed, for the order before.
2. **Two orders: reached** (F2, F3). Not reached in one tab with storage that works or gets full after the key is stored: 400 random visits
   (120 of them stay in the suite), reload while sending, lost answers, edits, three presses at once, a copied tab.
3. **Another order than she sees: reached** (F4). 500 random bags and forms: the payload passed the contract and gave the totals shown.
4. **A customer who cannot order: reached in small cases** (F7, F8, F9, F12). 22 names in 8 scripts, 9 ways to write a phone and 6 bags of
   rubbish went well.
5. **Personal data that stays: not reached**, also with storage that gets full halfway. When the browser refuses to remove, the
   data stays until the tab closes; no code can help that.
6. **A wrong "Add X more": reached only with `standard: 0`** (F6). 2,000 random bags held (800 stay in the suite), also with two pieces and with sale pieces.

## For part B and L3-3

- A saved order empties the payload and the bag at once, so keep the lines before sending if the screen lists them.
- Read `lastOrder()` again when the tab becomes visible: another tab may have claimed the order.

## Numbers

`npx vitest run`: 2,174 pass, 12 skipped, 0 fail. New file: 151 tests, 18 of them `it.fails`.
