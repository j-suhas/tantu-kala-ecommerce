# data: F-6 (2026-12-24) · model Opus 5.6 · seed F-6

Rounds: core, data, owner-ops, and the seven parts of the lead's brief. The two wildcards that were drawn (visual, perf)
were not done: F-6 has no page.

Covered: `order.create`, `site.export`, the menu, the v1 path and the README, through the real `.gs` files with the stand-ins
of `tests/gs/harness.mjs`; the local fake over HTTP with the price list of the built site (26 products); `core-order` in the browser.
Tests: `tests/gs/f-6-data.test.mjs`, 33 tests, about 12 seconds. Nine of them are known faults (`test.fails`, D1 to D9). Without
`.fails`, D1 to D8 stop at the line about their fault; D9 was seen in a separate script. Nothing was sent to Google.

## Findings

| # | Sev | Finding | Steps | Expected (source) | Actual | Test |
| --- | --- | --- | --- | --- | --- | --- |
| D1 | Major | The README's advice for `SETUP` takes the whole order book away (`apps-script/README.md:75`) | Save orders. Insert a column in Orders. The next order is refused, Log says `SETUP`. Do what the table says: "make the tabs again" | The orders stay in Orders, and a repeat gives the same order (LLD-05 §2) | "Make missing tabs" renames Orders to an archive tab and makes an empty one. A repeat of a saved message makes a second order with another reference. No row is lost, but every open order is out of the working tab. On the live Sheet the menu item refuses, so there the advice leads nowhere | D1 |
| D2 | Minor | A row above the first one, or another word in cell A1, closes the new checkout, and orders of the old one go into the v2 tab (`Code.gs:70-74`) | Insert a row with a title above row 1 of Orders, then send a v2 order and a v1 order | v1 orders go to "Orders v1" (ruling 2). The README warns about it | v2: `SERVER`, `SETUP`. v1: its row lands in the v2 tab, with the name under `address` and the phone under `pincode`. The README warns about columns only (line 89) | D2 |
| D3 | Minor | The advice for a copied row leaves out the reference (`README.md:92`) | Copy a row, empty `key`, as it says | Two orders, two references | Two rows with one `ref`. The item rows of the first belong to both. The copy also keeps `channel` `website`, so it counts for the daily total | D3 |
| D4 | Minor, for MIG-1 | "I've paid" for an old order that was placed before "make missing tabs" is lost (`Code.gs:237-241`) | v1 order, make the tabs, `claim-paid` | The owner sees the claim | `ok: false`, the archived row stays `NEW`, and that page never reads the reply. The breaker saw this too. It cannot happen on the live Sheet in F-6. MIG-1 must close it before it touches the real book | D4 |
| D5 | Minor | An offer code that gave nothing is nowhere in the Sheet | Order with a code that has ended, with the totals of an order without it | Every field that was typed is in the record (data charter) | Saved, with no trace of the code. LLD-06 §4 has no column for it, so the script follows its design. The owner cannot answer "I typed a code" | D5 |
| D6 | Minor | An approved review can take a phone or an order reference to the public site (`Checks.gs:44`) | Approved reviews with a phone written with dots, one in Marathi digits, one with a `TK-` reference | `site.export` "never returns references, phones" (LLD-05 §3) | All three are in the reply. The rule in §4a ignores spaces and hyphens only. The owner approves each review first, so it needs her to miss it | D6 |
| D7 | Minor | The table of Log words is not complete (`README.md:71-85`) | Compare the words in the code with the table | "The last column says why an order was refused" | Missing for orders: `ORDER_DAY` (the shop is full for today), `KEY_REUSED`, `PRICE`, `UNAVAILABLE`, `QUOTE`, `CHOICE`, `FIELD`, `KEY`. For other rows: `SETTINGS`, `REVIEW_LEFT_OUT`, `TOKEN` | D7 |
| D8 | Minor | "Test" sends her to the wrong tab (`README.md:159`) | Make the tabs, then place an order in the old checkout | The row is where the README says | It says **Orders**. The row is in **Orders v1** | D8 |
| D9 | Nit | A repeat can get the total of a copied row (`Orders.gs:54`) | Copy a row right above the first one, leave `key` and `ref`, change the total. The customer's phone sends the message again within 6 hours | The total that was saved | The total of the copy, because the cache points at that place and only key and reference are compared. Without the cache it is right. The site refuses such a reply (`src/lib/api.ts:101`), so nobody pays the wrong amount | D9 |

Result: 0 Blocker, 1 Major, 7 Minor, 1 Nit.

D1, D3, D7, D8 and half of D2 need only sentences in the README. For D1, for example: "undo the change first (Edit, Undo, or
version history). Make the tabs again only when the Sheet holds nothing you need."

## The seven parts

| # | What was run | Result |
| --- | --- | --- |
| 1 Field by field | 9 kinds of order, all 35 cells of Orders and every cell of OrderItems, Customers and Log compared with values written by hand: shortest and longest of every field, 50 lines, 1,000 of one piece, five choices, text and choice, combo, wrap, code, automatic offer, no note, Marathi and Tamil. Time form, status list and time zone for each column | Right, next to D5 |
| 2 Sums | 120 v2 orders over 35 days with six statuses and 20 v1 orders; the last millisecond of January; 324, 756 and 576 rupees of real products by hand | Right. v1 orders are in another tab with other columns, so a total of both is two sums |
| 3 Repeat customer | Same phone with three names; the phone typed in five ways; the tab sorted, with an empty row and a deleted customer | Right: one row for each phone, the first name stays (R-29). Two people with one phone are one customer; each order has its own name |
| 4 A month | 300 orders and 64 kinds of edit, mixed: seven statuses, own notes and columns, typed, copied, deleted and inserted rows, a sum below, a short tab, sorting by each of the 53 columns of three tabs. After each edit: three repeats, three new orders, and every order in the book compared | Every order whole, once, in the last row, with a new reference. A wrong spelling gives `BAD_ROW` for a repeat only. Then D1, D2, D3, D9 |
| 5 Change-over | 40 v1 orders with claims, own column and notes, then the tabs, then 14 v1 and 14 v2 orders in a week, the menu item once more in the middle | The archive tab equals the old one, cell for cell. v1 rows, emails, double taps and "I've paid" work as before for orders placed after it. Then D4 |
| 6 What goes out | `site.export` with orders, notes, extra settings, extra names inside the offers, and review rows; the price list tab | Exactly the listed fields. The tab holds the public file only. Then D6 |
| 7 README | Every step that the stand-in can do, in order; the fake with the built site | The steps for tabs, take, stop and empty do what they say. Then D1, D3, D7, D8 and the list below |

Where a person who does not code would stop in the README:

1. The first instruction is "in the Apps Script editor". How to get there (Extensions, Apps Script) is about 100 lines below, in the part
   about v1, which starts with "leave the live copy as it is".
2. `node -e …` (line 46): it does not say in which window, and it needs Node on her computer.
3. Adding `appsscript.json`: as far as I remember, Google's editor hides that file until a box is ticked in Project Settings. Not checked.
4. "Place an order from a site that uses v2" (line 66): no page sends v2 yet. The block for the console is in the handoff only.
5. `SITE_URL` "must be a site that already has the new price file": it does not say how to see that (`/pricing.json` with `settings`).
6. How to write down a WhatsApp order: which columns, which reference. The README says only what to do with `key`.

## Only Google can show, and not in the handoff

- **A filter that is on while an order comes in.** If the filter hides the new row, the owner does not see the order. The same for a
  tab with hidden rows. The stand-in has no filters.
- A row that is copied and pasted at Google: does the text stay text, and does pasting go past the status list? Status "Paid " with a space?
- Does a month's `SUMIFS` on `createdAt` and `total` give the right sum? The cells are real times and numbers in the stand-in.
- Marathi, Tamil, line breaks and 500 letters in a cell, and the invisible joiner after copying a name out of the Sheet.
- Edit, Undo after a column was inserted: do orders work again without anything else?
- Settings and tick boxes typed by hand for `site.export`: does 89 come as a number, and a tick as TRUE?
- The time zone of the **live** Sheet. Only the test menu item sets it (`Menu.gs:59`). In another zone `createdAt` shows another hour, and
  near midnight another day than the reference. For LAUNCH-CHK.

## Not covered

- Google itself, colours, filters and hidden rows (the stand-in has no such thing).
- Checking that these tests notice a broken script by breaking it. Only the nine known faults were checked that way round.
- The statuses, claims and emails of v2: L3-2. The time in `statusAt` after an edit by hand: known, in the handoff.
- Adding a product, a price or "sold out" in the data: F-6 does not touch it. Not run.
- The wildcards (visual, perf).

## Notes

- `harness.mjs` does not know `MMM`, `hh` and `a` in a date form, so v1's `Timestamp` comes out as "05 01M 2026, hh:00 a" there. The new
  test brings its own; the local fake is right.
- If a column in **Log** is moved, orders are saved and nothing is logged, and nothing says so. In **Customers**: every order gets
  `AFTER_SAVE` and no customer row.
- Core check: `core-order` passed on desktop, android-small and iphone, slot 22. `tests/gs` before this file: 402 passed.
