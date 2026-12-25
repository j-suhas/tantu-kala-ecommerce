# Handoff: MIG-1, moving the live Sheet

Branch `task/MIG-1-kit`, not pushed. Rulings and the column table: `rulings.md`.

## Built

- `apps-script/Migrate.gs`: **First set-up: make the tabs**, **Old orders: try first**, **Old orders: bring in**
- Small changes: `Sheet.gs` (`addRowsAtOnce_`, first row last in `fillNewTab_`), `Paid.gs` (`newCustomer_`, `firstOrderAt` can move back for an old order), `Jobs.gs` (orders with channel `legacy` are not closed and not listed), README
- Tests: `tests/gs/migrate-tabs.test.mjs`, `migrate.test.mjs`, `migrate-after.test.mjs`, `old-kit.mjs`, two lists in `envelope.test.mjs`

## For the lead

1. `git apply work/MIG-1/shared.patch`: menu items and harness names. **Without it nobody can start them.**
2. `git apply work/MIG-1/lld.patch`: LLD-06 sections 4 and 9.
3. Move `work/MIG-1/GO-LIVE-SHEET.md` to `docs/v2/guides/`. The README links there, and the test looks in both places.
4. With `task/ROB-1-a-script`: the lists in `harness.mjs` (`byOwner`) and `envelope.test.mjs` stand on the same lines: keep the names of both. The harness part of `shared.patch` does not apply after ROB-1; type the three names in. The changes in `Jobs.gs`, `Sheet.gs`, `README.md` and `Menu.gs` do apply (tried as a dry run on that branch's files).

## Threats

| Threat | Test |
| --- | --- |
| R-32 | `migrate`: ten hostile texts in name, address, note, pincode, items, own columns |
| R-45 | `migrate`: trial changes no cell; a stop at a call and once more gives the same rows; 1,500 rows; nothing personal in windows, Log, faults |
| R-59 | `migrate-tabs`: no set-up while the copy takes old orders; the guide has a new address, and retiring the old one last. That a v1 message gets no row is tested with the old path off in F-6 |

## Steps for the test Sheet

After the patch, and after the lead has brought the script to the test copy. No new permission or property. Rows are made up; use your own phone.

| Do this | Expected |
| --- | --- |
| **First set-up: make the tabs** | refuses: `ENV` must be production. No tab changes |
| new tab `Old orders`, first row: the 15 names of `OLD_COLUMNS_` (or copy the first row of `Orders v1`) | |
| row 2: `01 Dec 2026, 09:30 AM`, `TK-0112-A001`, `2x Test diya @100`, 2, 200, empty, 200, 200, `YES`, a test name, your phone, `1 Test Street, Pune`, 411001, `=1+1` with `'` in front, `NEW` | |
| row 3: the same with `TK-0112-A002`, status `VERIFIED` | |
| row 4: the same with `TK-0112-A003`, two phones in the cell | |
| **Old orders: try first** | 3 rows, 2 to bring in, ₹400, left out: row 4 (phone). No tab changes, no row in Log |
| **Old orders: bring in**, No | nothing changes |
| **Old orders: bring in**, Yes | "Finished", 2 orders, ₹400, the same. **Orders**: 2 rows, `legacy`, `Placed` and `Paid`, note `=1+1` as text, times right. **OrderItems**: 2 rows. **Customers**: your phone, 1 paid order, 200. **Log**: `migrate` `OK` |
| look at a new row in **Orders** | `status` has its list, the times look like the others |
| the same again, Yes | 0 to bring in, 2 already there, no new row |
| correct the phone in row 4, bring in | one more row |
| look up `TK-0112-A002` with your phone on the status page | `Paid` |
| wait for the next morning and night | no email names these orders, none is closed |
| **leave the question open for seven minutes, then Yes** | not known: write down what Google does. Nothing may come twice |

## Later

- `toMatchObject` with a date of the script's own `Date` compares nothing: such dates are always equal. About ten lines in `claims`, `edit`, `jobs`, `ops-*` and `paid` tests are written like that. Compare `toISOString()` there.
- METRICS: how `legacy` orders count in a dashboard (ruling 3).

## Lesson for the lead

- **Concept:** a move that can stop half way needs no list of finished rows. It looks at what is there and works out the rest each time.
- **What to check:** break the rule on purpose and see the test turn red. Two of my tests stayed green with the rule broken.
- **Mistakes made:** one compared dates in a way that is always true, the other counted names in place of calls. The repaired test then found a real gap: after a fault a tab could count as made without its bold first row.
