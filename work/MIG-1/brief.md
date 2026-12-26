# Task brief: MIG-1, moving the live Sheet to the new script

- Requirements: LLD-06 §4; threats R-32, R-45, R-59; OPS-MENU ruling 1   Release: launch   Risk: high (real orders, customer data)
- Branch: `task/MIG-1-kit` · tk-apps-script, Opus. Suhas runs it. Agents never see the live Sheet, the live script or a copy of either; everything here is built and tested with made-up rows.

## Where it stands

The live shop uses the old script on the old Sheet (one tab "Orders", 24 Dec: columns as `Code.gs` writes them). The new shop gets a **new** Sheet, script and address; the old ones keep running until 7 days after the switch and 2 days without an order. Today the tabs can be made only on the test Sheet (`migrateTestSheet`), and nothing brings old orders along.

## What to build (`apps-script/Migrate.gs`)

1. **"First set-up: make the tabs"** for the live Sheet: only with `ENV` = `production`, only in a Sheet whose tabs are missing or empty. It never moves, empties or renames a tab that holds a row. It checks the Script Properties first and names each one that is missing or still an example, without showing a value.
2. **"Bring in old orders"**. She copies the old "Orders" tab into the new Sheet with Google's own "Copy to" and the script reads it from there: no permission for another file. Step 1 is always a trial that changes no cell and shows counts only: rows, orders to bring in, already there, not readable (with row numbers), sum of the totals. No names, no phones. Step 2 is a separate choice and does it.
   - Each old order becomes one row in Orders (`channel` = `legacy`), its lines in OrderItems as far as the old text gives them safely, and the Customers totals through the function Mark paid uses. What cannot be split into fields is kept whole in one text field, never guessed.
   - Every order needs `ref`, `statusAt`, and one whole phone, or `order.status` does not find it; statuses are put in the new words by a table in the README. What does not fit stays out and is named by row number.
   - The nightly job must not close, warn about or email old orders on the first night. No customer gets anything.
   - It can stop at any row and run again: nothing twice, nothing lost. A second run some days later brings in only what the old script took since. At 6 minutes Google stops a run: work in parts.
   - At the end it compares counts and sums, old against new, and says it in one sentence.
   - Every value through the one write helper (R-32): text of a customer that looks like a formula stays text.
3. **`docs/v2/guides/GO-LIVE-SHEET.md`** for Suhas, in the order he does it: new Sheet, script files, properties (list with what each is for; he makes the secrets himself), permissions, the tabs, trial, bringing in, daily jobs, a second run after the switch, retiring the old script, and what to do when a step says no. Each step says what he sees when it worked. The way back if he wants to stop. Not a word about deploying by an agent.

## Threats, each with a test

R-32, R-45, R-59 (the old address stays as it is; the guide has the order of steps).

## Acceptance

- [ ] Made-up old Sheet with odd rows: number or text phone, two phones in a cell, dates as text, a missing ref, a ref twice, an edited status, an empty row, 1,500 rows. Trial changes 0 cells. A stop at any row and a second run give the right rows and sums.
- [ ] No name, phone or address in any window, Log row or error text.
- [ ] After it: nightly check, daily digest, Mark paid, Mark shipped, `order.status` are right with old orders.
- [ ] Steps for a try on the test Sheet in the handoff, with rows made up there.

## Not to touch

`Code.gs` (only read it), `Menu.gs`, `Router.gs`, `tests/gs/harness.mjs`: lines go as a patch. `src/`. No new npm package, no new permission. Two functions of one name replace each other in silence: a test refuses them.
