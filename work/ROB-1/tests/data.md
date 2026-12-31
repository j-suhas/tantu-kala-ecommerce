# data — ROB-1 (2026-12-25) · model Sonnet 5.6 · seed MIG-1+ROB-1

Branch `test/ops-attack`, on `test/ops-together` (170d89b). All on the fake Google of `tests/gs/harness.mjs`.
Rounds: the story with its own record, erase traces, backup cell by cell and damage, "in a hurry", "steps in the
wrong order". `pick.mjs` drew two website charters (perf, attack); the two rounds of the brief took their place.

Tests: `tests/gs/attack-{story,backup,erase,hurry}.test.mjs`, 23 tests, about 31 s. 20 pass, **3 fail on purpose**
(F1 twice, F2). Four of the 20 are `test.fails` or "measured" tests that pin a Minor or a Nit as it is today.

Three rules broken in scratch copies (`DISPATCHED` to `Delivered`, `note` left out of the erased columns, `\r` not
escaped in the backup): each one added a failure.

## Verdict

- **Weekly backup / Back up now:** holds. No finding above Minor.
- **Erase a customer:** not ready on its own words. Two Major findings, both about the old shop.

## Findings

| # | Sev | Finding | Steps | Expected (source) | Actual | Where | Smallest repair | Test |
|---|---|---|---|---|---|---|---|---|
| F1 | Major | An erasure made before the old orders are in Orders is undone by bringing in | `Old orders` there, not brought in. Erase the phone. Then Old orders: bring in | The window tells the truth (privacy.astro:47, "We delete your personal details from our order records") | "Nothing was changed: no order, request or customer has this phone ... Did an earlier run break off? Then all of it is erased now." With a new order too: "Erased: 1 order." Bring in then writes name, phone, address, note and says "Finished". Same for a row left out at the first bring-in and corrected as the guide says | `Erase.gs:511-516` (nothingFound_), `Erase.gs:529` (doneWords_), `Erase.gs:100-103` (the tab is not one it erases) | When the phone stands in `Old orders`: say "bring the old orders in first, then erase again", and drop "all of it is erased now". Guide: before each new copy, delete erased customers' rows in the old Sheet | `attack-erase`, two tests |
| F2 | Major | No window says that the old Sheet still has everything | Bring in, delete the tab, erase an old customer | The last window names what stays | It names emails, backups and version history. The old Sheet, which GO-LIVE-SHEET.md:179 keeps for good, is not named | `Erase.gs:552` | One sentence in that window and in the README: delete their rows in the old Sheet, tab Orders | `attack-erase` |
| F3 | Minor | What the owner typed about a customer in the old `Items` cell stays | Items "two rakhis, one for <name>, <street>", bring in, erase | Name and address gone | The whole text stays in `OrderItems.name` | `Erase.gs:14` | Empty `name` too when the row has no `slug` and no `unitPrice` | `test.fails` |
| F4 | Minor | "go by themselves within 8 weeks" holds only while new backups are made | Back up, erase, let Drive refuse new files for 60 days | The copy is gone, or the window says when not | The copy with their details is still there | `Erase.gs:552`, `privacy.astro:50`, `Backup.gs:238` | Words: "as long as the weekly backup works" | `test.fails` |
| F5 | Minor | The morning email is weak on damage | See the table below | The email says that orders are gone and by when a good copy goes | Count only, for about a week, never a date | `Backup.gs:93-104` | Name missing references, not a count; say until which date the last full copy stays | measured, `attack-backup` |
| F6 | Minor | After 55 days without a backup, "Back up now" (README restore, step 4) deletes the only copy from before the damage | Back up, wait 56 days, empty Orders, Back up now | The older copy stays until a person has looked | Removed for good, because the new copy of the damaged Sheet counts as "good" | `Backup.gs:238-247`, README:438 | A hand-made backup removes nothing; only the nightly one does | measured, `attack-backup` |
| F7 | Nit | `_x000D_` or `_x0041_` in a text is read back as another sign | Note with that text, back up, open | The same text | `_x0041_` reads as `A` in a program that follows the file format (my reader does; not tried in Sheets or Excel) | `Backup.gs:351-359` | Write `_x005F_` before such a run | `test.fails` |

## Damage on day 20 (measured, both jobs daily)

| Damage | Mornings that say it | Last day a good copy can be had |
|---|---|---|
| 3 rows deleted | days 21 to 28 | day 69 |
| all names emptied | none | day 69 |
| 1 order deleted, 1 new one the same day | none | not measured (same age rule) |

## What held

- **Every cell** of the backup against the Sheet with a reader of my own (zip, XML line ends, entities): ₹, emoji,
  Hindi, `\r\n`, `=1+1`, `0012`, dates to the millisecond, empty cells, a 49,000-sign note, numbers up to 1e21.
  Only F7 differs.
- **Killed** before and after every Drive call (list, create, get, update, remove): a good copy stays, the
  "(not checked)" file goes within two nights, one folder.
- **Erase** killed before and after its writes: once more with the same phone ends as a whole run does, sums unchanged.
- **After each of the story's erasures** (from day 0 after bring-in on): no name, street, note or phone in any tab,
  property, console line, Drive name or later email; `order.status` is NOT_FOUND; photos gone and a late photo
  refused. `Old orders` was deleted as the guide says.
- A fresh copy of the old Sheet does not bring a matched, erased order back. The tab holds them again; the trial
  does not say so, only erasing once more does (it names the row).
- Kept in an erased row: reference, dates, amounts, status, channel, gift wrap, offer, source, campaign, courier.
  The privacy page does not name the courier.

## Not covered

Nothing ran at Google: `Utilities.zip`, `md5Checksum`, Drive with `drive.file`, Sheets or Excel opening the file
(Excel allows 32,767 signs in a cell), pasting back, the six minutes, run time of a large Sheet. Restore by hand
(README steps) was not simulated. Gmail's search was not tried, also not against old emails with a spaced phone.
A review and `site.export` after erasing: left to `erase.test.mjs`. Two accounts. 5,000 orders.

Result: 0 Blocker, 2 Major, 4 Minor, 1 Nit
