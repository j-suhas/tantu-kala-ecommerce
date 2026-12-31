# ROB-1 part A: review

**tk-security (Opus), 25 Dec, safety and code in one, by reading only:** 3 Major, 5 Minor, 1 Nit. The Majors: backups were removed by count, so copies of a damaged Sheet could push out the last good one; photos in another account's Drive were counted as erased; "No" on a running order lowered the customer's totals later. All nine points were repaired in fix round 1, with tests that failed first where behaviour changed.

**Second look:** the lead read the changes to `Erase.gs`, `Jobs.gs` and the clean-up in `Backup.gs`. There was no second look by a security reviewer; the final review of the release covers these files again.

Rulings 1 to 20 confirmed. Ruling 3 means "Drive holds what we made". That a backup opens and restores is proven only by the restore try in the launch checklist.

**Threats:** R-39 and R-57 closed in code. R-58 stays open until one restore on the test copy.

**Still open, to be tried on the test copy**
- Google shows a script only the triggers of the account that runs it (ruling 18). The refusal for a second account rests on this.
- Opening the file in Google Sheets, the size and time with many orders, deleting a folder.

**Later**
- The privacy page does not name the courier and the stars of a review, which stay too.
- The task that builds receipts and labels must also delete those files in Erase.
- Part B (all forms on a bad network) follows after L3-3 part B.
- SECURITY.md at SEC-REL. T12: "Erase a customer empties one phone in every tab and deletes the photos; emails and version history are owner steps; it runs only from the account that owns the photos." T13: "Weekly .xlsx in a private folder, read back before old ones go; removed by age, never by count; one restore tried before launch."

Verdict: approve

## Part B

Reviewed together with NFR-PASS: `work/NFR-PASS/review.md`.

Verdict: approve
