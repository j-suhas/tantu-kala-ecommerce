# data: OPS-MENU part B, Quote a request (2026-12-26) · model Opus 5.6 · seeds 1 to 110

Tested: `task/OPS-MENU-b-quote` at cbe86b5, through the real `.gs` files with the stand-ins of `tests/gs/harness.mjs`. Nothing ran at Google.
Charters: data and owner-ops, on the lead's brief.

- `tests/gs/quote-weeks.mjs`: 21 days with about 14 things a day, against a record of its own. Requests from the site and by hand, quotes, second quotes,
  claims, Mark paid, Undo, refunds, both jobs, hand edits, sorts, copies, deletions, an archive tab, Erase, and Google away at a random call of a quote, Mark paid or the morning job.
  After every step it compares every order, every request and some links, and each night all links.
- `tests/gs/quote-faults.test.mjs`: one test for each fault, and each refusal with its step done word for word.

**Result: 1 Blocker, 4 Major, 6 Minor.** The 11 failing tests are D1 to D10 (D1 has two). They make `npm test` red until the repairs are in.

## Findings

| # | Sev | Finding | Steps | Expected (source) | Actual |
| --- | --- | --- | --- | --- | --- |
| D1 | Blocker | After a cancelled row is deleted or moved to an archive tab, another price closes the good order and makes none. The request can never be quoted again | Quote 1500, quote 1700, delete the `Cancelled` row, quote 1800 | A new order (LLD-06 §6); "It goes on from there" (README) | The key counts the rows that are left, so it is `quote:RQ:2` a second time. The order of 1789 is already `Cancelled`, its link is shut, and the window says "Google did not answer … choose Quote a request once more", each time. If the new order has the same details as the one with that key, the window says that the cancelled order "is saved" |
| D2 | Major | With **Orders** sorted, the details of an older order count | Quote, correct the address, quote, correct it again, set to `Cancelled`, sort the newest to the top, quote | Name, phone and address of the last order (ruling 51) | "The last one" is the lowest row, so the parcel gets the old address or phone. The last window does show it |
| D3 | Major | The replaced order is paid after all, and nothing connects it with the request | Quote 1500, quote 1700, Mark paid on the first | "Sets the request of a quote to `Accepted`" (LLD-06 §6), or a window that says what to do | "is Paid." and no more. The request stays `Quoted`, the second order stays open, the list asks for a reminder to a customer who paid, then that order and the request become `Expired`. The dashboard misses one converted request |
| D4 | Major | A refund on the replaced order locks the open one | As D3, then set the first to `Cancelled` (README, Refund), quote again | A step that works | "more than one order that is not cancelled" names an order that is `Cancelled`, and says to set it to `Cancelled`. She can go round for ever. Cancelling the good order too ends in "choose Log off-site order" |
| D5 | Major | Erase misses the request when the phone was put right in the order, where the README sends her | Request with a wrong phone, quote, correct `phone` in the order, Erase with the right phone | Nothing of the customer stays (R-57), or the window says what does | "Erased: 1 order." The request keeps name, address and what they wrote, and says `Quoted`. With the wrong phone it is the other way round: the order keeps them |
| D6 | Minor | A `ref` in two rows is called a fault at Google | Copy the row of the order, empty `key`, forget the new `ref`, quote another price | "This reference is in two rows of Orders" | "Google did not answer … once more", each time. Nothing was written. The nightly email names the copy |
| D7 | Minor | A copied row that keeps its `key` is taken for an order of this request | Cancel the order, copy its row for another customer without emptying `key`, quote again | No order of another customer changes | The other customer's order becomes `Cancelled`, and the new one has their name and phone. It takes a slip against the README, and the windows show the other name |
| D8 | Minor | Two windows send her to each other | Delete the row in **Requests**, let the quote end, Make payment link | A step that works | "choose Quote a request for RQ-…", and there "no request with this number … Click its row" |
| D9 | Minor | A request she writes down needs a number that nobody explains | Type `RQ-260101-0001` in `id`, quote | The rule, in the window or the README | "is not like RQ-260101-AAAA". 0, 1, I and O are not allowed, and the README does not say how to write a request down |
| D10 | Minor | A selected request without a number | Leave `id` empty, click the row, quote | "This request has no number" | "No request is selected. Type its number" |
| D11 | Minor | README, "Closed since the last list": "To open one again, set it back to `Placed`" | Do it with a quote | It is open for some days | Its link stays shut, and it is `Expired` again the next morning. Only Quote a request works. No test: a sentence in the README |

## Smallest repairs

- **D1, D2, D4, D6, D7:** only `readQuote_`. Sort `mine` by the number at the end of `key`; `count` is the highest number; `alive` is what is not `Cancelled`, and only without
  such an order the last one with a payment; refuse two rows with one `key`, and a `ref` of `mine` that is in two rows of Orders. I tried this on a scratch copy: these tests pass, and so do all 46 of `quote.test.mjs`.
- **D3:** when `key` names a request whose `orderRef` is another order, Mark paid says so: which order is still open, set it to `Cancelled`, and the request to `Accepted`.
- **D5:** Erase looks for the request that `key` or `orderRef` joins to the order, and names it when its phone is another one: correct the phone there, then erase again.
- **D8 to D11:** words.

## What held

110 seeds with 2,310 days (the references were random there; since they come from the seed, 1 to 30 ran again and held): 5,069 quotes, 1,356 of them renewed and 1,243 replaced an open order, 1,946 repeated after a fault at Google. Going round D1 to D5, all of this was true after every step:

- **Totals:** no saved total changed, except where she typed in the cell. Each quote has one line `quote` with the right goods, pieces and units.
- **Open orders:** at most one for each request, also after a fault. Two only where she opened an old one by hand.
- **Other customers:** each quote left every other order as it was, compared as text.
- **Links:** opened 157,000 times. The amount came only for `Placed`, without a payment, until the last day, with a row that adds up. It was always the total of the record.
- **Same story:** where request and order did not fit together, she had changed one by hand or a window had told her to.
- **Morning list:** new orders, claims, reminders, quotes that end soon, closed orders and requests without an answer, by reference and by count. Quotes used up no limit of a day.
- **Numbers:** orders, revenue, units, requests received, quoted and converted as in the record.
- **Refusals:** each one changed nothing. Followed word for word, all others than D4, D6, D8 and D9 led to a quote or a true end.
- **Does the model see faults?** I planted eleven in copies of the scripts (`more` in `runWeeks`). It found ten, one of them (a renewed order that stays `Expired`) only on 5 of 12 seeds. The eleventh changes nothing: the total is compared as well.

## Not covered

- Nothing ran at Google: the length of the windows, how long they stay open, real sorts and filters.
- Core check in the browser and the two wildcards drawn (explorer, devices): part B has no page.
- There is no dashboard tab yet. I worked out the numbers of METRICS (orders, revenue, units, requests received, quoted, converted) from the cells.
- Paid orders moved to the archive, and Google away during Erase or the nightly job.
- The simulation goes round D1 to D5 (`known`). Set it to `false` after the repair: the model may then need the wording chosen for D3 and D5.

## For later

- After a refund the request stays `Accepted`, so count converted requests by the status of the order, not of the request.
- Lines in **OrderItems** without an order hold what the customer asked for, and Erase cannot find them. The nightly email names them for deletion.
- A copied row with a `ref` of her own, typed in the ten minutes before the morning list, is a new order in two lists (part A).
