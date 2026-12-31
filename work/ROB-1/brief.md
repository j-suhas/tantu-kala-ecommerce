# Task brief: ROB-1, robustness

- Requirements: NFR-5, T12, T13; LLD-06 §7; threats R-57, R-58, R-12, R-18, R-19, R-39   Release: launch   Risk: high (customer data)

| Part | Branch | Who | What |
| --- | --- | --- | --- |
| A | `task/ROB-1-a-script` | tk-apps-script, Opus | Weekly backup, and "Erase a customer" in the menu |
| B | `task/ROB-1-b-pages` | tk-qa, Sonnet | Every network call of the site: time limit, retry, visible fault, way out; double tap and offline, through all forms. After L3-3 part B |

## Part A, what to build

1. **Weekly backup** (`apps-script/Backup.gs`), called by the nightly job once a week. The script has only `drive.file` and `spreadsheets.currentonly`, so it cannot copy the Sheet itself (`makeCopy`). It reads the tabs and writes a file of its own into a private folder of its own. **No new permission.** Lead's proposal: one `.xlsx` made with `Utilities.zip` (all cells as text, one sheet for each tab), because she can open it in Google Sheets with a double tap. If that takes much more than 100 lines: one zip with a CSV for each tab.
   - After writing, read the file back and compare rows for each tab. Only then remove older ones; keep the 8 newest good ones.
   - The digest warns when the last good backup is more than 8 days old, or was never made. A menu item "Back up now".
   - What happens with 5,000 orders: time and size, measured in the fake where possible, else as a test step for Google. A run of Google ends after six minutes.
   - README: how to get one row back, and how to bring back everything. Tried once on the test copy (step in the handoff).
2. **Erase a customer** (`apps-script/Erase.gs`): she types a phone. The window shows how many orders, requests, photos and the customer row belong to it, without showing the names of others; then she confirms by typing the phone again.
   - Personal fields are blanked in Orders, OrderItems (personalisation), Customers, Requests, Uploads, Log and archive tabs, `key`, `payloadHash` and `ownerNotes` too. Reference, pieces, amounts, dates and payment number stay. The photo folder of a request goes to the bin and is deleted for good if the scope allows; `photoCount` becomes 0. A folder is found by its name, as `Uploads.gs` does.
   - An order that is paid and not yet delivered: she is told, and it stays until she says so by a second question.
   - Emails: the script may not read the mailbox (no such permission, and none is asked for). The last window gives the exact search to type in Gmail and what to delete.
   - Backups: say that copies go by themselves within 8 weeks. This is what the privacy page promises; compare each promise there with what the button does and list differences.
   - A stop half way: running it again finishes the work and does no harm. Two rows with the same phone in different ways of writing are both found.
   - Afterwards the nightly check, Mark paid, the customer totals, `order.status`, "I've paid" and a repeat of the old message must still be right for the blanked rows.
3. **Limits** (R-18, R-19, NFR-5): read what exists (`Counters.gs`, `Log.gs`, `Jobs.gs`) and name in the handoff what is missing. Build only what is missing and small.

## Acceptance

- [ ] A test for each point and each threat; what a half-finished run leaves behind.
- [ ] No sharing call, no new permission, no phone or name in Log or error text.
- [ ] Steps for the test Sheet in the handoff.

## Not to touch

`Menu.gs`, `Router.gs`, `Contract.gs`, `tests/gs/harness.mjs`: lines there go as a patch in the handoff. Other shared files (`Jobs.gs`, `Sheet.gs`) as little as possible. `src/`. No new npm package. Two functions of one name replace each other in silence: a test refuses them.
