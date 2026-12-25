# Repairs from the final review, round 1

Table of findings: `work/release-launch/FINAL-REVIEW.md`. Each area has its own branch `task/FIX-…`.

## Area 1, the order script (`task/FIX-review-script`, tk-apps-script, Opus)

Tests first, each red before the repair. A commit after each group.

1. **1.1** In Erase, `OrderItems.name` is emptied for a line with slug `quote` too, and such a row counts as not erased while the name stands. Tests: an own-price order with initials; free text after `other`; a second run finds nothing. README table.
2. **1.2** No Script Property is read while the files load. Each property is read at most once in a run, through one small reader that forgets when the script writes one. Test: loading all files and one junk call, counted. A run with the reader failing: the shop says "try again", Mark paid still works where it needs no property.
3. **1.3** Both lists of claims in the morning email: newest claim first, by `claimedAt`.
4. **1.4** `noteTimes_` leaves out rows hidden by the filter. A step for the test Sheet: does Google send them at all?
5. **1.5** The nightly clean-up of Log takes the largest old blocks first. Erase reads only the column of Log that it needs, and as much as it can outside the lock.
6. **1.6** "Take orders on the site" refuses on a live copy while the old order path is on, and says what to do.
7. **1.7** It also checks that the daily jobs are set, and says so if not. A fault of the set-up seen by the public door sends one fixed sentence to the owner, at most once a day, without customer details, and never when the emails of the day run out.
8. **1.8** The daily order limit is named in the morning email. LLD-06 section 7 as a patch.

At the end: build, then every `check:*` and vitest side by side, `test:uat` alone.

Approved: lead, 25 Dec 2026
