# data — MIG-1 (2026-12-25) · model Sonnet 5.6 · seed MIG-1+ROB-1

Branch `test/ops-attack`, on `test/ops-together` (170d89b). Fake Google only, made-up rows.
Setup, rounds and the mutation check: `work/ROB-1/tests/data.md`.

## Verdict

**Bringing old orders in:** holds for money and records. No finding of its own above Minor. The two Major findings
where it meets Erase are F1 and F2 in `work/ROB-1/tests/data.md`.

## The story (`tests/gs/attack-story.test.mjs`)

150 orders written by the old path of `Code.gs`, then edited by hand (six phone spellings and two more typed, two
phones in a cell, dates in four forms, statuses in small letters, coupons, MISMATCH, two double rows, two own
columns, a formula, sorted, an empty row). Try, bring in, new site orders, Mark paid and Mark shipped on old and new,
a second copy with changed statuses and 8 new old rows, 70 days of both jobs, 10 phones erased.

The record is built from what was typed, with a status table copied from the guide.

| | Sheet | Record |
|---|---|---|
| Orders rows | 160 | 160 |
| Sum of totals | 73,909 | 73,909 |
| OrderItems rows | 310 | 310 |
| Customers rows (emptied) | 52 (10) | 52 (10) |
| Net in Customers | 38,988 | checked for each phone |
| Rows left out, each named | 6 | 6 |

Every order also matched on subtotal, discount, delivery, status, time, name, phone, address, note, payment number,
channel and item sums.

## Findings

| # | Sev | Finding | Steps | Expected | Actual | Where | Smallest repair | Test |
|---|---|---|---|---|---|---|---|---|
| M1 | Minor | A second copy beside the first is passed over | `Old orders` still there, copy again (Google calls it "Copy of Orders"), bring in | It names the other copy | "Finished ... That is the same", the new orders stay outside. Guide step 12 says to delete the tab first | `Migrate.gs:197-210`, `421-428` | Refuse, or name it, when a tab `Copy of ...` has the old first row | `attack-hurry`, `test.fails` |
| M2 | Minor | A payment noted in the second of two equal old rows is not named as paid | Two equal rows, bring in; in the next copy the second says VERIFIED | "- Paid there: row 3" | "Left out: 1 ... another time, total or customer ... Another order: change the Order Ref". The reason is not true, and following it makes a second order | `Migrate.gs:353-372` | Same time, total and phone as the saved one: report as further on, not as another order | `attack-hurry`, `test.fails` |
| M3 | Nit | Bring in before First set-up says "Undo that change first", the guide adds "Do not make new tabs" | Copy the old tab, bring in without step 5 | "Choose First set-up first" | Advice for a damaged Sheet. Nothing is written | GO-LIVE-SHEET.md:206, `Owner.gs` FAULT_WORDS_.SETUP | One line in the guide's table | passing test prints the words |

## What held

- Trial changes no tab. Everything twice and every window closed once: nothing twice, nothing lost.
- A second "bring in" while the first is between two parts: each order once.
- Cut off without any catch before and after every write (70 orders), then once more: same rows as a whole run.
- Site orders before bringing in: totals, Customers and the comparison right.

## Not covered

Nothing ran at Google: how Sheets turns the old texts into cells, "Copy to", formulas in a copied tab, the six-minute
limit with a window left open, two people on the menu at once. 1,500 rows: left to the existing test. The guide's
deploy and retire steps were read, not tried.

Result: 0 Blocker, 0 Major of its own (2 shared, see ROB-1), 2 Minor, 1 Nit
