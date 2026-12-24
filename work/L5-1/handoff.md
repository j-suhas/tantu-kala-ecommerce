# Handoff: L5-1, the script half

- Branch: `task/L5-1-status`, not pushed. Rulings: `rulings.md`.

## Done

- `order.status` in `apps-script/Status.gs`, two lines in `Router.gs`, tests in `tests/gs/status.test.mjs`.
- `tests/gs/limits.test.mjs`: two lines that expected "not built" for this action.
- README of the script: new words of the Log, and "What the customer sees of the parcel".

## Patches for the lead (both pass `git apply --check`)

- `guards.patch` (`tests/contracts/guards.mjs`, `tests/unit/contracts.test.ts`): the test guard takes ten digits inside a long tracking number for a phone. It belongs to tk-security. Without it my tests of long numbers go around the guard (`askPlain`).
- `lld.patch`: the rules of rulings 2 to 6 in LLD-06, and one half sentence in LLD-05.

## Threats

| Threat | Test in `tests/gs/status.test.mjs` |
| --- | --- |
| R-22 | same reply to the letter for 16 kinds of wrong pair, same calls to Google, tries, fixed reply fields |
| R-24, R-25 (script side) | nothing of reference or phone in Log, cache, console or reply; an address with both in it reads nothing |
| R-48 | hostile templates in Settings, numbers with signs, unlisted courier |

The page side of R-24, R-25 and R-48 is still open.

## Steps for the test Sheet

After the lead has brought the script to the test copy. No new permission, property or tab.

1. Place an order from a v2 build with your own phone. Note its reference.
2. Look it up with reference and phone. Until the page exists, the lead sends the message `order.status` to the test address.

| Do this in **Orders** | Expected answer | **Log** |
| --- | --- | --- |
| nothing | `Placed` and a time | `OK` |
| ask with another phone | not found | `NOT_FOUND`, `OTHER_PHONE` |
| ask with another reference | not found, the same sentence | `NOT_FOUND`, `NO_ORDER` |
| Mark paid, then Mark shipped with `EM000000000IN` | `Shipped`, India Post Speed Post, the number, the link to India Post | `OK` |
| type your phone in `consignment` | `Shipped` and the courier, no number, no link | `OK`, `TRACKING` |
| type a number of 13 digits in `consignment` | the number, all 13 digits | `OK` |
| type your phone in `phone` as `0` and the ten digits | still found | `OK` |
| copy the row | not found | `NOT_FOUND`, `REF_TWICE` |
| delete the copy, then ask six times with another phone | the sixth: too many tries. The right phone too, for ten minutes | `RATE_LIMITED`, `LOOKUPS` |

3. Look at `ms` in **Log** for a wrong phone and a wrong reference: about the same. The page waits 10 seconds.

## For the page half

- `trackingUrl` can be the start page of a courier, without the number. Then show the number with a Copy button (OPS-8). Test it with `url.includes(encodeURIComponent(number))`.
- Courier, number and link can each be missing, also for `Shipped`.
- `SERVER` with `retryable: false` can come for a right pair: offer WhatsApp, and do not say that the order is not found.

## Later

- `review.create` (L5-2) can use `matchingOrder_`, `countTry_` and `forgetTry_`. `matchingOrder_` has the action name written in it.
- MIG-1: old orders need `statusAt` and one whole phone in `phone`.
- The nightly check could name orders whose tracking number is left out. Today only the Log does, when a customer asks.

## Not checked

Anything at Google: how long one read of 32 columns takes in a large tab, and whether both kinds of wrong pair take the same time there. Types: `astro check` is not installed here. The formats of the couriers' numbers are from my own knowledge, not looked up. Browser tests were not run: no page changed.

## Lesson for the lead

- Concept: "looks like a phone" depends on the cell. In a review ten digits are a phone; in a tracking number they are often the number itself. One rule for both hides something real or lets something private out.
- What to check: ask which mistake each rule prefers, and who notices it. Here a number held back leaves a word in the Log.
- Mistakes: my first version would have shown the word "tomorrow", typed in `consignment`, as a tracking number. A test with odd cells found it. I also started a type check that is not installed and waited for an answer; I stopped it.
- `check:pii` reads only files that git knows. My first green run had not seen the new files; after the commit it found two made-up values. So run it after `git add`.
