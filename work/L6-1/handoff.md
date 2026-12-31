# Handoff: L6-1 part A, the script half

- Branch: `task/L6-1-a-script`, not pushed. Rulings: `rulings.md`.

## Done

- **Make payment link** and `order.payInfo`: `apps-script/PayLink.gs`, handler and three sentences in `Router.gs`.
- **Log off-site order**: `apps-script/Offsite.gs`, on the save of `Saving.gs`.
- Small changes so that it can be shared: `Orders.gs` (`orderWork_` taken out of `createOrder_`, nothing else moved) and `Saving.gs` (`isByOwner`: no email, no public limits).
- Tests: `tests/gs/paylink.test.mjs`, `tests/gs/offsite.test.mjs`; the lists in `envelope.test.mjs` and `limits.test.mjs`.
- README for the owner.

## Patches for the lead (made against `release/launch`)

- `shared.patch (applied)`: the two menu items in `Menu.gs`, and their names in `tests/gs/harness.mjs`. **Without it nobody can start them.** After PB-2 the lines around may have moved.
- `lld.patch (applied)`: LLD-06 sections 3 and 6.
- `envelope.test.mjs` has a list of public functions: PB-2 changed the same line, so keep the names of both.
- `task/L5-1-status` changes the same line in `tests/gs/limits.test.mjs` ("actions of later tasks"): after both only `review.create` is left. In `Router.gs` both add lines next to each other: keep all.

## Threats

| Threat | Test |
| --- | --- |
| R-05 | `paylink`: the reply holds the amount only, no address from the Sheet |
| R-08 | `paylink`: nine changed amounts, no amount and no link |
| R-09 | `paylink`: each status, a quote on its last second and after it |
| R-23 | `paylink`: wrong tokens for each status, no secret, a short one, an example |
| R-24 | both: behind the `#`, and in no log, cache, email, tab or fault text. The page side is part B |
| R-32 | `offsite`: formulas typed in each field stay text |
| R-33 | `offsite`: no page of ours, HTML shows as text |

R-53 (headers of `/pay/`) belongs to part B.

## Steps for the test Sheet

After the patch, and after the lead has brought the script to the test copy. No new permission, property or tab. `ENV` is `test`, and `SITE_URL` is not the live shop.

| Do this | Expected |
| --- | --- |
| **Log off-site order**: Enter, `1` and part of a name, name, your phone, address with pincode | the last window shows pieces and total |
| type `6`, then `wrap` | the total goes up by the fee |
| OK | **Orders**: one row, `Placed`, `whatsapp`, the same total, `key` starts with `offsite:`. **OrderItems**: its lines. **Customers**: the phone. The window has a message with a link |
| the same again, all the way to OK | it names the first order; **No**, close, **Yes**: no second row |
| channel `3`, a piece, name, phone, **no** address, Enter three times, OK | `in-person`, delivery 0, one line `quote`, a last day in `quoteValidUntil`, reason in `ownerNotes` |
| `other 2 test dolls`, `500`, `89`, a reason | total 589 |
| close a window in the middle, then **No** | the same window again |
| **leave a window open for seven minutes**, then go on | not known: write down what Google does. Nothing may be saved twice |
| **Make payment link** twice on one order | the same link both times |
| set it to `Cancelled`, then `Paid`, and make a link | no link, and the window says why |

`order.payInfo` can be tried with the page of part B, or with a message from the lead: `Log` then has `OK`, `CLOSED`, `ALREADY_PAID` or `TOKEN`.

## For part B

- The link is `/pay/#ref=…&t=…`. `src/lib/urls.ts` still builds `/pay/?ref=`: that one must go (R-24).
- `ALREADY_PAID` also comes for `Payment claimed`.

## Later

- L6-3 "Quote a request": `ownPriced_`, `paymentMessage_` and the ten days are ready for it.
- Fill in name and address of a customer who ordered before, by phone.
- If Google ends a run while a window is open, keep what was typed. That puts customer data in a cache, so it needs tk-security.

## Not checked

Anything at Google: how long a window may stay open (a run may end after six minutes), how a long text looks in Google's window, whether a line break in a pasted address survives, and whether text can be copied from the window on a phone. The menu of Sheets does not exist in the phone app, as far as I know: the owner needs a browser on a computer. Types: `astro check` is not installed. Browser tests: no page changed.

## Lesson for the lead

- Concept: "saved once" has two halves. A key catches the same window; only a question catches the same order typed again.
- What to check: ask for the way back at each window. Here every one either asks again or keeps what was typed.
- Mistakes: reading my own finished code once more, line by line, found two texts that were not true after a fault, and a last window that lost its total. All tests were green before that. One of my commands also tried to read an environment file, only to look up the shop's address. The hook refused it, rightly. The address was in LLD-06 already.
