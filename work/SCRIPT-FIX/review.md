# Review: SCRIPT-FIX

tk-security (Opus, by reading, on fbceb15): no Blocker, no Major; "changes needed" for one small regression.

| # | Level | Finding | Outcome |
| --- | --- | --- | --- |
| 1 | Minor | A twin with an empty reference skipped the question, and a second order was saved | fixed in 1a8e176, with a test |
| 2 | Minor | If Google never named a tab a grid, backup and Erase would say all is well over nothing | fixed in 1a8e176: they stop and say so; the Google steps now look for something that must be found |
| 3 | Nit | A new price that breaks off can turn the request to `Declined` the next morning | accepted, nothing is lost |

The lead read the whole script diff: the second look runs inside the lock before any write, the lock is given back, no new data in emails or logs, no column changed.
The lead looked at the three rulings of the builder and agrees, also that a quote cancelled by hand makes its request `Declined`.

Verdict: approve

## Round 2 (31 Dec, morning): findings C3 to C11 of the deep test

tk-security (Opus, by reading, on 30b47a0): approve, no Blocker, no Major. The lead read the whole script diff too.

| # | Level | Finding | Outcome |
| --- | --- | --- | --- |
| 1 | Minor | "Take orders on the site" named missing tabs before changed ones; on a test copy the advised menu item would move the changed tab away with its rows | fixed by the lead, with a test |
| 2 | Nit | An empty tab was called "changed" | fixed, with a test |
| 3 | Nit | A piece with a Marathi digit in its name was not found any more | fixed, with a test |
| 4 | Nit | No test for Marathi digits in "other 3 dolls", an offer code, Restore settings | the first has a test now, the other two are left |

C10 on the site itself stays as it is (`work/release-launch/LATER.md`): the contract says a digit is never changed, and the message says "using 0 to 9".

Verdict: approve
