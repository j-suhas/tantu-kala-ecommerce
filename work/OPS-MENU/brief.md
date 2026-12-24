# Task brief: OPS-MENU part A, Mark paid, Mark shipped and the daily jobs

- Requirements: OPS-3, OPS-6, OPS-8, CHK-7 (read them in REQUIREMENTS.md); LLD-06 §3 (claims on closed orders), §4 (statuses, "When an order expires"), §6, §7
- Role: tk-apps-script (Opus)   Release: launch   Risk: high (money, customer data)   Size: L
- Branch: `task/OPS-MENU-a-daily` · PR base: `release/launch`
- Read first: `apps-script/README.md`, `Menu.gs`, `Orders.gs`, `Claims.gs`, `Emails.gs`, `Sheet.gs`; `work/F-6/handoff.md` and `work/L3-2/handoff.md` ("For OPS-MENU"), both `rulings.md`
- Part B later: "Quote a request" (needs L4-1, L4-2 and L6-1) and "Request a review" (needs L5-2)

## Decisions quoted

> K-7 (D-64): unpaid orders expire after 3 days (owner WhatsApp reminder on day 1).
> B-2 (D-66): minimal owner emails. B-5: owner edits only status/tracking/notes columns. B-6: minimal OAuth scopes.
> OPS-8: India Post Speed Post by default; each courier has a tracking URL template in settings.
> R-07: Mark paid shows ref and exact total, asks for the UPI transaction number from the owner's own bank or UPI app, and refuses a number already used.

## What to build

1. **Menu, native dialogs only** (`ui.prompt`, `ui.alert`). No `HtmlService`, no sidebar: then R-33 cannot happen. Each item works on the row the owner has selected in Orders and names reference, customer and total before it changes anything. If no order is selected it asks for the reference.
2. **Mark paid**, from `Placed`, `Payment claimed`, `Expired`, `Cancelled`. Shows reference and exact total, asks for the UPI transaction number (cash or bank transfer: a word the owner may type instead, your ruling). A number already used on another order is refused and names that order. Writes `Paid`, `paidAt`, `statusAt` and the number. A new column for the number: `paymentRef` after `paidAt` in Orders. This is the only place that changes amounts, name and counts in Customers (R-29); doing it twice must not count twice. A quote's request becomes `Accepted` if there is one.
3. **Mark shipped**, only from `Paid` or `In making`. Courier from a short list with India Post Speed Post first, and the consignment number. Status `Shipped`, `shippedAt`, `statusAt`. Then a ready message to copy for the customer with the tracking link or, without a template, the number and the courier's page. Templates: read from the Settings tab rows of LLD-07 §4 when they are there, else a built-in default for India Post. `https` only, host on a fixed list of couriers, number URL-encoded (R-48).
4. **`onEdit`** for a status changed by hand: writes `statusAt`, and `paidAt`, `shippedAt`, `deliveredAt` when it fits; also when several cells are changed at once. A value that is no status is refused by the dropdown; if it gets in all the same, the nightly scan names it.
5. **Daily job, 9:00 India:** expire orders by the one rule in §4, in the lock, never `Payment claimed`. Then the digest, one email, only if it has a line, to `OWNER_EMAIL` only, by the text rules of `mailText_`:
   - claims on closed orders first;
   - "Payment claimed, not checked yet";
   - **every order saved since the last digest** (a rare Google fault can lose the single email without a mark), with its `check` in words;
   - unpaid orders to remind, quotes to remind (each order in one list only), requests still `New`, refused-message counts.
   `LAST_DIGEST` moves only after the email went out. Long lists are cut with a count.
6. **Nightly scan:** bad statuses, totals that do not equal their parts or their items (R-08), missing totals, items without an order, orders without items, an order set to `Paid` by hand without a number, Uploads without a file. One email if something is wrong, and not the same unchanged list every night (your ruling how). Log rows older than `logKeepDays` go.
7. **Menu item "Set up the daily jobs"**: makes the time triggers once; pressing it twice leaves one of each. Say which new permission it needs; take the smallest.
8. **`openOrders`** warns when `OWNER_EMAIL` is empty. Protection with a warning on the columns the owner should not edit (B-5), made with the tabs.
9. README for the owner: each menu item, each digest list and what to do, in plain words.

The weekly backup copy needs Drive access and belongs to ROB-1. Receipts and labels are L6-2.

## Threats, each with a test

R-07, R-08 (scan), R-16 (menu item, built), R-28, R-29, R-33, R-41 (every new function without `_` on the approved list and not reachable from the web), R-44, R-48 (tracking).

## Acceptance

- [ ] Mark paid with a used number is refused; Mark shipped on `Payment claimed` is refused; both say why in one sentence.
- [ ] Mark paid twice, two owners at once, a sort or a deleted row in the middle: Customers counts the order once, and no other row changes.
- [ ] Expiry at the exact hour, over midnight in India, for an order set back from `Expired`, for a quote on and after its last day; a claim in the same moment is not lost.
- [ ] A lost email: the next digest names the order. A digest whose sending fails: the next one has the same lines and the new ones. A day without a run loses nothing.
- [ ] 1,000 orders: the job stays inside Google's 6 minutes; say how many reads and writes it makes.
- [ ] The email holds no name, phone, address, note or link from a customer.
- [ ] The column list in `LLD-06`, the contract test and the tab maker agree on `paymentRef`. Existing test tabs become archive tabs, as today.
- [ ] Steps for the test Sheet in the handoff, short enough for 15 minutes.

## Not to touch

`Pricing.gs`, the replies in `tests/contracts/`, `Code.gs` (v1), `src/`, the web router except the list of allowed names. No new npm package.

## Review

tk-test-breaker and tk-test-data (Opus), tk-security and tk-reviewer (Opus).
