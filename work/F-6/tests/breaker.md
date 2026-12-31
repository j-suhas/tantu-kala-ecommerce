# breaker: F-6 (2026-12-24) · model Opus 5.6 · seed F-6

Rounds: core, edge, attack, wildcards `flows` and `data`. F-6 has no page, so the two wildcards were done on the
messages, the rows and the local fake, without their persona, device and network.

Covered: all `.gs` files through the real `doPost`, with the stand-ins of `tests/gs/harness.mjs`; the local fake
over HTTP with `createOrder` of `src/lib/api.ts`; v1 against the version before F-6; `core-order` in the browser.

## Findings

| # | Sev | Finding | Steps | Expected (source) | Actual | Test |
| --- | --- | --- | --- | --- | --- | --- |
| B1 | Major | A saved order can be overwritten. `addRows_` (`Sheet.gs:120-130`) reads the last row, then writes to the place it worked out. Orders, OrderItems and Customers use it | Three orders are saved. A fourth is between `getLastRow` and `setValues`. The owner inserts a row in the middle, or adds an order of his own at the bottom | An order that got `ok: true` stays (outcome 1) | The third order is gone, or the owner's own row is. The fourth has `ok: true`. The gap is a few calls to Google, so it is rare, but nobody would notice. v1 used `appendRow` | two `test.fails` "B1" |
| B2 | To check at Google. Blocker if true | The second look inside the lock may be answered from memory. `createOrder_` reads Orders before the lock (`Orders.gs:12`), `saveOrder_` reads it again after `tryLock` (`Orders.gs:31`, `187`), with no `flush()` in between. **I did not prove that Google does this.** I ran a model of a script that remembers what it read until the next `flush()` | In the model: two customers, or two copies of one message, both read, then one waits for the lock | Two customers: two rows. Two copies: one reference (R-10, R-12) | In the model the second overwrites the first, and both get `ok: true` with different references. With a `flush()` right after `tryLock`, the same model gives the right result in both cases | two `test.fails` "B2 (model)" |
| B3 | Minor | For up to a minute after a fetch, a rebuilt site and the script disagree, and the script calls the page wrong (`PriceList.gs:45`). LLD-06 §3 decided this ("current, whatever build ID"), but it reaches outcomes 2 and 3 | An order makes the script fetch. 30 s later the site is rebuilt. A customer on the new page orders a new piece, or one whose price fell | The order is saved, or "try again" | New piece: `UNAVAILABLE`, "Remove it to continue". Lower price: `PRICE_CHANGED` with the **old**, higher total. If the customer accepts, the order is saved at 269 while the site says 179. After 61 s the new piece is accepted | `test.fails` "B3" (new piece) |
| B4 | Minor | When the owner copies a website row to write down another order, the key goes with it. A repeat of the first message can then get the other reference and its claim token (`Orders.gs:46-55`) | Save an order, copy its row to the top with another reference and name, lose the cache, send the message again | The order of that message, or a refusal | `ok: true` with `TK-260101-ZZZZ`. The site stops it when the total differs. Only a customer who never got the first answer sends again | `test.fails` "B4" |
| B5 | Nit | A known key is read twice: first its place, then the row. The second result is not compared with the key (`Orders.gs:55`) | The owner sorts the tab between the two reads | The saved order | "We may already have this with other details", not retryable. Nothing is lost | `test.fails` "B5" |
| B6 | Nit | An order with an extra field that is nested very deep (3,000 levels were enough in Node) makes `sortedJson_` (`Tokens.gs:17`) run out of stack | Send it | Not retryable: it can never work (LLD-05 §4) | `SERVER`, `retryable: true`, Log `UNEXPECTED`. No row, no crash | `test.fails` "B6" |
| B7 | Nit | The day in the reference and `createdAt` come from two looks at the clock, with a read of OrderItems in between (`Orders.gs:193`, `210`) | Midnight in India passes at that point | The same day | `TK-270101-…` with `createdAt` 31 December 23:59:59.9 | none |

Result: 0 Blocker proven (B2 to check), 1 Major, 2 Minor, 3 Nit.

What could close them, for the builder to weigh:

- B1: `appendRow` for the Orders row, as Log already does. From memory, Google describes it as atomic; I did not
  look it up.
- B2: one `SpreadsheetApp.flush()` right after `tryLock`. On the test Sheet, next to step 8 of the handoff, send
  **five different** orders at the same moment and count five rows. Step 8 sends copies only, so it cannot show that
  another customer's order was overwritten.
- B3: "try again" while the build IDs differ and the minute is not over. The price: a tab that was open before a
  change waits up to a minute for its `PRICE_CHANGED`.

## The seven outcomes

| # | Reached? | How hard |
| --- | --- | --- |
| 1 Two orders for one key, or a lost order | Two orders: only in the B2 model. Lost: yes, B1 | 5,060 runs: a fault, a script that ends, one or two copies, or another customer's order, before and after each of the 117 to 139 service calls of one order, in 4 states of Sheet and cache. Then the message again: always one complete order and one reference, never a refusal that means "nothing saved". Also sorting, deleting, typed rows, extra columns and emptied tabs, with and without cache; 20 copies at once over HTTP |
| 2 Saved numbers differ | No, next to B3 | 40,000 random inputs for the two engines, damaged ones too; 6,000 orders through `doPost` with reply, order row and item rows compared. No difference |
| 3 A good order refused | Only B3 | 9,327 orders built by `buildOrder` of L3-1 part A (branch `task/L3-1-a-logic`), at midnight, on 31 December and 29 February, with Marathi, Tamil and other names, emoji, joiners and line breaks: 0 refused. All 26 products of the built price list, 1 and 3 pieces: all accepted but the sold-out one |
| 4 A reply the site cannot read | No | `checkReply` on the browser replies in the runs of this table |
| 5 Text that changes in a cell | No | The same 9,327 orders, every text cell compared. Against the stand-in only |
| 6 v1 differs | No, next to ruling 3 | 14,049 v1 messages, good and damaged, old `Code.gs` (b25adc3) beside the new one, with and without the new tabs: replies, rows, emails, console. 15 differences, all a line break in the device details of the email, which ruling 3 changes |
| 7 Hostile messages | No, next to B6 | 15,524 messages: odd values at every place of every example, `__proto__`, half characters, 299,000 levels, 600,000 characters. No throw, no quote, longest 0.3 s |

One note on 6: a v1 order from before "make missing tabs" is in the archive tab. Its "I've paid" then gets
`ok: false`, and the same order again makes a second row and email. The live script is not migrated, so this is
for the test copy only.

Combos were tested with random price lists and with the one sold-out-piece rule, not with real data: the product file has none.

## Measurements (one new order, price list in the cache)

| Saved orders | Reads | Size questions | Writes | `flush` | Cells read |
| --- | --- | --- | --- | --- | --- |
| 0 | 8 | 18 | 4 | 2 | 68 |
| 100 | 8 | 18 | 4 | 2 | 968 |
| 1,000 | 8 | 18 | 4 | 2 | 9,068 |
| 5,000 | 8 | 18 | 4 | 2 | 45,068 |

- Inside the lock: 4 reads, 3 writes and 2 `flush`, whatever the number of orders.
- The calls do not grow. The cells do: 9 for each saved order with two item rows (5 columns of Orders in the lock,
  1 before it, 2 of OrderItems, 1 of Customers).
- With a new fetch of an unchanged price list: 10 reads. A repeat: 5 reads and 122 cells, or 5,089 cells at 5,000 orders when the cache lost
  the key. A refusal: 7 reads and 10,064 cells at 5,000 orders, because of the second look.
- This computer needed 3 ms with 0 orders and about 95 ms with 5,000. That says nothing about Google.

## Core check

`core-order`, slot 22: 4 passed, one for each device project. Total shown, UPI amount and Sheet amount are the same.
This is v1, the only path that has pages.

## Not covered

- Google itself: B2, how cells keep text, what a half character does in a cell, cold start, real times, a site
  that hangs during a fetch.
- Whether these tests notice a broken script. The guard hook stopped the command that changes scratch copies of the
  scripts, so I left it. The eight `test.fails` were run without `.fails`: each stops at the line about its fault.
- The checkout pages (L3-1 part B), and the actions that answer `SERVER` for now.
- The guard hook also stopped a read-only search for the base commit, which it took for a merge.
