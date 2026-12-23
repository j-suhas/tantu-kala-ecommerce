# Handoff: L3-1 part A, the logic of the new checkout

Branch `task/L3-1-a-logic`. No page uses it yet: the built site is the same as before, file for file.

## What part B calls, in this order

1. **Bag** (`bag.ts`): `getBag()`, `addLine({ slug, qty, personalisation })`, `lineKey(line)`, `setLineQty(key, qty)`,
   `removeLine(key)`, `countPieces()`. Changes come as `cart:changed` on `window` (`BAG_EVENT`), also from another tab.
   Before `addLine` run `checkPersonalisation(product.personalisation, values)`.
2. **Totals**: `computeTotals(...)`. For the free-delivery line use `addForFreeDelivery(sameInput)`, **not**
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
5. **On entering the details**: `checkoutKey()`. `null` means WhatsApp only.
6. **Place order**: `buildOrder({ lines, products, form, totals, giftMessageMax })`. `errors` has the paths that the
   server uses too (`customer.pincode`, `items[0].personalisation.colour`, `items` for the bag).
   If ok: `state = next(state, 'place')`, then `const step = await sendOrder(payload, { hp })`, then `next(state, step.event)`.
   It can take 32 seconds and never throws.
7. **The answer**, `step.kind`: `saved` (`order`), `field` (`field`, `message`), `prices` (`detail`, wait for a new press),
   `gone` (`slugs`), `quote` (`reason`), `failed` (`message`, `retry`; WhatsApp always).
8. **Retry**: `next(state, 'retry')`, then `sendOrder(undefined, { hp })`. Never build the payload again for it.
9. **WhatsApp**: `whatsappLink(orderMessage({ items: whatsappItems(lines, products), total, name, city, key }))`. After a failure
   take the lines from `pending()?.items`, or from the bag.
10. **After "I've paid"** (L3-3): `saveStatus(newStatus)`, or the next visit asks to pay again.

`sendOrder` saves the key, payload and first send time before sending, and clears details, key and bag after a saved
order. The page does none of that itself. All texts are plain text (R-34).

## Results

- Unit tests: 2,035 pass. `npm run test:uat`: exit 0. Build, types of the new files, `check:*`: pass.
- `dist/` before and after: 155 files, no difference.
- 44 rules broken one at a time: tests failed for 42. One gap is closed with a new test; the other changes nothing
  that can be seen (a quote is never free).
- "Add X more": 3,000 made-up bags.

| File | Minified and gzipped |
| --- | --- |
| `bag.ts` | 977 bytes |
| `checkout-machine.ts` | 451 |
| `form-checks.ts` | 1,320 |
| `checkout-store.ts` | 883 |
| `checkout-order.ts` | 2,031 |
| All five in one file, with `api.ts` and `pricing.ts` | 8,913 |

## Open points

- **Name with a comma:** the contract refuses it (ruling 1). To allow it, change `contract.json`, the form and the script together.
- **Two tabs opened separately** have a key each. When one order is saved the other tab's bag empties, but two presses
  at the same moment make two orders. The server cannot see that they belong together.
- `orderMessage` begins with "I tried to place an order on your site, but I did not get a confirmation". For the switch
  `'whatsapp'` part B needs another first sentence, and `whatsapp.ts` is not ours to change here.
- LLD-04 §6 should list `status` in `tk_last_order_v2` (ruling 4), and §2 the extra arrows (ruling 5).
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

### Observation
kind: check-caught
skill/agent: tk-data
what happened: breaking rules one at a time showed that no test noticed when an edited order sent the old payload.
what should change: for "keep the first" and "keep the last" rules, always test the second write.
evidence: `tests/unit/checkout-store.test.ts`, "a new payload takes the place of the one before"
