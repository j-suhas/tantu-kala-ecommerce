# Handoff: L3-1 part A, the logic of the new checkout

Branch `task/L3-1-a-logic`. No page uses it yet: the built site is the same as before, file for file.

## What part B calls, in this order

1. **Bag** (`bag.ts`): `getBag()`, `addLine({ slug, qty, personalisation })`, `lineKey(line)`, `setLineQty(key, qty)`,
   `removeLine(key)`, `countPieces()`. Changes come as `cart:changed` on `window` (`BAG_EVENT`), also from another tab.
   Before `addLine` run `checkPersonalisation(product.personalisation, values)`.
2. **Totals**: `orderTotals(...)` from `checkout-order.ts`, never `computeTotals` (F12, below). For the free-delivery line use `addForFreeDelivery(sameInput)`, **not**
   `freeDelivery.missing`. `null` means no line; "You've got free delivery" follows `freeDelivery.reached`.
3. **Screen** (`checkout-machine.ts`): `state = next(state, event)`, starting at `empty`.
   - After every change of the bag: `bagEmpty`, `bagReady` or `bagQuote`. Send it again after `back` and `newOrder`,
     because `placing` and `placeFailed` ignore it.
   - On load: if `pending()` holds a payload, send `unfinished` (Retry and WhatsApp). Otherwise, if the bag is empty and
     `lastOrder(Date.now())` holds an order, send `orderEvent(order, Date.now())`.
   - Payment may show only in the state `placed`. L3-3 also runs `orderEvent` when the tab becomes visible and
     before a pay button works.
4. **Form** (`form-checks.ts`): `checkField(field, value)` on leaving a field; `saveDraft()` / `readDraft()` while typing.
   `LIMITS` has the numbers for the counters. No `maxlength` on the phone: it would cut a pasted number.
   For the gift message pass `SETTINGS.giftMessage.maxLength` as third value.
5. **On entering the details**: `checkoutKey()`. `null` means WhatsApp only. The key is one for all tabs.
6. **Place order**: read `getBag()` again at the press, then `buildOrder({ lines, products, form, totals, giftMessageMax })`. `errors` has the paths that the
   server uses too (`customer.pincode`, `items[0].personalisation.colour`, `items` for the bag).
   If ok: `state = next(state, 'place')`, then `const step = await sendOrder(payload, { hp })`, then `next(state, step.event)`.
   It can take 32 seconds and never throws.
7. **The answer**, `step.kind`: `saved` (`order`), `field` (`field`, `message`), `prices` (`detail`, wait for a new press),
   `gone` (`slugs`), `quote` (`reason`), `failed` (`message`, `retry`, `known`; WhatsApp always).
8. **Retry**: `next(state, 'retry')`, then `sendOrder(undefined, { hp })`. Never build the payload again for it.
9. **WhatsApp**: `whatsappLink(orderMessage({ items: whatsappItems(lines, products), total, name, city, key }))`. After a failure
   take the lines from `pending()?.items`, or from the bag. Choices are never cut any more.
10. **After "I've paid"** (L3-3): `saveStatus(order.ref, newStatus)`, or the next visit asks to pay again. Read `lastOrder()`
    again when the tab becomes visible: another tab may have claimed the order.

`sendOrder` saves the key, payload and first send time before sending. After a saved order it clears the details and the
key and takes the ordered pieces out of the bag. The page does none of that itself. All texts are plain text (R-34).

## What part B must do for F3, F4 and F12

- **F3, one key for all tabs.** When `step.known` is true, show the message, the WhatsApp button and the question "Is this
  another order?". Only when the customer says yes: `freshCheckout()`, then `next(state, 'back')`. She then presses
  "Place order" herself. Never call `freshCheckout()` by itself, on a timer or on load: it is the one way to a second order.
- **F4, the bag after an order.** The bag can still hold pieces when the order is saved. The "placed" screen must say so ("There
  are still 2 pieces in your bag") and must take the list of what was ordered from the payload it sent, kept before sending,
  not from the bag. After `newOrder`, send the bag event again.
- **F12, new prices.** Show only what `orderTotals(input)` gives, and pass that same object to `buildOrder`. After the step
  `prices`, call `orderTotals` again and draw the summary, the line prices (`totals.lines`) and the offer
  (`totals.offer.label`, not its percentage) from it. The next press then goes through. Old and new total for the notice: the one shown before, and the new one.

## Rows for LLD-04 §6

| Store | What | Lifetime |
| --- | --- | --- |
| `localStorage tk_cart_v2` | Cart lines (slug, qty, personalisation) | Ordered pieces go when their order is saved; what was added later stays. v1 `tk_cart_v1` migrated once |
| `sessionStorage tk_checkout_v2` | Form draft (name, phone, address, pincode, city, state, note, gift message, gift wrap, offer code). The message that was sent, with its key and the time it was first sent | Until the tab closes or the order is saved (K-6). The sent message also goes after a refusal without Retry |
| `localStorage tk_checkout_key_v2` | Idempotency key for the next order, the time it was first sent, and up to five earlier keys whose order is saved. Random or a time, **no personal data** | One for all tabs. Replaced when its order is saved, 24 hours after it was first sent, or when the customer says "another order". The time goes after a refusal that proves nothing was saved |
| `localStorage tk_last_order_v2` | Ref, total, status, server time (shown), phone time when the order was first sent (age, §4a), claim token, **no personal data** | 7 days. Removed when a newer order or its status cannot be written |

LLD-04 §5 steps 1 and 5 say that the key is in `sessionStorage`; that changes too.

## Results

- After fix round 1. Unit tests: 2,341 pass. `npm run test:uat`: 88 pass, 0 fail, 12 todo. Build, types of the new files, `check:*`: pass.
- `dist/` is equal to the build of the release: 157 files, no difference.
- Rules broken one at a time: 44 before the fix round, 32 of the repairs. Six gaps were found; five have a test now, the sixth
  changes nothing that can be seen (a quote is never free).
- All 18 fault tests of the tester pass as normal tests. Two of his tests had to change with F3, because a saved order now ends
  the key in every tab: "storage gets blocked between two tries" is two cases, and "a copy of the tab" loses its answer first.
- "Add X more": 3,000 made-up bags.

| File | Minified and gzipped |
| --- | --- |
| `bag.ts` | 1,021 bytes |
| `checkout-machine.ts` | 451 |
| `form-checks.ts` | 1,389 |
| `checkout-store.ts` | 1,444 |
| `checkout-order.ts` | 2,475 |
| All five in one file, with `api.ts` and `pricing.ts` | 9,880 |

## Open points

- **Name with a comma:** the contract refuses it (ruling 1). To allow it, change `contract.json`, the form and the script together.
- **A second order is still possible** in these cases: the answer was lost and more than 24 hours passed; the browser refuses
  `localStorage` and two tabs are open; the customer says "another order" though it is the same.
- **Privacy page:** it says "The order form is not saved in your browser". With the new checkout the form is kept while the tab
  is open (K-6), so that sentence must change when the switch leaves `'old'`.
- `orderMessage` begins with "I tried to place an order on your site, but I did not get a confirmation". For the switch
  `'whatsapp'` part B needs another first sentence, and `whatsapp.ts` is not ours to change here.
- LLD-04 §2 should show the extra arrows (ruling 5).
- `later`: `source` is not sent; `tidyPhone` in `api.ts` repeats the phone pattern of `form-checks.ts`; the content check should
  refuse a product with more than 5 choices or an engraving longer than 60 characters.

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

### Observation
kind: check-caught
skill/agent: tk-data
what happened: breaking rules one at a time showed that no test noticed when an edited order sent the old payload.
what should change: for "keep the first" and "keep the last" rules, always test the second write.
evidence: `tests/unit/checkout-store.test.ts`, "a new payload takes the place of the one before"
