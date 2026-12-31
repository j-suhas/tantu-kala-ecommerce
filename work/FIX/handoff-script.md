# Handoff: the repairs in the order script

Branch `task/FIX-review-script`, not pushed. Rulings: `rulings.md`; to confirm: 1, 4, 10, 12. Patch: `lld.patch` (LLD-06, sections 1, 6 and 7).

After the merge the lead brings the script to the test copy, once:
`node docs/v2/claude-code/scripts/push-test-apps-script.mjs "FIX area 1"`. There is one new file, `Props.gs`. No new permission is
expected; if Google asks for one, stop and look why.

## Steps for the test Sheet

**1. Properties, orders.** Place an order from a v2 build. Expected: a row in **Orders**, one email, `OK` in **Log**.

**2. Rows that a filter hides.** Only Google can answer this one.

1. Have five orders. Give the third one status `Expired`, and note its `statusAt`.
2. **Data → Create a filter** on **Orders**, and filter `status` so that `Expired` is hidden.
3. Copy a cell with `Cancelled`, select the status of the visible rows across the hidden one, paste.

| Row | Expected |
| --- | --- |
| visible ones | `Cancelled`, `statusAt` is now |
| the hidden one | still `Expired`, `statusAt` as before |

4. Do the visible rows disappear at the moment of the change? Then look whether their `statusAt` is new. If it is old, tell the lead: Google
   hid them before the script looked.
5. The same with a **filter view** in place of a filter. The script may not see those. Write down what happens.

**3. Erase, own price.** Log an off-site order with your own phone, a keychain with initials, and `price` for your own price.
**Erase a customer** with that phone. Expected: `name` in **OrderItems** is empty; slug `quote`, `unitPrice` and `lineTotal` are there.
Erase again: "no order, request or customer has this phone".

**4. Take orders on the site.**

| Situation | Expected |
| --- | --- |
| test copy as it is, daily jobs set up | "The order script takes orders now." |
| the same from a second Google account | a warning about the daily jobs, for about 30 seconds |
| `ENV` changed to `production` for a moment | refused, names `V1_ENABLED`. Change `ENV` back to `test` |

**5. A fault of the set-up.** Change the title `total` in the first row of **Orders** to `totals`. Send two orders from the site. Expected:
both are refused, **Log** says `SETUP` twice, one email "the shop cannot save orders now", property `SETUP_TOLD` with today's date.
Undo the change. An order works again.

**6. The night.** Look at the `nightlyJob` row in **Log** the next morning: `OK`.

## Not checked

- Nothing ran at Google. Not known there: whether an edit under a filter names hidden rows, what a filter view does, whether a
  message stays for 30 seconds.
- How many property reads a day Google allows was not looked up.
