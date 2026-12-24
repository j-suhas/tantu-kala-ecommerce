# Handoff: L3-1 part A, the logic of the new checkout

Branch `task/L3-1-a-logic`. No page uses it yet: the built site is the same as before, file for file.

## What part B calls, in this order

1. **Bag** (`bag.ts`): `getBag()`, `addLine({ slug, qty, personalisation })`, `lineKey(line)`, `setLineQty(key, typed)`,
   `removeLine(key)`, `countPieces()`. Changes come as `cart:changed` on `window` (`BAG_EVENT`), also from another tab.
   Before `addLine` run `checkPersonalisation(product.personalisation, values)`.
2. **Totals** (`checkout-order.ts`): `totals = orderTotals({ lines, products, settings, code, giftWrap, now })`, never
   `computeTotals`. The free-delivery line is `addForFreeDelivery(sameInput)`, **not** `freeDelivery.missing`; `null` means no
   line. "You've got free delivery" follows `freeDelivery.reached`.
3. **First screen**, after a load and after `pageshow` with `persisted`: `const { state, order } = firstStep(bagEvent(totals))`.
   It checks everything in the right order. `order` is the last order of this phone, or `null`.
4. **Screen** (`checkout-machine.ts`): `state = next(state, event)`.
   - After every change of the bag, and after `back`, `toBag` and `newOrder`: `bagEvent(orderTotals(...))`.
   - On `placed`: `toBag` when the bag holds pieces, `newOrder` when it is empty. Neither removes the record.
   - In the bag, when `order` is `Placed`: a link back to it, `next(state, orderEvent(order, Date.now()))`.
   - Payment may show only in the state `placed`. L3-3 also runs `orderEvent` when the tab becomes visible and before a pay
     button works.
5. **Entering the details**: `checkoutKey()` first, every time; `null` means WhatsApp only. Then fill the form from `readDraft()`.
   `saveDraft()` while typing, `checkField(field, value)` on leaving a field. `LIMITS` has the numbers for the counters. No
   `maxlength` on the phone: it would cut a pasted number. For the gift message pass `SETTINGS.giftMessage.maxLength` as third value.
6. **Place order**: `buildOrder({ lines, products, form, totals, giftMessageMax })`. `errors` has the paths that the server uses
   too (`customer.pincode`, `items[0].personalisation.colour`, `offerCode`, `items` for the bag). If ok: `state = next(state, 'place')`,
   then `const step = await sendOrder(payload, { hp })`, then `next(state, step.event)`. It can take 32 seconds and never throws.
7. **The answer**, `step.kind`: `saved` (`order`), `field` (`field`, `message`), `prices` (`detail`), `gone` (`slugs`), `quote`
   (`reason`), `failed` (`message`, `retry`, `known`; WhatsApp always). `failed` without `retry` leads to the state `placeRefused`.
8. **Retry**, only in the state `placeFailed`: `next(state, 'retry')`, then `sendOrder(undefined, { hp })`.
9. **WhatsApp after a failure**: `whatsappLink(orderMessage(unconfirmedOrder(products)))`. Only when that is `null`, take the bag
   (`whatsappItems(lines, products)`) with `key: null`.
10. **After "I've paid"** (L3-3): `saveStatus(order.ref, newStatus)`, or the next visit asks to pay again. Read `lastOrder()`
    again when the tab becomes visible: another tab may have claimed the order.

`sendOrder` saves the key, payload and first send time before sending. After a saved order it clears the details and the
key and takes the ordered pieces out of the bag. The page does none of that itself. All texts are plain text (R-34).

## You will get this wrong

- **Totals at the press.** Read `getBag()` again when she presses, work the totals out from it and compare with what is on the
  screen. This is the only guard after another tab ordered: that tab emptied the bag and ended the key, so an old list on
  this screen would become a second order without a question.
- **The form after the Back button.** The code forgets the old details, but the browser shows the old page with her name still in
  the fields. On `pageshow` with `persisted`, draw everything again from `firstStep` and `readDraft`.
- **"Do not pay yet".** After a load in the state `placeFailed` there is no `step`. Show `UNCONFIRMED` from `checkout-order.ts`.
- **"Is this another order?"** When `step.known` is true, show the message, WhatsApp and that question. Only on yes:
  `freshCheckout()`, then `next(state, 'back')`; she presses "Place order" herself. Never call it on a timer or on load: it is
  the one way to a second order.
- **What was ordered.** The bag can still hold pieces after an order, so the "placed" screen says so. It lists the order from
  the payload, kept before sending, not from the bag. After a reload that list is gone.
- **New prices.** After the step `prices` call `orderTotals` again and draw the summary, the line prices (`totals.lines`) and the
  offer (`totals.offer.label`, never its percentage) from it. Pass that same object to `buildOrder`. For the notice, remember the total
  that was shown before.
- **An empty quantity field.** `setLineQty` ignores it, so put the old number back when she leaves the field.

## Rows for LLD-04 §6

| Store | What | Lifetime |
| --- | --- | --- |
| `localStorage tk_cart_v2` | Cart lines (slug, qty, personalisation) | Ordered pieces go when their order is saved; what was added later stays. v1 `tk_cart_v1` migrated once |
| `sessionStorage tk_checkout_v2` | Form draft (name, phone, address, pincode, city, state, note, gift message, gift wrap, offer code). The message that was sent, with its key and the time it was first sent. After an order only `ended`: the key of that order, not personal | Until the tab closes or the order is saved (K-6). After a refusal without Retry the message goes and its key stays |
| `localStorage tk_checkout_key_v2` | Idempotency key for the next order, the time it was first sent, and up to five earlier keys whose order is saved. Random or a time, **no personal data** | One for all tabs. Replaced when its order is saved, 24 hours after it was first sent, or when the customer says "another order". A tab whose own message has no answer keeps the key of that message. The time goes after a refusal that proves nothing was saved |
| `localStorage tk_last_order_v2` | Ref, total, status, server time (shown), phone time when the order was first sent (age, §4a), claim token, **no personal data** | 7 days. Removed when a newer order or its status cannot be written |

LLD-04 §5 steps 1 and 5 say that the key is in `sessionStorage`; that changes too.

## Results

- After fix round 2. Unit tests: 2,421 pass (49 files). Tests of the local fake script: exit 0. Build: exit 0, and `dist/` is the same as
  the release build this branch was cut from and merged with in round 1 (157 files).
- `check:csp`, `seo`, `urls`, `content`, `ui`, `scope`, `pii` and `deps`: exit 0. No type errors in the new files.
- 35 new rules broken one at a time: 7 were not noticed at first. Each has a test now, and none survived the second run.

| File | Minified and gzipped |
| --- | --- |
| `bag.ts` | 1,061 bytes |
| `checkout-machine.ts` | 471 |
| `form-checks.ts` | 1,389 |
| `checkout-store.ts` | 1,822 |
| `checkout-order.ts` | 2,986 |
| All five in one file, with `api.ts` and `pricing.ts` | 10,746 |

## Open points

- **Name with a comma:** the contract refuses it (ruling 1). To allow it, change `contract.json`, the form and the script together.
- **A second order is still possible** in these cases: the answer was lost, more than 24 hours passed and she orders in another tab; the browser refuses
  `localStorage` and two tabs are open; the customer says "another order" though it is the same.
- **Privacy page:** it says "The order form is not saved in your browser". With the new checkout the form is kept while the tab
  is open (K-6), so that sentence must change when the switch leaves `'old'`.
- `orderMessage` begins with "I tried to place an order on your site, but I did not get a confirmation". For the switch
  `'whatsapp'` part B needs another first sentence, and `whatsapp.ts` is not ours to change here.
- LLD-04 §2 should show the extra arrows (ruling 5).
- After new prices, new offers or a new free-delivery line are known only for the bag that was sent (ruling 29).
- `later`: `source` is not sent; `tidyPhone` in `api.ts` repeats the phone pattern of `form-checks.ts`.

## Not verified

A real browser or phone, real storage limits, the real script. Speed on a slow phone: the free-delivery amount took 2 to 8 ms
on this laptop.

## Lesson for the lead

- **Concept:** a retry must send what was sent, not what is on the screen now. So the payload is stored first and read back.
- **What to check:** in part B, search for `createOrder(`, `orderSaved(` and `newKey(`: a page should call none of them.
- **Mistakes made:** the first free-delivery function was right but tried every rupee from 1 and took 24 to 68 ms on a laptop.
  Measuring showed it, not the tests. One test also expected "no key" after a key had already been made.

- **Fix round 1:** I had tested storage that is broken from the start, never storage that breaks halfway, and one tab, never two.
  The tester did both. Ask of every value kept in the browser: what if it is gone, old, or written by another tab?

- **Fix round 2:** both Majors came from round 1. "The bag is empty after an order" stopped being true with F4, and "nobody else
  writes there" was never true. After a repair, go through your own rulings and ask of each reason: does it still hold?

### Observation
kind: check-caught
skill/agent: tk-data
what happened: breaking rules one at a time showed that no test noticed when an edited order sent the old payload.
what should change: for "keep the first" and "keep the last" rules, always test the second write.
evidence: `tests/unit/checkout-store.test.ts`, "a new payload takes the place of the one before"
