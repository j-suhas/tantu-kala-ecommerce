# Rulings: FIX, area 1, the order script

Form: what, why, cost if wrong. No earlier ruling or test says that one of the eight findings is meant.

1. **1.1** In a line `quote` the whole `name` is emptied, not only the part in brackets. Why: after `other` all of it is free text, and
   nothing in the row says which kind it is. Slug, pieces and amounts stay. Cost: for an erased order at an own price nobody can see any more what was made.
2. **1.2** "Once in a run" has one exception: `LAST_PUBLISHED` is read anew each time. Why: somebody else can publish while
   the window is open, and an older text would then overwrite theirs. Only the owner's menu pays for it; the build reads it once.
3. **1.2** The old order path has a small reader of its own in `Code.gs`. Why: it goes as a whole with L3-3, and other tests load that file alone.
   When Google gives no properties, an old order is saved unverified and without an email. Before, it was lost. Cost: the owner finds it only in the tab.
4. **1.3** Newest first, as the plan says. A claim without a time was entered by hand, so it stands on top. **To confirm:** 30 false claims
   that are newer than a real one still hide it on that day. Never cutting claims since the last email would close that too. Not built, not in the plan.
5. **1.4** One cell alone always gets its time, also when its row is hidden. Why: she just changed it by hand, and a filter can hide it right after.
   Rows hidden by hand (not by a filter) get a new time, as before. Cost: one condition.
6. **1.4** When Google cannot say whether a row is hidden, no row gets a time and she is told. Why: that is how each fault in `onEdit` ends.
7. **1.5** Of Log, Erase reads the first row and the column `error` only. Why: the other columns hold times, fixed words, numbers and a build ID.
   A phone in a column of her own in Log is not named any more. Cost: one line.
8. **1.5** Only Log is read outside the lock. Why: in the other tabs a new row of this customer between the two looks would raise a false alarm.
9. **1.6** "Live copy" means every copy whose `ENV` is not `test`. Why: a missing `ENV` must not open the door. The text names that case.
10. **1.7** Missing daily jobs are a warning and no refusal, like a missing `OWNER_EMAIL`. Why: Google shows only the triggers of the account that
    asks, so a second owner would be refused for no reason. A warning now stays for 30 seconds in place of 5.
11. **1.7** Faults of the set-up are `SETUP`, `SECRET` and `SITE_URL`. A closed shop is not one. A broken tab **Customers** alone gives `AFTER_SAVE`:
    the order is saved, and the daily job fails and says so. Cost: one word in a list.
12. **1.7** The email leaves the 20 emails kept back alone, as LLD-06 section 7 says for single emails. After a try that sent none, the next try is
    six hours later. If the email itself fails, none comes that day. Why: rather none than two. Cost: a day of silence in that rare case.
13. **1.8** Only orders with channel `website` count, as for the limit itself.
14. **Older tests changed, three:** the month test expects the new order of claims; `l3-2-break` expects the email about the set-up when a column is
    inserted while an order waits; one stand-in in `erase.test` takes the tab in place of the sheet.

## The same fault in a second place

| Finding | Looked at | Result |
| --- | --- | --- |
| 1.1 | `cart`, `ownerNotes`, items of the old shop, Orders v1 | erased already, or names of pieces, which stay by an older test |
| 1.2 | every file, for any call to Google while loading | only `Code.gs` |
| 1.3 | the lists of the night, cut at 30 too | made by slips of the owner, not by strangers: left |
| 1.6 | **Stop orders on the site** | it would have failed after the old path is taken out: repaired |
| 1.6 | `doPost` takes old messages also on a live copy with `V1_ENABLED` on, whatever `ORDERS_OPEN` says | not changed: First set-up and now "Take orders" refuse. Ends with L3-3 |
| 1.8 | visit events, campaign places | no customer waits for those |

# Rulings: the old order path goes

1. The check for an old `Code.gs` looks for the function `markClaimed_`, not for `V1_ENABLED`. Why: the script of the live shop has no such
   switch, but every version has that function, and a second copy of the file is found too. Cost: nobody may use that name again.
2. It refuses on the test copy too, and also when the old file says `false`. Why: nothing needs the old path any more. Cost: one file to replace.
3. "Stop orders" always works, and only adds a warning. Why: stopping may never be refused.
4. `legacy` in Log, the tab name "Orders v1" in Erase and Migrate, and the `v2` field of the local sheet stay. Why: the contract, rows
   that can be on the test Sheet, and tests in `e2e/` use them. Cost: a few names that say more than they need to.
